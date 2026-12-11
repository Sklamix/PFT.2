import { prisma } from '@/lib/prisma'
import type { BookPayload, Quotes } from './types'
import { closePositionsBySymbols } from './engine'
import { isWeekendCloseDue, shouldAutoCloseSymbol } from './session-cutoff'

export type CutoffResult = {
  accountId: string
  book: BookPayload
}

/**
 * Closes positions at the Friday weekend cutoff.
 *
 * This is a neutral operational step. Weekday overnight holding is allowed and is
 * never closed here; the weekend close does not void profit, warn the trader or
 * touch the account status. Only a missing defensible price is recorded for review.
 */
export async function enforceWeekendCutoff(quotes: Quotes, now = new Date()): Promise<CutoffResult[]> {
  if (!isWeekendCloseDue(now)) return []

  const accounts = await prisma.tradingAccount.findMany({
    where: {
      status: { in: ['ACTIVE', 'FUNDED'] },
      positions: { some: { status: 'OPEN' } },
    },
    select: {
      id: true,
      positions: { where: { status: 'OPEN' }, select: { symbol: true } },
    },
  })

  const results: CutoffResult[] = []
  for (const account of accounts) {
    const due = new Set(
      account.positions
        .filter((position) => shouldAutoCloseSymbol(position.symbol, now))
        .map((position) => position.symbol),
    )
    if (due.size === 0) continue
    const provenance = Object.fromEntries(
      [...due]
        .filter((symbol) => quotes[symbol] != null)
        .map((symbol) => [symbol, { source: 'SESSION_CUTOFF', timestamp: now, stale: false }]),
    )
    const result = await closePositionsBySymbols(
      account.id,
      due,
      quotes,
      `weekend-cutoff:${account.id}:${now.toISOString().slice(0, 10)}`,
      provenance,
      { now, enforceMarketHours: false },
    )
    if (!result.ok || !result.book) continue
    if (result.failed.length > 0) {
      await prisma.auditLog.create({
        data: {
          accountId: account.id,
          action: 'SESSION_CUTOFF_PRICE_UNAVAILABLE',
          reason: 'Weekend close could not close every due position at a defensible price',
          metadata: { failed: result.failed, due: [...due] },
        },
      })
    }
    results.push({ accountId: account.id, book: result.book })
  }
  return results
}

/**
 * Cancels pending orders once, at the weekend close, so nothing sits armed over a
 * closed market. During the week pending orders stay untouched.
 */
export async function cancelPendingOrdersAtWeekendClose(now = new Date()) {
  if (!isWeekendCloseDue(now)) return 0
  const result = await prisma.pendingTradeOrder.updateMany({
    where: {
      status: 'PENDING',
      tradingAccount: { status: { in: ['ACTIVE', 'FUNDED'] } },
    },
    data: {
      status: 'CANCELLED',
      cancelledAt: new Date(),
      reason: 'Cancelled at the weekend market close',
    },
  })
  return result.count
}
