import type { Prisma } from '@prisma/client'

export const MAX_ACTIVE_ACCOUNTS = 3
export const MAX_AGGREGATE_ALLOCATION = 200_000
/** Free demo accounts have their own cap and never consume real allocation limits. */
export const MAX_ACTIVE_DEMO_ACCOUNTS = 3

export const ACTIVE_STATUSES = ['ACTIVE', 'FUNDED', 'PASSED', 'PASSED_PHASE_1', 'PASSED_PHASE_2'] as const

export class AccountLimitError extends Error {
  constructor(
    message: string,
    readonly count: number,
    readonly allocation: number,
  ) {
    super(message)
    this.name = 'AccountLimitError'
  }
}

export type AccountLimitUsage = {
  ok: boolean
  count: number
  allocation: number
  relatedUserIds: string[]
  message?: string
}

/**
 * Counts active/funded/passed accounts for the trader and users sharing the same
 * phone or the same IP + device fingerprint. Frozen backups are excluded until activated.
 */
export async function getAccountUsage(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<Omit<AccountLimitUsage, 'ok' | 'message'>> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { phone: true, lastLoginIp: true, lastDeviceHash: true },
  })
  const phone = user?.phone?.trim() || null
  const lastLoginIp = user?.lastLoginIp?.trim() || null
  const lastDeviceHash = user?.lastDeviceHash?.trim() || null

  const relatedClauses: Prisma.UserWhereInput[] = []
  if (phone) relatedClauses.push({ phone })
  if (lastLoginIp && lastDeviceHash) relatedClauses.push({ lastLoginIp, lastDeviceHash })

  const related = relatedClauses.length
    ? await tx.user.findMany({
        where: { id: { not: userId }, OR: relatedClauses },
        select: { id: true },
      })
    : []
  const relatedUserIds = [userId, ...related.map((item) => item.id)]

  const accounts = await tx.tradingAccount.findMany({
    where: {
      userId: { in: relatedUserIds },
      status: { in: [...ACTIVE_STATUSES] },
      // Demo accounts are free simulated challenges: they never consume the paid
      // account count or allocation limits.
      isDemo: false,
    },
    select: { planSize: true },
  })

  return {
    count: accounts.length,
    allocation: accounts.reduce((sum, account) => sum + account.planSize, 0),
    relatedUserIds,
  }
}

/** Number of active/funded/passed demo accounts owned by the trader. */
export async function getActiveDemoAccountCount(
  tx: Pick<Prisma.TransactionClient, 'tradingAccount'>,
  userId: string,
): Promise<number> {
  return tx.tradingAccount.count({
    where: { userId, isDemo: true, status: { in: [...ACTIVE_STATUSES] } },
  })
}

export async function checkAccountLimits(
  tx: Prisma.TransactionClient,
  userId: string,
  addPlanSize: number,
): Promise<AccountLimitUsage> {
  const usage = await getAccountUsage(tx, userId)
  const count = usage.count + 1
  const allocation = usage.allocation + addPlanSize
  if (count > MAX_ACTIVE_ACCOUNTS) {
    return {
      ok: false,
      count,
      allocation,
      relatedUserIds: usage.relatedUserIds,
      message: `Account limit exceeded: maximum ${MAX_ACTIVE_ACCOUNTS} active accounts per trader.`,
    }
  }
  if (allocation > MAX_AGGREGATE_ALLOCATION) {
    return {
      ok: false,
      count,
      allocation,
      relatedUserIds: usage.relatedUserIds,
      message: `Allocation limit exceeded: maximum $${MAX_AGGREGATE_ALLOCATION.toLocaleString('en-US')} aggregate allocation.`,
    }
  }
  return { ok: true, count, allocation, relatedUserIds: usage.relatedUserIds }
}

/**
 * D6: serializes allocation checks for every identity signal that groups traders
 * (user, phone, IP+device). Callers already hold the User row lock; this closes the
 * cross-user race where two related accounts provision concurrently and both pass the
 * limit check. Advisory locks are transaction-scoped and taken in a fixed order.
 */
export async function lockAllocationCluster(tx: Prisma.TransactionClient, userId: string) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { phone: true, lastLoginIp: true, lastDeviceHash: true },
  })
  const keys = [`limit:user:${userId}`]
  const phone = user?.phone?.trim()
  const ip = user?.lastLoginIp?.trim()
  const device = user?.lastDeviceHash?.trim()
  if (phone) keys.push(`limit:phone:${phone}`)
  if (ip && device) keys.push(`limit:device:${ip}:${device}`)
  for (const key of keys) {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`
  }
}

export function accountLimitError(usage: AccountLimitUsage) {
  return new AccountLimitError(
    usage.message ?? 'Account limit exceeded.',
    usage.count,
    usage.allocation,
  )
}
