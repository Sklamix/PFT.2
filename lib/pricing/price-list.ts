import { isAccountAvailable, type AccountSize } from '@/lib/challenges'

/**
 * The single code-side mirror of ChallengePricing. The database remains the
 * source of truth; this list is the canonical fallback and the only place that
 * marketing "from $X" copy reads from. Keep in sync with
 * prisma/seed-challenge-pricing.ts, which imports it directly.
 */
export type PriceRow = {
  accountSize: number
  challengeType: '1-STEP' | '2-STEP'
  dailyLossType: 3 | 4 | 5
  price: number
}

export const PRICE_LIST: readonly PriceRow[] = [
  { accountSize: 1_000, challengeType: '1-STEP', dailyLossType: 4, price: 15 },
  { accountSize: 1_000, challengeType: '2-STEP', dailyLossType: 3, price: 9 },
  { accountSize: 1_000, challengeType: '2-STEP', dailyLossType: 5, price: 12 },
  { accountSize: 3_000, challengeType: '1-STEP', dailyLossType: 4, price: 25 },
  { accountSize: 3_000, challengeType: '2-STEP', dailyLossType: 3, price: 19 },
  { accountSize: 3_000, challengeType: '2-STEP', dailyLossType: 5, price: 26 },
  { accountSize: 5_000, challengeType: '1-STEP', dailyLossType: 4, price: 39 },
  { accountSize: 5_000, challengeType: '2-STEP', dailyLossType: 3, price: 25 },
  { accountSize: 5_000, challengeType: '2-STEP', dailyLossType: 5, price: 34 },
  { accountSize: 10_000, challengeType: '1-STEP', dailyLossType: 4, price: 69 },
  { accountSize: 10_000, challengeType: '2-STEP', dailyLossType: 3, price: 43 },
  { accountSize: 10_000, challengeType: '2-STEP', dailyLossType: 5, price: 58 },
  { accountSize: 25_000, challengeType: '1-STEP', dailyLossType: 4, price: 159 },
  { accountSize: 25_000, challengeType: '2-STEP', dailyLossType: 3, price: 109 },
  { accountSize: 25_000, challengeType: '2-STEP', dailyLossType: 5, price: 148 },
] as const

/** Minimum price across available account sizes — $9 at 2-Step / $1k / 3%. */
export const ENTRY_PRICE_USD = Math.min(
  ...PRICE_LIST.filter((row) => isAccountAvailable(row.accountSize as AccountSize)).map((row) => row.price),
)

export const entryPriceLabel = () => `from $${ENTRY_PRICE_USD}`

export function canonicalPrice(
  row: Pick<PriceRow, 'accountSize' | 'challengeType' | 'dailyLossType'>,
): number | null {
  return (
    PRICE_LIST.find(
      (candidate) =>
        candidate.accountSize === row.accountSize &&
        candidate.challengeType === row.challengeType &&
        candidate.dailyLossType === row.dailyLossType,
    )?.price ?? null
  )
}
