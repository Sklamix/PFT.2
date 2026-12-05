import { after, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { isIP } from 'node:net'
import { Prisma } from '@prisma/client'
import { checkAccountLimits } from '@/lib/accounts/limits'
import {
  ACCOUNT_SIZES,
  UNAVAILABLE_TIER_MESSAGE,
  FROZEN_BACKUP_POLICY,
  getCheckoutTotal,
  getFrozenBackupPrice,
  isAccountAvailable,
  STATIC_DRAWDOWN_PREMIUM,
  type AccountSize,
  type ChallengeType,
  type DrawdownMode,
} from '@/lib/challenges'
import { isEmailConfigured } from '@/lib/email/resend'
import { sendCheckoutInvoiceEmail, type CheckoutInvoiceDetails } from '@/lib/email/checkout-invoice'
import { recordActivity } from '@/lib/admin/activity'
import { resolveBuyerId, validatePromo } from '@/lib/promo/validate'
import { RULES_VERSION } from '@/lib/rules/version'
import { countryByValue, residenceRestrictionError } from '@/lib/countries'
import { residenceBlockForUser } from '@/lib/legal/residence-guard'
import { getTraderSession } from '@/lib/trader/auth'
import { isRateLimited } from '@/lib/trader/rate-limit'
import { PROMO_PUBLIC_ERROR } from '@/lib/promo/validate'
import {
  createNowPaymentsInvoice,
  isSupportedPayCurrency,
  PAY_CURRENCY,
  resolveInvoiceAmount,
  type SupportedPayCurrency,
} from '@/lib/payments/nowpayments-invoice'
import {
  claimCheckoutIntent,
  checkoutIntentKey,
  completeCheckoutIntentInTx,
  failCheckoutIntent,
  normalizeEmail,
} from '@/lib/payments/checkout-intent'

/** Placeholder written for a user created by an unpaid guest checkout. */
const PENDING_INVITE_HASH = 'pending-invite'

const PAY_CURRENCY_LABELS: Record<string, string> = {
  usdttrc20: 'USDT (TRC20)',
  usdterc20: 'USDT (ERC20)',
  usdtton: 'USDT (TON)',
  btc: 'BTC',
  eth: 'ETH',
  ltc: 'LTC',
  trx: 'TRX',
  sol: 'SOL',
  usdc: 'USDC',
}

function parsePlanSize(value: unknown): AccountSize | null {
  const size = typeof value === 'number' ? value : Number(value)
  return (ACCOUNT_SIZES as readonly number[]).includes(size) ? (size as AccountSize) : null
}

function parseEvaluationType(value: unknown): ChallengeType | null {
  if (value === '1-Step' || value === 'one-step') return 'one-step'
  if (value === '2-Step' || value === 'two-step') return 'two-step'
  return null
}

function parseDrawdownMode(value: unknown): DrawdownMode {
  return value === 'static' ? 'static' : 'trailing'
}

/** Best-effort anti-abuse signal. Never used as a sole identity or block reason. */
function clientIp(req: Request): string | null {
  const forwarded = req.headers.get('x-forwarded-for')
  const candidate =
    forwarded?.split(',')[0]?.trim() || req.headers.get('x-real-ip')?.trim() || ''
  return isIP(candidate) ? candidate.slice(0, 64) : null
}

export async function POST(req: Request) {
  let claimedIntentKey: string | null = null
  try {
    const body = await req.json()
    const { email, fullName, paymentMethod, country, promoCode, payCurrency, company } = body as {
      email?: unknown
      fullName?: unknown
      paymentMethod?: unknown
      country?: unknown
      promoCode?: unknown
      payCurrency?: unknown
      /** Hidden honeypot: humans never see this field, bots tend to fill it. */
      company?: unknown
    }
    if (typeof company === 'string' && company.trim().length > 0) {
      // Same answer as a normal decline: do not confirm the trap to a bot.
      return NextResponse.json({ error: 'Unable to start checkout. Please try again.' }, { status: 400 })
    }

    const planSize = parsePlanSize(body.planSize)
    const evaluationType = parseEvaluationType(body.evaluationType)
    const drawdownMode = parseDrawdownMode(body.drawdownMode)

    if (!planSize || !evaluationType) {
      return NextResponse.json({ error: 'Select a valid account size and evaluation type.' }, { status: 400 })
    }

    if (!isAccountAvailable(planSize)) {
      return NextResponse.json({ error: UNAVAILABLE_TIER_MESSAGE }, { status: 400 })
    }

    const hasFrozenBackup = body.hasFrozenBackup === true || body.hasSecondAccount === true

    const traderEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
    if (!traderEmail.includes('@')) {
      return NextResponse.json({ error: 'A valid email is required to deliver PFT terminal credentials.' }, { status: 400 })
    }
    const traderSession = await getTraderSession()
    if (traderSession && traderSession.email.toLowerCase() !== traderEmail) {
      return NextResponse.json({ error: 'Challenge purchases must use the email address on your signed-in account.' }, { status: 403 })
    }

    // Bound the cost of abandoned checkouts: each one creates a DB identity,
    // a provider invoice and an email even when nobody pays. Per-IP is generous
    // so a shared office/VPN is not punished; per-email is tighter.
    const [ipLimited, emailLimited] = await Promise.all([
      isRateLimited(`checkout-ip:${clientIp(req)}`, 15, 60 * 60_000),
      isRateLimited(`checkout-email:${traderEmail}`, 5, 60 * 60_000),
    ])
    if (ipLimited || emailLimited) {
      return NextResponse.json(
        { error: 'Too many checkout attempts. Please wait an hour before trying again.' },
        { status: 429, headers: { 'Retry-After': '3600' } },
      )
    }

    if (paymentMethod && paymentMethod !== 'crypto') {
      return NextResponse.json(
        { error: 'Card processing is in review. Pay with crypto for instant activation.' },
        { status: 400 },
      )
    }

    if (payCurrency !== undefined && payCurrency !== null && !isSupportedPayCurrency(payCurrency)) {
      return NextResponse.json({ error: 'Unsupported payment currency.' }, { status: 400 })
    }
    const selectedCurrency: SupportedPayCurrency | null =
      payCurrency == null ? null : (payCurrency as SupportedPayCurrency)

    const dailyLossType = evaluationType === 'one-step'
      ? 4
      : body.dailyLossType === 3 || body.dailyLossType === 5
        ? body.dailyLossType
        : null
    if (dailyLossType === null) {
      return NextResponse.json({ error: 'Select a valid 2-Step daily loss limit.' }, { status: 400 })
    }
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ error: 'Dynamic challenge pricing is temporarily unavailable.' }, { status: 503 })
    }
    const { prisma } = await import('@/lib/prisma')

    // Guest checkout is for people without a registered account. Without this,
    // anyone could type a stranger's email and attach a paid challenge — or
    // overwrite their profile name — without proving access to that mailbox.
    //
    // A `pending-invite` row is NOT a registered account: it is the placeholder
    // an earlier unfinished guest checkout created. It has no password, no login
    // and no history, so refusing it would strand a returning buyer in a loop
    // ("sign in" → cannot sign in). Let them finish the purchase; the set-password
    // link arrives with the credentials after payment.
    if (!traderSession) {
      const existing = await prisma.user.findFirst({
        where: { email: { equals: traderEmail, mode: 'insensitive' } },
        select: { id: true, passwordHash: true },
      })
      if (existing && existing.passwordHash !== PENDING_INVITE_HASH) {
        return NextResponse.json(
          {
            error:
              'This email already has a PFT account. Sign in and buy the challenge from your dashboard — purchases for an existing account cannot be made from the public site. If you never set a password, use Forgot password on the sign-in page.',
            code: 'ACCOUNT_EXISTS',
          },
          { status: 409 },
        )
      }
    }

    const evaluationLabel = evaluationType === 'one-step' ? '1-Step' : '2-Step'

    // Resume an existing pending order for the same plan instead of creating a
    // duplicate invoice. This keeps the email's "Pay" link and the order ID stable
    // when the trader retries or re-opens checkout.
    if (traderSession) {
      const pending = await prisma.order.findMany({
        where: { userId: traderSession.sub, status: 'PENDING' },
        select: { id: true, providerOrderId: true, paymentUrl: true, rawPayload: true },
        orderBy: { createdAt: 'desc' },
      })
      const existing = pending.find((order) => {
        const payload =
          order.rawPayload && typeof order.rawPayload === 'object' && !Array.isArray(order.rawPayload)
            ? (order.rawPayload as Record<string, unknown>)
            : {}
        return (
          Number(payload.planSize) === planSize &&
          payload.evaluationType === evaluationLabel &&
          (typeof payload.drawdownMode === 'string' ? payload.drawdownMode : 'trailing') === drawdownMode &&
          (typeof payload.dailyLossType === 'number' ? payload.dailyLossType : evaluationType === 'one-step' ? 4 : 3) ===
            dailyLossType &&
          (payload.hasFrozenBackup === true) === hasFrozenBackup
        )
      })
      if (existing?.paymentUrl) {
        return NextResponse.json({ url: existing.paymentUrl, orderId: existing.providerOrderId, resumed: true })
      }
    }

    // D7: one active payable invoice per (identity, product). The unique intent key is
    // the database guarantee; concurrent losers receive the winner's invoice.
    const intentKey = checkoutIntentKey({
      email: traderEmail,
      planSize,
      evaluationType: evaluationLabel,
      drawdownMode,
      dailyLossType,
      hasFrozenBackup,
    })
    const intent = await claimCheckoutIntent(prisma, {
      key: intentKey,
      email: traderEmail,
      userId: traderSession?.sub ?? null,
    })
    if (intent.state === 'existing') {
      return NextResponse.json({ url: intent.paymentUrl, orderId: intent.orderId, resumed: true })
    }
    if (intent.state === 'in_progress') {
      // Safe "still processing" contract: the client may poll /api/checkout/status
      // instead of starting a second purchase. No second invoice is created.
      return NextResponse.json(
        {
          status: 'PROCESSING',
          retryAfterMs: 1500,
          message: 'Your purchase is being prepared. Please wait for the existing invoice.',
        },
        { status: 202 },
      )
    }
    claimedIntentKey = intentKey

    const limitUserId =
      traderSession?.sub ??
      (await prisma.user.findUnique({ where: { email: traderEmail }, select: { id: true } }))?.id
    if (limitUserId) {
      const buyer = await prisma.user.findUnique({
        where: { id: limitUserId },
        select: { riskFlaggedAt: true, abuseFlaggedAt: true },
      })
      if (buyer?.abuseFlaggedAt) {
        return NextResponse.json(
          { error: 'New purchases are not available on this account. Contact support if you believe this is a mistake.' },
          { status: 403 },
        )
      }
      if (buyer?.riskFlaggedAt) {
        return NextResponse.json(
          { error: 'New purchases are paused while a risk review on your trading activity is open.' },
          { status: 403 },
        )
      }
      const usage = await prisma.$transaction((tx) => checkAccountLimits(tx, limitUserId, planSize))
      if (!usage.ok) {
        return NextResponse.json({ error: usage.message }, { status: 409 })
      }
    }
    const configuredPrice = await prisma.challengePricing.findUnique({
      where: {
        accountSize_challengeType_dailyLossType: {
          accountSize: planSize,
          challengeType: evaluationType === 'one-step' ? '1-STEP' : '2-STEP',
          dailyLossType,
        },
      },
      select: { price: true },
    })
    if (!configuredPrice) {
      return NextResponse.json({ error: 'Pricing is not configured for this challenge.' }, { status: 503 })
    }
    const fee = Math.round(configuredPrice.price * (drawdownMode === 'static' ? 1 + STATIC_DRAWDOWN_PREMIUM : 1))
    const frozenBackupPrice = hasFrozenBackup ? getFrozenBackupPrice(fee) : 0
    const totalAmount = getCheckoutTotal(fee, hasFrozenBackup)
    const amount = Number(totalAmount.toFixed(2))

    const promo = typeof promoCode === 'string' ? promoCode : undefined

    // Validate against the full amount (base + frozen backup) before creating an invoice.
    let appliedPromo: Awaited<ReturnType<typeof validatePromo>> | null = null
    let chargedAmount = amount
    if (promo) {
      const buyerId = await resolveBuyerId(traderSession?.sub, traderEmail, async (normalized) =>
        (await prisma.user.findFirst({ where: { email: { equals: normalized, mode: 'insensitive' } }, select: { id: true } }))?.id,
      )
      const result = await validatePromo(
        promo,
        {
          accountSize: planSize,
          challengeType: evaluationType === 'one-step' ? '1-STEP' : '2-STEP',
          dailyLossType,
          userId: buyerId,
          backupAmount: frozenBackupPrice,
        },
        amount,
      )
      if (!result.ok) {
        return NextResponse.json({ error: PROMO_PUBLIC_ERROR }, { status: 400 })
      }
      appliedPromo = result
      chargedAmount = result.totalAfter
    }

    // Residence gate. An invoice is the point of no return: once NOWPayments has
    // it, refusing the buyer means a refund. The country is therefore validated
    // here as well as in the profile and preferences routes, and an unresolvable
    // value is refused rather than treated as "unknown, so allowed" — the old
    // hardcoded shortlist accepted an "Other" option that was never checked.
    //
    // The intent claimed above is released on refusal. Without that, a blocked
    // buyer who retried with a different country would get 202 PROCESSING until
    // the claim expired instead of a clear answer.
    const refuseResidence = async (message: string, status: 400 | 403) => {
      if (claimedIntentKey) await failCheckoutIntent(prisma, claimedIntentKey)
      return NextResponse.json({ error: message }, { status })
    }
    const residence = countryByValue(typeof country === 'string' ? country : '')
    if (!residence) return await refuseResidence('Select your country or region.', 400)
    const residenceBlock = residenceRestrictionError(residence.code)
    if (residenceBlock) return await refuseResidence(residenceBlock, 403)
    // A declared country can disagree with the stored profile; the stricter of the
    // two wins so an existing account cannot buy its way around the block.
    if (traderSession) {
      const accountBlock = await residenceBlockForUser(traderSession.sub)
      if (accountBlock) return await refuseResidence(accountBlock, 403)
    }
    const countryCode = residence.code
    const displayName = typeof fullName === 'string' && fullName.trim() ? fullName.trim() : traderEmail.split('@')[0]

    // Collision-resistant: providerOrderId is unique and is the webhook's only lookup key.
    // A millisecond-only id could collide and strand a paid invoice without an order.
    const orderId = `PFT-${Date.now()}-${randomUUID().slice(0, 8)}`
    const { invoiceAmount, networkTopUp } = await resolveInvoiceAmount(
      chargedAmount,
      selectedCurrency ?? PAY_CURRENCY,
    )
    const invoice = await createNowPaymentsInvoice({
      orderId,
      amount: invoiceAmount,
      description: `PFT Challenge ${planSize / 1000}k (${evaluationLabel})`,
      email: traderEmail,
      // No field when "Any currency" is selected: the hosted page lets the buyer choose.
      ...(selectedCurrency ? { payCurrency: selectedCurrency } : {}),
    })
    if (!invoice.ok) {
      await failCheckoutIntent(prisma, intentKey)
      return NextResponse.json({ error: invoice.error }, { status: 400 })
    }
    const invoiceUrl = invoice.url
    const providerInvoiceId = invoice.providerInvoiceId

    const invoiceDetails: CheckoutInvoiceDetails & {
      payCurrency: SupportedPayCurrency | null
      promoId: string | null
      promoCode: string | null
      discountAmount: number
      networkTopUp: number
    } = {
      orderId,
      email: traderEmail,
      fullName: displayName,
      invoiceUrl,
      planSize,
      evaluationLabel,
      drawdownMode,
      hasFrozenBackup,
      basePrice: fee,
      frozenBackupPrice,
      totalAmount: invoiceAmount,
      networkTopUp,
      promoId: appliedPromo?.promoId ?? null,
      promoCode: appliedPromo?.code ?? (promo ?? null),
      discountAmount: appliedPromo?.amountOff ?? 0,
      payCurrencyLabel: selectedCurrency
        ? (PAY_CURRENCY_LABELS[selectedCurrency] ?? selectedCurrency.toUpperCase())
        : 'Your choice at checkout',
      payCurrency: selectedCurrency,
    }

    const persistedOrderId = await persistPendingOrder(
      {
        ...invoiceDetails,
        dailyLossType,
        providerInvoiceId,
        countryCode,
        promo,
        intentKey,
        checkoutIp: clientIp(req),
      },
      // Only a signed-in owner may update the stored profile name; guest checkouts may not rename accounts by email.
      Boolean(traderSession),
    )

    // Fail closed: without a persisted order the provider IPN cannot be matched to a
    // purchase, so a paid invoice would be captured with no account and no trace.
    if (process.env.DATABASE_URL && !persistedOrderId) {
      console.error('Checkout aborted: order row could not be persisted', orderId)
      await failCheckoutIntent(prisma, intentKey)
      return NextResponse.json(
        { error: 'Checkout is temporarily unavailable. Please try again in a moment.' },
        { status: 503 },
      )
    }

    // Runs after the response is sent so a slow or failing email provider never blocks the redirect.
    after(() => deliverInvoiceEmail(invoiceDetails, persistedOrderId))

    if (traderSession) {
      void recordActivity({
        actorId: traderSession.sub,
        action: 'TRADER_CHECKOUT_CREATED',
        request: req,
        metadata: { orderId, planSize, evaluation: evaluationLabel, amount },
      })
    }
    return NextResponse.json({ url: invoiceUrl, orderId })
  } catch (error) {
    console.error('Checkout route error:', error)
    if (claimedIntentKey) {
      try {
        const { prisma } = await import('@/lib/prisma')
        await failCheckoutIntent(prisma, claimedIntentKey)
      } catch (releaseError) {
        console.error('Checkout intent release failed', releaseError)
      }
    }
    return NextResponse.json({ error: 'Unable to start checkout. Please try again.' }, { status: 500 })
  }
}

async function persistPendingOrder(
  order: CheckoutInvoiceDetails & {
    payCurrency: SupportedPayCurrency | null
    promoId: string | null
    promoCode: string | null
    discountAmount: number
    dailyLossType: number | null
    providerInvoiceId: string | null
    countryCode?: string
    promo?: string
    intentKey: string
    checkoutIp: string | null
  },
  allowProfileUpdate: boolean,
): Promise<string | null> {
  if (!process.env.DATABASE_URL) return null
  try {
    const { prisma } = await import('@/lib/prisma')
    const email = normalizeEmail(order.email)
    // D6: one identity per normalized email. Case variants are the same trader, so
    // allocation limits cannot be multiplied by re-registering with different casing.
    const user =
      (await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
      })) ??
      (await prisma.user
        .create({
          data: {
            email,
            passwordHash: PENDING_INVITE_HASH,
            name: order.fullName,
            role: 'TRADER',
          },
        })
        .catch(async (error) => {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            const raced = await prisma.user.findFirst({
              where: { email: { equals: email, mode: 'insensitive' } },
            })
            if (raced) return raced
          }
          throw error
        }))

    if (allowProfileUpdate && user.name !== order.fullName) {
      await prisma.user.updateMany({ where: { id: user.id }, data: { name: order.fullName } })
    }
    if (order.checkoutIp) {
      // Anti-abuse signal only, and only when no login IP was captured yet. IP is never
      // a sole identifier or an automatic block reason.
      await prisma.user.updateMany({
        where: { id: user.id, lastLoginIp: null },
        data: { lastLoginIp: order.checkoutIp },
      })
    }

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.order.create({
        data: {
          userId: user.id,
          provider: 'nowpayments',
          providerOrderId: order.orderId,
          checkoutIntentKey: order.intentKey,
          providerInvoiceId: order.providerInvoiceId,
          paymentUrl: order.invoiceUrl,
          amount: order.totalAmount.toString(),
          currency: 'USD',
          status: 'PENDING',
          promoCodeId: order.promoId,
          discountAmount: order.discountAmount,
          rulesVersion: RULES_VERSION,
          invoiceEmailStatus: isEmailConfigured() ? 'PENDING' : 'SKIPPED',
          rawPayload: {
            planSize: order.planSize,
            evaluationType: order.evaluationLabel,
            email: order.email,
            fullName: order.fullName,
            paymentMethod: 'crypto',
            payCurrency: order.payCurrency,
            country: order.countryCode ?? null,
            promoCode: order.promoCode,
            promoCodeId: order.promoId,
            discountAmount: order.discountAmount,
            drawdownMode: order.drawdownMode,
            dailyLossType: order.dailyLossType,
            hasFrozenBackup: order.hasFrozenBackup,
            basePrice: order.basePrice,
            frozenBackupPrice: order.frozenBackupPrice,
            totalAmount: order.totalAmount,
            frozenBackupPolicy: order.hasFrozenBackup ? FROZEN_BACKUP_POLICY : null,
          },
        },
      })
      await completeCheckoutIntentInTx(tx, {
        key: order.intentKey,
        orderId: row.id,
        paymentUrl: order.invoiceUrl,
      })
      return row
    })
    return created.id
  } catch (persistError) {
    console.error('Checkout order persist failed', order.orderId, persistError)
    return null
  }
}

async function deliverInvoiceEmail(details: CheckoutInvoiceDetails, persistedOrderId: string | null) {
  const result = await sendCheckoutInvoiceEmail(details)
  if (result.status === 'FAILED') {
    console.error('Checkout invoice email failed', details.orderId, result.error)
  } else if (result.status === 'SKIPPED') {
    console.warn('Checkout invoice email skipped', details.orderId, result.error)
  }

  if (!persistedOrderId) return
  try {
    const { prisma } = await import('@/lib/prisma')
    await prisma.order.update({
      where: { id: persistedOrderId },
      data: {
        invoiceEmailStatus: result.status,
        invoiceEmailSentAt: result.status === 'SENT' ? new Date() : null,
        invoiceEmailError: result.status === 'SENT' ? null : result.error.slice(0, 500),
      },
    })
  } catch (updateError) {
    console.error('Checkout invoice email status update failed', details.orderId, updateError)
  }
}
