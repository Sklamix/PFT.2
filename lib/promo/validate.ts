import { prisma } from '@/lib/prisma'

export type PromoContext = {
  accountSize: number
  challengeType: '1-STEP' | '2-STEP'
  dailyLossType: 3 | 4 | 5
  userId?: string
  /** Frozen backup price; only discounted when appliesToBackup is true. */
  backupAmount?: number
}

/**
 * Guests still resolve to the user row that will own the order (matched by email
 * in persistPendingOrder). Resolving it before validation closes the per-user
 * limit bypass where the same code was reused by checking out logged out.
 */
export async function resolveBuyerId(
  sessionUserId: string | undefined,
  email: string,
  findByEmail: (normalizedEmail: string) => Promise<string | undefined>,
): Promise<string | undefined> {
  if (sessionUserId) return sessionUserId
  return findByEmail(email.trim().toLowerCase())
}

export type PromoReason =
  | 'NOT_FOUND'
  | 'INACTIVE'
  | 'EXPIRED'
  | 'EXHAUSTED'
  | 'PER_USER'
  | 'SCOPE'
  | 'MIN_TOTAL'

export type PromoResult =
  | { ok: true; promoId: string; code: string; amountOff: number; totalAfter: number; appliesToBackup: boolean }
  | {
      ok: false
      reason: PromoReason
      scope?: { accountSizes: number[]; challengeTypes: string[]; dailyLossTypes: number[] }
      endsAt?: Date | null
      redeemedCount?: number
      maxRedemptions?: number | null
    }

export type PromoRecord = {
  id: string
  code: string
  kind: string
  value: number
  appliesToBackup: boolean
  maxRedemptions: number | null
  redeemedCount: number
  perUserLimit: number
  accountSizes: number[]
  challengeTypes: string[]
  dailyLossTypes: number[]
  startsAt: Date | null
  endsAt: Date | null
  active: boolean
  archivedAt: Date | null
}

const round2 = (value: number) => Math.round(value * 100) / 100

/** Pure validation: no I/O, so every reject reason is unit-testable. */
export function evaluatePromo(
  promo: PromoRecord | null,
  context: PromoContext,
  total: number,
  priorUserRedemptions = 0,
  now = new Date(),
): PromoResult {
  if (!promo) return { ok: false, reason: 'NOT_FOUND' }
  if (!promo.active || promo.archivedAt) return { ok: false, reason: 'INACTIVE' }
  if (promo.startsAt && now < promo.startsAt) return { ok: false, reason: 'EXPIRED' }
  if (promo.endsAt && now > promo.endsAt) return { ok: false, reason: 'EXPIRED', endsAt: promo.endsAt }
  if (promo.maxRedemptions != null && promo.redeemedCount >= promo.maxRedemptions) {
    return { ok: false, reason: 'EXHAUSTED', redeemedCount: promo.redeemedCount, maxRedemptions: promo.maxRedemptions }
  }

  const inScope =
    (promo.accountSizes.length === 0 || promo.accountSizes.includes(context.accountSize)) &&
    (promo.challengeTypes.length === 0 || promo.challengeTypes.includes(context.challengeType)) &&
    (promo.dailyLossTypes.length === 0 || promo.dailyLossTypes.includes(context.dailyLossType))
  if (!inScope) return {
    ok: false,
    reason: 'SCOPE',
    scope: { accountSizes: promo.accountSizes, challengeTypes: promo.challengeTypes, dailyLossTypes: promo.dailyLossTypes },
  }

  if (context.userId && priorUserRedemptions >= promo.perUserLimit) {
    return { ok: false, reason: 'PER_USER' }
  }

  const backupAmount = context.backupAmount ?? 0
  const discountable = promo.appliesToBackup ? total : Math.max(0, round2(total - backupAmount))
  const amountOff =
    promo.kind === 'PERCENT'
      ? round2((discountable * promo.value) / 100)
      : Math.min(round2(promo.value), round2(discountable))
  const totalAfter = round2(total - amountOff)
  // Never allow a free order: providers reject $0 and we never invent a subsidised one.
  if (totalAfter < 1) return { ok: false, reason: 'MIN_TOTAL' }

  return { ok: true, promoId: promo.id, code: promo.code, amountOff, totalAfter, appliesToBackup: promo.appliesToBackup }
}

/** Database-backed lookup used by checkout and the preview route. Writes nothing. */
export async function validatePromo(code: string, context: PromoContext, total: number): Promise<PromoResult> {
  const normalized = code.trim().toUpperCase()
  if (!normalized) return { ok: false, reason: 'NOT_FOUND' }

  const promo = await prisma.promoCode.findFirst({ where: { code: { equals: normalized, mode: 'insensitive' } } })
  if (!promo) return { ok: false, reason: 'NOT_FOUND' }

  const priorUserRedemptions = context.userId
    ? await prisma.promoRedemption.count({ where: { promoId: promo.id, userId: context.userId } })
    : 0

  return evaluatePromo(
    {
      ...promo,
      value: Number(promo.value),
      appliesToBackup: (promo as { appliesToBackup?: boolean }).appliesToBackup ?? true,
      accountSizes: [...promo.accountSizes],
      challengeTypes: [...promo.challengeTypes],
      dailyLossTypes: [...promo.dailyLossTypes],
    },
    context,
    total,
    priorUserRedemptions,
  )
}

/**
 * Public rejections must be identical. Distinct messages ("not found" vs
 * "expired" vs "already used") tell a bot which codes exist and let it enumerate
 * the whole promo table. The detailed reasons are still returned by
 * `validatePromo` for internal use and admin tooling.
 */
export const PROMO_PUBLIC_ERROR = 'This promo code is invalid or cannot be applied to this purchase.'

export const PROMO_REASON_MESSAGE: Record<PromoReason, string> = {
  NOT_FOUND: 'This code was not found.',
  INACTIVE: 'This code is no longer active.',
  EXPIRED: 'This code has expired.',
  EXHAUSTED: 'This code has reached its limit.',
  PER_USER: 'You have already used this code.',
  SCOPE: 'Not valid for this account size or evaluation type.',
  MIN_TOTAL: 'This discount cannot reduce the total below $1.',
}
