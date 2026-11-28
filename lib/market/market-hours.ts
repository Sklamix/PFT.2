import { getSymbol } from '@/lib/constants/symbols'
import { isIndexMarketOpen } from '@/lib/market/index-sessions'

export type MarketStatus = 'OPEN' | 'CLOSED_WEEKEND' | 'CLOSED_HOLIDAY'

/**
 * Static holiday calendar. Source: FXCM holiday schedule 2026/2027
 * (https://docs.fxcorporate.com). Add one entry per closed date; the list is
 * intentionally flat so it can be extended without touching the logic below.
 */
export const HOLIDAYS_2026_2027: ReadonlyArray<{ date: string; label: string }> = [
  { date: '2026-01-01', label: 'New Year’s Day' },
  { date: '2026-12-25', label: 'Christmas Day' },
  { date: '2027-01-01', label: 'New Year’s Day' },
  { date: '2027-12-25', label: 'Christmas Day' },
]

/**
 * FXCM forex/metals weekly window: Sunday 22:00 UTC to Friday 21:00 UTC.
 * Source: FXCM CFD Trading Hours, https://docs.fxcorporate.com/user-guide/FXCMCFDTradingHours.pdf
 * (the same table used for index sessions in lib/market/index-sessions.ts).
 */
export function marketStatus(symbolId: string, at: Date = new Date()): MarketStatus {
  const category = getSymbol(symbolId).category
  if (category === 'crypto') return 'OPEN'

  const date = at.toISOString().slice(0, 10)
  if (HOLIDAYS_2026_2027.some((holiday) => holiday.date === date)) return 'CLOSED_HOLIDAY'

  if (category === 'index') return isIndexMarketOpen(symbolId, at) ? 'OPEN' : 'CLOSED_WEEKEND'

  const day = at.getUTCDay()
  const minute = at.getUTCHours() * 60 + at.getUTCMinutes()
  if (day === 6) return 'CLOSED_WEEKEND'
  if (day === 5) return minute < 21 * 60 ? 'OPEN' : 'CLOSED_WEEKEND'
  if (day === 0) return minute >= 22 * 60 ? 'OPEN' : 'CLOSED_WEEKEND'
  return 'OPEN'
}

export function isMarketOpen(symbolId: string, at: Date = new Date()): boolean {
  return marketStatus(symbolId, at) === 'OPEN'
}
