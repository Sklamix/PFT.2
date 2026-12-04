import { NextResponse } from 'next/server'
import { ResetError, getResetEligibility, type ResetOrderPayload } from '@/lib/accounts/reset'
import { jsonError, safeError } from '@/lib/admin/http'
import { createNowPaymentsInvoice, PAY_CURRENCY } from '@/lib/payments/nowpayments-invoice'
import { residenceBlockForUser } from '@/lib/legal/residence-guard'
import { prisma } from '@/lib/prisma'
import { RULES_VERSION } from '@/lib/rules/version'
import { authorizeAccount } from '@/lib/trader/guard'

export const dynamic = 'force-dynamic'

/**
 * Starts a paid reset for a breached account. The account itself is provisioned
 * by the payment webhook, never by this request, so an unpaid invoice cannot
 * create a fresh account.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const { session, error } = await authorizeAccount(id)
  if (error) return error
  if (!session) return jsonError('Unauthorized', 401)

  // A paid reset is a purchase, so it is gated exactly like a challenge invoice.
  const residenceBlock = await residenceBlockForUser(session.sub)
  if (residenceBlock) return jsonError(residenceBlock, 403)

  try {
    const eligibility = await getResetEligibility(id)
    const account = await prisma.tradingAccount.findUniqueOrThrow({
      where: { id },
      select: { displayId: true, user: { select: { email: true, name: true } } },
    })

    const orderId = `PFT-RESET-${Date.now()}`
    const invoice = await createNowPaymentsInvoice({
      amount: eligibility.price,
      orderId,
      description: `PFT reset · ${account.displayId}`,
      email: account.user.email,
      // Reset flow keeps the existing fixed USDT TRC20 behaviour.
      payCurrency: PAY_CURRENCY,
    })
    if (!invoice.ok) return jsonError(invoice.error, 503)

    const payload: ResetOrderPayload = {
      product: 'RESET',
      resetAccountId: id,
      planSize: eligibility.planSize,
      evaluationType: eligibility.challengeType === 'one-step' ? '1-Step' : '2-Step',
      drawdownMode: eligibility.drawdownMode,
      dailyLossType: eligibility.dailyLossType,
      discountPct: eligibility.discountPct,
      basePrice: eligibility.price / (1 - eligibility.discountPct / 100),
      totalAmount: eligibility.price,
    }

    const order = await prisma.order.create({
      data: {
        userId: session.sub,
        provider: 'nowpayments',
        providerOrderId: orderId,
        providerInvoiceId: invoice.providerInvoiceId,
        paymentUrl: invoice.url,
        amount: eligibility.price.toString(),
        currency: 'USD',
        status: 'PENDING',
        rulesVersion: RULES_VERSION,
        invoiceEmailStatus: 'SKIPPED',
        rawPayload: payload,
      },
      select: { id: true },
    })

    await prisma.auditLog.create({
      data: {
        actorId: session.sub,
        accountId: id,
        action: 'RESET_CHECKOUT_STARTED',
        reason: `Paid reset checkout at ${eligibility.price.toFixed(2)} USD`,
        metadata: {
          orderId: order.id,
          discountPct: eligibility.discountPct,
          price: eligibility.price,
          basePrice: payload.basePrice,
        },
      },
    })

    return NextResponse.json({
      url: invoice.url,
      orderId,
      price: eligibility.price,
      discountPct: eligibility.discountPct,
    })
  } catch (error) {
    if (error instanceof ResetError) {
      if (error.code === 'not_found') return jsonError(error.message, 404)
      return jsonError(error.message, 409)
    }
    return safeError(error)
  }
}
