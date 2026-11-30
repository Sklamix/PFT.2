import { NextResponse } from 'next/server'
import type { Order, OrderStatus, Prisma } from '@prisma/client'
import { isValidSignature } from '@/lib/payments/nowpayments-ipn'
import { appUrl, sendCredentialsEmail } from '@/lib/email/account-credentials'
import { setPasswordUrl } from '@/lib/email/password-reset'
import { hasUsablePassword, issuePasswordToken } from '@/lib/trader/accounts'
import { ensureTerminalCredential } from '@/lib/trader/terminal-password-repo'
import { isEmailConfigured } from '@/lib/email/resend'
import { claimWebhookEvent, releaseWebhookEvent, webhookEventId } from '@/lib/security/webhook-events'
import {
  InvalidOrderPayloadError,
  planFromOrderPayload,
  type ChallengePlan,
  type ProvisionedAccount,
} from '@/lib/provisioning/challenge-account'
import { provisionOrderAccountsInTx, recordProvisioningFailure } from '@/lib/payments/recovery'
import { recordOfferPurchase } from '@/lib/offers/attribution'

const PAID_STATUSES = new Set(['finished', 'confirmed'])
const TERMINAL_STATUSES: Record<string, OrderStatus> = {
  failed: 'FAILED',
  expired: 'EXPIRED',
  refunded: 'REFUNDED',
}

interface NowPaymentsIpn {
  payment_id?: string | number
  invoice_id?: string | number | null
  order_id?: string
  payment_status?: string
  price_amount?: number | string
  price_currency?: string
  pay_amount?: number | string
  actually_paid?: number | string
  pay_currency?: string
  outcome_amount?: number | string
  outcome_currency?: string
}

const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status })

export async function POST(req: Request) {
  const rawBody = await req.text()
  let ipn: NowPaymentsIpn
  try {
    ipn = JSON.parse(rawBody)
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }
  if (!ipn || typeof ipn !== 'object' || Array.isArray(ipn)) {
    return json({ error: 'Invalid IPN payload' }, 400)
  }

  const secret = process.env.NOWPAYMENTS_IPN_SECRET || process.env.NOWPAYMENTS_IPN_KEY
  if (!secret) {
    console.error('NOWPayments IPN rejected: IPN secret is not configured')
    return json({ error: 'IPN verification is not configured' }, 503)
  }
  const signature = req.headers.get('x-nowpayments-sig')
  if (!signature || !isValidSignature(ipn, signature, secret)) {
    console.warn('NOWPayments IPN rejected: invalid signature', ipn.order_id)
    return json({ error: 'Invalid signature' }, 401)
  }

  const orderId = typeof ipn.order_id === 'string' ? ipn.order_id.trim() : ''
  const paymentStatus = typeof ipn.payment_status === 'string' ? ipn.payment_status.toLowerCase() : ''
  if (!orderId || !paymentStatus) {
    return json({ error: 'order_id and payment_status are required' }, 400)
  }

  const nextStatus: OrderStatus | null = PAID_STATUSES.has(paymentStatus)
    ? 'PAID'
    : (TERMINAL_STATUSES[paymentStatus] ?? null)

  if (!process.env.DATABASE_URL) {
    console.error('NOWPayments IPN received but DATABASE_URL is not configured', orderId, paymentStatus)
    return json({ error: 'Order storage unavailable' }, 503)
  }

  const eventId = webhookEventId('nowpayments', rawBody)
  const claimed = await claimWebhookEvent(eventId, 'nowpayments', paymentStatus)
  if (!claimed) return json({ ok: true, orderId, duplicate: true })

  try {
    const { prisma } = await import('@/lib/prisma')
    const order = await prisma.order.findUnique({ where: { providerOrderId: orderId } })
    if (!order) {
      await releaseWebhookEvent(eventId)
      console.warn('NOWPayments IPN for unknown order', orderId, paymentStatus)
      return json({ error: 'Order not found' }, 404)
    }

    const payload = { ...asObject(order.rawPayload), ipn: ipnRecord(ipn, paymentStatus) }

    if (nextStatus === 'PAID') {
      const offerId = (req.headers.get('cookie') ?? '')
        .split(';')
        .map((part: string) => part.trim())
        .find((part: string) => part.startsWith('pft_offer='))
        ?.slice('pft_offer='.length)
      const response = await handlePaid(order, payload, paymentStatus, offerId)
      if (!response.ok) await releaseWebhookEvent(eventId)
      return response
    }

    // Intermediate states (waiting, confirming, sending, partially_paid) and repeats are acknowledged only.
    if (!nextStatus || order.status === 'PAID' || order.status === nextStatus) {
      return json({ ok: true, orderId, status: order.status, paymentStatus })
    }

    // Conditional update keeps a late failure/expiry IPN from overwriting a PAID order.
    const { count } = await prisma.order.updateMany({
      where: { id: order.id, status: { not: 'PAID' } },
      data: { status: nextStatus, rawPayload: payload },
    })
    if (count === 0) return json({ ok: true, orderId, status: 'PAID', paymentStatus })
    console.info('NOWPayments IPN applied', orderId, paymentStatus, '->', nextStatus)
    return json({ ok: true, orderId, status: nextStatus, paymentStatus })
  } catch (error) {
    await releaseWebhookEvent(eventId)
    console.error('NOWPayments IPN processing failed', orderId, error)
    return json({ error: 'Unable to process IPN' }, 500)
  }
}

function asObject(value: Prisma.JsonValue | null): Prisma.JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Prisma.JsonObject) : {}
}

function ipnRecord(ipn: NowPaymentsIpn, paymentStatus: string) {
  return {
    paymentId: ipn.payment_id != null ? String(ipn.payment_id) : null,
    invoiceId: ipn.invoice_id != null ? String(ipn.invoice_id) : null,
    paymentStatus,
    priceAmount: ipn.price_amount ?? null,
    priceCurrency: ipn.price_currency ?? null,
    payAmount: ipn.pay_amount ?? null,
    actuallyPaid: ipn.actually_paid ?? null,
    payCurrency: ipn.pay_currency ?? null,
    outcomeAmount: ipn.outcome_amount ?? null,
    outcomeCurrency: ipn.outcome_currency ?? null,
    receivedAt: new Date().toISOString(),
  }
}

const SET_PASSWORD_TTL_MS = 7 * 24 * 60 * 60_000
const STALE_EMAIL_MS = 2 * 60_000

/**
 * Marks the order PAID and provisions its trading account(s) in one transaction, then emails access details.
 * Safe to replay: provisioning is claimed via `provisionedAt`. The credentials email is sent by the request that
 * provisioned, and re-sent (with a fresh set-password token) by later IPNs only after it FAILED or got stuck.
 * Returning 5xx makes NOWPayments retry the IPN, which retries whatever step failed.
 */
async function handlePaid(order: Order, payload: Prisma.JsonObject, paymentStatus: string, offerId?: string) {
  const { prisma } = await import('@/lib/prisma')
  const orderId = order.providerOrderId

  let plan: ChallengePlan | null = null
  try {
    plan = planFromOrderPayload(order.rawPayload)
  } catch (error) {
    if (!(error instanceof InvalidOrderPayloadError)) throw error
    console.error('Paid order cannot be provisioned automatically', orderId, error.message)
  }
  let provisioned: Awaited<ReturnType<typeof provisionOrderAccountsInTx>> | undefined
  try {
    provisioned = await prisma.$transaction(async (tx) => {
      await tx.order.updateMany({
        where: { id: order.id, status: { not: 'PAID' } },
        data: { status: 'PAID', rawPayload: payload },
      })
      const claim = await tx.order.updateMany({
        where: { id: order.id, provisionedAt: null },
        data: { provisionedAt: new Date(), credentialsEmailStatus: isEmailConfigured() ? 'PENDING' : 'SKIPPED' },
      })
      // Already claimed (provisioned, blocked, or being recovered): never provision twice.
      if (claim.count === 0) return null

      const fresh = await tx.order.findUniqueOrThrow({ where: { id: order.id } })
      // One redemption per order, in the same transaction as provisioning.
      // A repeated IPN finds the existing row and never increments twice.
      const raw = order.rawPayload as Record<string, unknown> | null
      const promoId = raw?.promoCodeId
      const amountOff = raw?.discountAmount
      if (typeof promoId === 'string' && typeof amountOff === 'number') {
        const existing = await tx.promoRedemption.findUnique({ where: { orderId: order.id } })
        if (!existing) {
          await tx.promoRedemption.create({
            data: {
              id: `pr-${order.id}`,
              promoId,
              orderId: order.id,
              userId: order.userId,
              amountOff,
            },
          })
          await tx.promoCode.update({
            where: { id: promoId },
            data: { redeemedCount: { increment: 1 } },
          })
        }
      }
      return provisionOrderAccountsInTx(tx, fresh, payload)
    })
  } catch (error) {
    // The payment is confirmed: keep it PAID and open a bounded recovery case instead
    // of losing the purchase. No refund or transfer happens automatically.
    const recorded = await prisma.$transaction((tx) =>
      recordProvisioningFailure(tx, { orderId: order.id, payload, error }),
    )
    console.error('[pft provisioning] Paid order needs recovery', orderId, recorded.code)
    if (recorded.alreadyProvisioned) {
      return json({ ok: true, orderId, status: 'PAID', paymentStatus, alreadyProvisioned: true })
    }
    if (recorded.retryable) {
      // Transient failure: NOWPayments retries the IPN and the recovery worker retries.
      return json({ error: 'Provisioning failed temporarily; retry scheduled' }, 500)
    }
    return json({
      ok: true,
      orderId,
      status: 'PAID',
      paymentStatus,
      provisioningBlocked: true,
      recovery: recorded.status,
      reason: recorded.code,
    })
  }

  if (provisioned) {
    console.info('Paid order provisioned', orderId, provisioned.primary.displayId, provisioned.standby?.displayId ?? '')
  }

  const fresh = await prisma.order.findUniqueOrThrow({
    where: { id: order.id },
    include: { user: { select: { id: true, email: true, name: true, passwordHash: true } } },
  })
  const accounts = asObject(asObject(fresh.rawPayload).provisioning as Prisma.JsonValue)
  const response = { ok: true, orderId, status: 'PAID', paymentStatus, accountId: fresh.accountId }

  // Promo-offer attribution. Recorded for every paid order that carries the
  // click cookie, before any early return, and never allowed to fail the IPN.
  if (offerId) {
    await recordOfferPurchase(prisma, {
      offerId,
      orderId: order.id,
      userId: fresh.user.id,
      amount: order.amount,
    })
  }

  const stuck =
    fresh.credentialsEmailStatus === 'PENDING' &&
    fresh.provisionedAt !== null &&
    Date.now() - fresh.provisionedAt.getTime() > STALE_EMAIL_MS
  const shouldSend = provisioned !== null || fresh.credentialsEmailStatus === 'FAILED' || stuck
  if (!plan || !fresh.accountId || !shouldSend || !isEmailConfigured()) {
    return json({ ...response, credentialsEmail: fresh.credentialsEmailStatus })
  }

  const select = { id: true, displayId: true, mt5Login: true, mt5Server: true, status: true } as const
  const [primary, standby] = await Promise.all([
    prisma.tradingAccount.findUniqueOrThrow({ where: { id: fresh.accountId }, select }),
    typeof accounts.standbyAccountId === 'string'
      ? prisma.tradingAccount.findUnique({ where: { id: accounts.standbyAccountId }, select })
      : null,
  ])

  // Idempotent per account: a repeated IPN gets null and the email says the
  // password was in a previous message. Never log the returned plaintext.
  const [primaryCredential, standbyCredential] = await Promise.all([
    ensureTerminalCredential(primary.id),
    standby ? ensureTerminalCredential(standby.id) : Promise.resolve(null),
  ])

  const access = hasUsablePassword(fresh.user.passwordHash)
    ? { url: `${appUrl()}/login`, setPassword: false }
    : { url: setPasswordUrl(await issuePasswordToken(fresh.user.id, SET_PASSWORD_TTL_MS)), setPassword: true }

  const result = await sendCredentialsEmail({
    trading: {
      primary: primaryCredential?.password ?? null,
      standby: standbyCredential?.password ?? null,
    },
    access,
    providerOrderId: orderId,
    email: fresh.user.email,
    fullName: fresh.user.name,
    plan,
    primary: primary as ProvisionedAccount,
    standby: standby as ProvisionedAccount | null,
  })
  await prisma.order.update({
    where: { id: order.id },
    data: {
      credentialsEmailStatus: result.status,
      credentialsEmailSentAt: result.status === 'SENT' ? new Date() : null,
      credentialsEmailError: result.status === 'SENT' ? null : result.error.slice(0, 500),
    },
  })

  if (result.status === 'FAILED') {
    console.error('Credentials email failed', orderId, result.error)
    return json({ error: 'Account provisioned but credentials email failed; retry later' }, 502)
  }
  return json({ ...response, credentialsEmail: result.status })
}
