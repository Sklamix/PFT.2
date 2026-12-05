import { prisma } from '@/lib/prisma'

/**
 * Manual fraud/abuse status.
 *
 * Deliberately separate from the automated risk flag (`User.riskFlaggedAt`):
 * a risk review expires on its own after 30 clean days, while an abuse finding
 * is a decision an admin made and must stay until an admin reverses it.
 *
 * Nothing in the trading engine sets this. It is only ever written by
 * `setUserAbuseFlag`, which requires an actor and a reason.
 */

export const ABUSE_RESET_MESSAGE =
  'Reset is not available for an account closed for abuse.'

export const ABUSE_PURCHASE_MESSAGE =
  'New purchases are not available on this account. Contact support if you believe this is a mistake.'

export const ABUSE_PAYOUT_MESSAGE =
  'Payouts are not available on this account while an abuse review is open.'

export function isAbuseFlagged(user: { abuseFlaggedAt: Date | null }) {
  return Boolean(user.abuseFlaggedAt)
}

export async function setUserAbuseFlag(input: {
  userId: string
  actorId: string
  action: 'flag' | 'clear'
  reason: string
}): Promise<{ flagged: boolean } | null> {
  const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { id: true } })
  if (!user) return null

  if (input.action === 'flag') {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: input.userId },
        data: {
          abuseFlaggedAt: new Date(),
          abuseReason: input.reason.slice(0, 500),
          abuseFlaggedById: input.actorId,
        },
      }),
      prisma.auditLog.create({
        data: {
          actorId: input.actorId,
          action: 'USER_ABUSE_FLAGGED',
          reason: input.reason.slice(0, 500),
          metadata: { userId: input.userId, automated: false },
        },
      }),
    ])
    return { flagged: true }
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: input.userId },
      data: { abuseFlaggedAt: null, abuseReason: null, abuseFlaggedById: null },
    }),
    prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: 'USER_ABUSE_FLAG_CLEARED',
        reason: input.reason.slice(0, 500),
        metadata: { userId: input.userId, automated: false },
      },
    }),
  ])
  return { flagged: false }
}
