import { STATIC_DRAWDOWN_PREMIUM, type DrawdownMode } from '@/lib/challenges'
import { ResetError } from '@/lib/accounts/reset'
import { canonicalPrice } from '@/lib/pricing/price-list'
import { prisma } from '@/lib/prisma'

export type BasePriceInput = {
  accountSize: number
  challengeType: '1-STEP' | '2-STEP'
  dailyLossType: number
  drawdownMode?: DrawdownMode
  accountId?: string
}

/**
 * The plan's real price comes from ChallengePricing. A missing DB row falls back
 * to the canonical list so a trader is never blocked by a config slip; the slip
 * is logged. If neither source has the plan, reset fails closed with `provisioning`.
 */
export async function resolveBasePrice(input: BasePriceInput): Promise<number> {
  const row = await prisma.challengePricing.findUnique({
    where: {
      accountSize_challengeType_dailyLossType: {
        accountSize: input.accountSize,
        challengeType: input.challengeType,
        dailyLossType: input.dailyLossType,
      },
    },
    select: { price: true },
  })
  return resolveBasePriceFromRow(row ? Number(row.price) : null, input)
}

/** Pure part of the resolver so both DB-hit and fallback paths are testable. */
export function resolveBasePriceFromRow(rowPrice: number | null, input: BasePriceInput): number {
  let base = rowPrice
  if (base == null) {
    base = canonicalPrice({
      accountSize: input.accountSize,
      challengeType: input.challengeType,
      dailyLossType: input.dailyLossType as 3 | 4 | 5,
    })
    if (base != null) {
      console.warn('[reset] pricing row missing', {
        accountId: input.accountId ?? null,
        accountSize: input.accountSize,
        challengeType: input.challengeType,
        dailyLossType: input.dailyLossType,
      })
    }
  }
  if (base == null) {
    throw new ResetError('Pricing is not configured for this plan.', 'provisioning')
  }

  return input.drawdownMode === 'static' ? Math.round(base * (1 + STATIC_DRAWDOWN_PREMIUM)) : base
}
