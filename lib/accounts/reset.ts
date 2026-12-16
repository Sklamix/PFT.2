import type { Prisma, PrismaClient } from '@prisma/client'
import type { AccountSize, ChallengeType as PlanChallengeType, DrawdownMode } from '@/lib/challenges'
import { resolveBasePrice } from '@/lib/pricing/base-price'
import { actionReviewRequestData } from '@/lib/admin/action-review'
import { prisma } from '@/lib/prisma'
import { ABUSE_RESET_MESSAGE } from '@/lib/accounts/abuse-status'
import { countUnresolvedFxReconciliations, unresolvedFxGate } from '@/lib/finance/fx-gate'
import { provisionChallengeAccounts } from '@/lib/provisioning/challenge-account'

type Db = PrismaClient | Prisma.TransactionClient

const RESET_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000
const RESET_DISCOUNT_MS = 2 * 24 * 60 * 60 * 1000
const RESET_DISCOUNT_PCT = 20

const ABUSE_PATTERNS = [
  'second news-window violation',
  'fraud',
  'account sharing',
  'prohibited',
  'abuse',
  'chargeback',
]

export class ResetError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'not_found'
      | 'not_breached'
      | 'open_positions'
      | 'frozen'
      | 'limit'
      | 'abuse'
      | 'risk'
      | 'provisioning',
  ) {
    super(message)
    this.name = 'ResetError'
  }
}

export type ResetEligibility = {
  eligible: boolean
  reason?: string
  discountPct: number
  discountValidUntil?: number
  price: number
  planSize: number
  challengeType: PlanChallengeType
  drawdownMode: DrawdownMode
  dailyLossType: number
}

export type ResetDiscountInput = {
  status: string
  breachReason: string | null
  frozenAt: Date | null
  updatedAt: Date
  /** Manual fraud finding on the trader, when the caller has it loaded. */
  abuseFlagged?: boolean
  /** Demo accounts are free and cannot be reset through the paid reset flow. */
  isDemo?: boolean
}

export type ResetDiscount = {
  eligible: boolean
  reason?: string
  discountPct: number
  discountValidUntil: number | null
}

/** Shared, DB-free reset discount rule (48h breach window). */
export function resetDiscount(account: ResetDiscountInput, now: Date = new Date()): ResetDiscount {
  if (account.abuseFlagged) {
    return { eligible: false, reason: ABUSE_RESET_MESSAGE, discountPct: 0, discountValidUntil: null }
  }
  if (account.isDemo) {
    return {
      eligible: false,
      reason: 'Demo accounts cannot be reset. Create a new demo account instead.',
      discountPct: 0,
      discountValidUntil: null,
    }
  }
  const breached = ['BREACHED', 'BREACHED_DAILY', 'BREACHED_MAX'].includes(account.status)
  const tradable = ['ACTIVE', 'FUNDED'].includes(account.status)
  if (!breached && !tradable) {
    return { eligible: false, reason: 'Reset is available only for an active or breached account.', discountPct: 0, discountValidUntil: null }
  }
  if (ABUSE_PATTERNS.some((pattern) => (account.breachReason ?? '').toLowerCase().includes(pattern))) {
    return { eligible: false, reason: 'Reset is not available for this breach type.', discountPct: 0, discountValidUntil: null }
  }
  const breachedAt = account.frozenAt ?? account.updatedAt
  const within = breached && now.getTime() - breachedAt.getTime() <= RESET_DISCOUNT_MS
  return {
    eligible: true,
    discountPct: within ? RESET_DISCOUNT_PCT : 0,
    discountValidUntil: within ? breachedAt.getTime() + RESET_DISCOUNT_MS : null,
  }
}

function planType(type: 'ONE_STEP' | 'TWO_STEP'): PlanChallengeType {
  return type === 'ONE_STEP' ? 'one-step' : 'two-step'
}

export async function getResetEligibility(accountId: string, db: Db = prisma): Promise<ResetEligibility> {
  const account = await db.tradingAccount.findUnique({
    where: { id: accountId },
    select: {
      id: true,
      userId: true,
      status: true,
      isFrozenBackup: true,
      isDemo: true,
      planSize: true,
      challengeType: true,
      drawdownMode: true,
      dailyDrawdownLimitPct: true,
      breachReason: true,
      frozenAt: true,
      updatedAt: true,
      user: { select: { riskFlaggedAt: true, archivedAt: true, abuseFlaggedAt: true } },
    },
  })
  if (!account) throw new ResetError('Account not found.', 'not_found')
  // Manual fraud finding: checked before everything else, because no other
  // condition should ever make a reset look available to an abuser.
  if (account.user.abuseFlaggedAt) {
    throw new ResetError(ABUSE_RESET_MESSAGE, 'abuse')
  }
  if (account.isDemo) {
    throw new ResetError('Demo accounts cannot be reset. Create a new demo account instead.', 'not_breached')
  }
  if (account.user.archivedAt != null) {
    throw new ResetError('Reset is not available for an archived trader.', 'risk')
  }
  if (account.user.riskFlaggedAt) {
    throw new ResetError(
      'New purchases are paused while a risk review on your trading activity is open.',
      'risk',
    )
  }
  if ((await countUnresolvedFxReconciliations(db, accountId)) > 0) {
    throw new ResetError(
      'This account still has an unresolved closed-trade FX conversion. Reset is available after reconciliation.',
      'risk',
    )
  }
  if (account.isFrozenBackup || account.status === 'FROZEN_STANDBY') {
    throw new ResetError('Reset is not available while the backup account is frozen.', 'frozen')
  }
  const breached = ['BREACHED', 'BREACHED_DAILY', 'BREACHED_MAX'].includes(account.status)
  // §18.2 allows a reset of an active primary account too. It only makes sense for a
  // flat account, otherwise the old and the new account would trade side by side.
  const tradable = ['ACTIVE', 'FUNDED'].includes(account.status)
  if (!breached && !tradable) {
    throw new ResetError('Reset is available only for an active or breached account.', 'not_breached')
  }
  if (tradable) {
    const [openPositions, workingOrders, pendingPayouts] = await Promise.all([
      db.position.count({ where: { tradingAccountId: accountId, status: 'OPEN' } }),
      db.pendingTradeOrder.count({ where: { tradingAccountId: accountId, status: 'PENDING' } }),
      db.payout.count({ where: { accountId, status: { in: ['PENDING', 'APPROVED'] } } }),
    ])
    if (openPositions > 0) {
      throw new ResetError(
        'Close all open positions before resetting this account.',
        'open_positions',
      )
    }
    if (workingOrders > 0) {
      throw new ResetError('Cancel all working orders before resetting this account.', 'open_positions')
    }
    if (pendingPayouts > 0) {
      throw new ResetError('A payout is still being processed for this account.', 'risk')
    }
  }

  const reason = (account.breachReason ?? '').toLowerCase()
  if (ABUSE_PATTERNS.some((pattern) => reason.includes(pattern))) {
    throw new ResetError('Reset is not available for this breach type.', 'abuse')
  }

  const resets = await db.tradingAccount.count({
    where: {
      userId: account.userId,
      challengeType: account.challengeType,
      resetSourceAccountId: { not: null },
      createdAt: { gte: new Date(Date.now() - RESET_INTERVAL_MS) },
    },
  })
  if (resets >= 1) {
    throw new ResetError('Only one reset is allowed per product every 30 days.', 'limit')
  }

  const challengeType = planType(account.challengeType === 'ONE_STEP' ? 'ONE_STEP' : 'TWO_STEP')
  const drawdownMode: DrawdownMode = account.drawdownMode === 'static' ? 'static' : 'trailing'
  const planSize = account.planSize as AccountSize
  const dailyLossType =
    account.challengeType === 'TWO_STEP'
      ? Math.round(Number(account.dailyDrawdownLimitPct))
      : 4

  // The 20% window is a breach goodwill gesture; the formula is shared with the read model.
  const discount = resetDiscount({ ...account, abuseFlagged: Boolean(account.user.abuseFlaggedAt) })
  const discountPct = discount.discountPct
  const discountValidUntil = discount.discountValidUntil ?? undefined
  // Price the plan the trader actually bought, not the legacy tier registry.
  const basePrice = await resolveBasePrice({
    accountSize: planSize,
    challengeType: challengeType === 'one-step' ? '1-STEP' : '2-STEP',
    dailyLossType,
    drawdownMode,
    accountId,
  })
  const price = Math.round(basePrice * (1 - discountPct / 100) * 100) / 100

  return {
    eligible: true,
    discountPct,
    discountValidUntil,
    price,
    planSize,
    challengeType,
    drawdownMode,
    dailyLossType: dailyLossType === 3 || dailyLossType === 5 ? dailyLossType : 5,
  }
}

/**
 * Serializes reset eligibility (the 30-day single-reset limit) with provisioning and
 * archival. Every path uses the same lock order: User row, then TradingAccount rows.
 */
async function lockTraderForReset(tx: Prisma.TransactionClient, userId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE
  `
  if (rows.length === 0) throw new ResetError('Trader not found.', 'not_found')
}

/** Admin-granted reset after a breach. Paid resets go through `resetAccountForPayment`. */
export async function resetAccount(accountId: string, actorId: string) {
  const account = await prisma.tradingAccount.findUniqueOrThrow({
    where: { id: accountId },
    select: { userId: true, displayId: true },
  })

  try {
    return await prisma.$transaction(async (tx) => {
      // Same lock order as provisioning/archival (User -> TradingAccount). The reset
      // limit must be evaluated under this lock; otherwise two concurrent resets can
      // both read zero prior resets and each provision a fresh account.
      await lockTraderForReset(tx, account.userId)
      const eligibility = await getResetEligibility(accountId, tx)
      return provisionReset(tx, {
        accountId,
        userId: account.userId,
        displayId: account.displayId,
        orderId: `admin-reset-${accountId}-${Date.now()}`,
        eligibility,
        actorId,
        requestReview: true,
      })
    })
  } catch (error) {
    if (error instanceof ResetError) throw error
    if (error instanceof Error) throw new ResetError(error.message, 'provisioning')
    throw error
  }
}

/**
 * Provisions a fresh Phase 1 account after a paid reset. Called from the payment
 * webhook, so eligibility is re-checked inside the same transaction: two paid
 * invoices cannot both consume the single reset slot of a product.
 */
export async function resetAccountForPayment(
  tx: Prisma.TransactionClient,
  input: {
    accountId: string
    userId: string
    orderId: string
    providerOrderId: string
  },
) {
  // Serialize with every other reset/provisioning for this trader BEFORE the reset
  // limit is evaluated. Without the lock, two concurrently delivered paid invoices
  // both read "no reset in the last 30 days" and each provision a fresh account.
  await lockTraderForReset(tx, input.userId)

  const account = await tx.tradingAccount.findUnique({
    where: { id: input.accountId },
    select: { userId: true, displayId: true },
  })
  if (!account || account.userId !== input.userId) {
    throw new ResetError('Account not found for this order.', 'not_found')
  }

  const eligibility = await getResetEligibility(input.accountId, tx)
  return provisionReset(tx, {
    accountId: input.accountId,
    userId: account.userId,
    displayId: account.displayId,
    orderId: input.orderId,
    eligibility,
    actorId: null,
    requestReview: false,
  })
}

async function provisionReset(
  tx: Prisma.TransactionClient,
  input: {
    accountId: string
    userId: string
    displayId: string
    orderId: string
    eligibility: ResetEligibility
    actorId: string | null
    requestReview: boolean
  },
) {
  const fxGate = unresolvedFxGate(
    'PHASE_RESET',
    await countUnresolvedFxReconciliations(tx, input.accountId),
  )
  if (!fxGate.ok) {
    throw new ResetError(
      'This account still has an unresolved closed-trade FX conversion. Reset is available after reconciliation.',
      'risk',
    )
  }
  const result = await provisionChallengeAccounts(tx, {
    userId: input.userId,
    orderId: input.orderId,
    providerOrderId: input.orderId,
    plan: {
      planSize: input.eligibility.planSize,
      challengeType: input.eligibility.challengeType,
      drawdownMode: input.eligibility.drawdownMode,
      dailyLossType: input.eligibility.dailyLossType,
      hasFrozenBackup: false,
    },
  })
  await tx.tradingAccount.update({
    where: { id: result.primary.id },
    data: { resetSourceAccountId: input.accountId },
  })

  // An active source account must stop trading the moment its replacement exists,
  // otherwise a single reset would leave two live accounts side by side.
  const source = await tx.tradingAccount.findUnique({
    where: { id: input.accountId },
    select: { status: true },
  })
  if (source && ['ACTIVE', 'FUNDED'].includes(source.status)) {
    await tx.tradingAccount.update({
      where: { id: input.accountId },
      data: {
        status: 'ARCHIVED',
        archivedAt: new Date(),
        archivedReason: `Replaced by reset account ${result.primary.displayId}`,
        archivedById: input.actorId,
        frozenAt: new Date(),
      },
    })
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        accountId: result.primary.id,
        action: 'ACCOUNT_ARCHIVED',
        reason: `Reset replaced active account ${input.displayId}`,
        metadata: { archivedAccountId: input.accountId, archivedDisplayId: input.displayId },
      },
    })
  }
  await tx.auditLog.create({
    data: {
      actorId: input.actorId,
      accountId: result.primary.id,
      action: 'ACCOUNT_RESET',
      reason: `Reset from account ${input.accountId}`,
      metadata: {
        sourceAccountId: input.accountId,
        sourceDisplayId: input.displayId,
        discountPct: input.eligibility.discountPct,
        price: input.eligibility.price,
        paid: input.actorId === null,
      },
    },
  })
  const dbChallengeType = input.eligibility.challengeType === 'one-step' ? 'ONE_STEP' : 'TWO_STEP'
  const otherProductResetCount = await tx.tradingAccount.count({
    where: {
      userId: input.userId,
      resetSourceAccountId: { not: null },
      challengeType: { not: dbChallengeType },
      createdAt: { gte: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) },
    },
  })
  const shouldReview = input.requestReview || otherProductResetCount > 0
  if (shouldReview) {
    await tx.auditLog.create({
      data: actionReviewRequestData({
        accountId: result.primary.id,
        actorId: input.actorId,
        kind: 'RESET',
        reason: `Reset from account ${input.accountId}`,
        summary: input.requestReview
          ? `Admin reset from ${input.displayId}`
          : `Paid reset from ${input.displayId} after a reset of another product`,
        details: {
          sourceAccountId: input.accountId,
          discountPct: input.eligibility.discountPct,
          price: input.eligibility.price,
          otherProductReset: otherProductResetCount > 0,
        },
      }),
    })
  }
  return result.primary
}

/** Shape stored in `Order.rawPayload` so the webhook can provision a paid reset. */
export type ResetOrderPayload = {
  product: 'RESET'
  resetAccountId: string
  planSize: number
  evaluationType: string
  drawdownMode: DrawdownMode
  dailyLossType: number
  discountPct: number
  basePrice: number
  totalAmount: number
}

export function isResetOrderPayload(payload: Prisma.JsonValue | null): payload is Prisma.JsonObject {
  return Boolean(
    payload &&
      typeof payload === 'object' &&
      !Array.isArray(payload) &&
      (payload as { product?: unknown }).product === 'RESET' &&
      typeof (payload as { resetAccountId?: unknown }).resetAccountId === 'string',
  )
}

