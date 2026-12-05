import type { MarketStatus } from '@/lib/market/market-hours'

/**
 * Freshness rules for the hourly trading-cron scans.
 *
 * Kept out of `readiness.ts` because that module imports Prisma, and this rule is
 * pure: it is the one part of the cron check that can be tested for real.
 */

/** Two hours covers one missed hourly slot plus a slow run. */
export const CRON_STALE_MS = 2 * 60 * 60_000

/**
 * How a stale `INACTIVITY_SCAN_RUN` row should be reported.
 *
 * The trading cron returns early with `market_closed` when the feed has no fresh
 * quotes, so the hourly bookkeeping scans stop every weekend. That is by design:
 * an account cannot go inactive on a Saturday in a way that needs a Saturday
 * scan. Treating it as a blocker made the desk red from Friday close to Sunday
 * open, which trains the owner to ignore blockers.
 *
 * A stale scan while the market is OPEN is still a blocker, and it is the only
 * signal left in that case: a stalled feed makes the cron return the same
 * `market_closed` body, so the heartbeat stays green while nothing runs.
 */
export function scanSeverity(ageMs: number, status: MarketStatus): 'ok' | 'blocker' {
  if (ageMs <= CRON_STALE_MS) return 'ok'
  return status === 'OPEN' ? 'blocker' : 'ok'
}

/** Sentence fragment explaining why a stale scan is not a fault. */
export function pausedScanDetail(status: MarketStatus): string {
  return status === 'CLOSED_HOLIDAY'
    ? 'hourly scans pause on a market holiday'
    : 'hourly scans pause while the market is closed'
}
