import { prisma } from '@/lib/prisma'

/**
 * Removes the debris of abandoned guest checkouts.
 *
 * Every unpaid attempt otherwise leaves a User, a CheckoutIntent and an Order
 * behind — free for a bot to create, expensive for us to store and email. Only
 * placeholders are removed: a user must have no password, no orders, no
 * trading accounts and no payouts. Nothing with financial history is touched.
 */

const DAY_MS = 86_400_000
const PENDING_INVITE_HASH = 'pending-invite'

export async function cleanAbandonedCheckouts(now: Date = new Date(), days = 7) {
  const cutoff = new Date(now.getTime() - Math.max(1, days) * DAY_MS)

  const staleOrders = await prisma.order.findMany({
    where: {
      status: 'PENDING',
      createdAt: { lt: cutoff },
      user: { passwordHash: PENDING_INVITE_HASH },
    },
    select: { id: true, userId: true, checkoutIntentKey: true },
  })

  const keys = staleOrders
    .map((order) => order.checkoutIntentKey)
    .filter((key): key is string => Boolean(key))
  const intents = keys.length
    ? await prisma.checkoutIntent.deleteMany({ where: { key: { in: keys } } })
    : { count: 0 }

  const orders = staleOrders.length
    ? await prisma.order.deleteMany({ where: { id: { in: staleOrders.map((order) => order.id) } } })
    : { count: 0 }

  // Placeholders with no orders at all (checkout died before the order row) are
  // also swept; a returning buyer simply becomes a new guest, no longer blocked.
  const idle = await prisma.user.findMany({
    where: {
      passwordHash: PENDING_INVITE_HASH,
      createdAt: { lt: cutoff },
      orders: { none: {} },
    },
    select: { id: true },
  })

  const candidateIds = new Set([...staleOrders.map((order) => order.userId), ...idle.map((user) => user.id)])
  const deletable: string[] = []
  for (const id of candidateIds) {
    const [remainingOrders, accounts, payouts] = await Promise.all([
      prisma.order.count({ where: { userId: id } }),
      prisma.tradingAccount.count({ where: { userId: id } }),
      prisma.payout.count({ where: { userId: id } }),
    ])
    if (remainingOrders === 0 && accounts === 0 && payouts === 0) deletable.push(id)
  }

  if (deletable.length === 0) return { orders: orders.count, intents: intents.count, users: 0 }

  await prisma.checkoutIntent.deleteMany({ where: { userId: { in: deletable } } })
  const users = await prisma.user.deleteMany({ where: { id: { in: deletable } } })

  return { orders: orders.count, intents: intents.count, users: users.count }
}
