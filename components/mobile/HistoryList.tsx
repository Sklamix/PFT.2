'use client'

import { useMemo } from 'react'

import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatLots, formatMoney, formatPrice } from '@/lib/mobile/format'
import type { CloseReason, TradeHistory } from '@/lib/types/terminal'

export type HistoryFilter = 'all' | 'winners' | 'losers'
export type HistoryPeriod = '7d' | '30d' | 'all'

/** A stable "now" for period filters: a few minutes of drift is irrelevant for 7d/30d. */
const SESSION_START_MS = Date.now()

const REASON_LABEL: Record<CloseReason, string> = {
  TAKE_PROFIT: MOBILE_COPY.history.tp,
  STOP_LOSS: MOBILE_COPY.history.sl,
  MANUAL: MOBILE_COPY.history.manual,
  LIQUIDATION_BREACH: MOBILE_COPY.history.sl,
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function HistoryList({ history, filter, period }: { history: TradeHistory[]; filter: HistoryFilter; period: HistoryPeriod }) {
  const groups = useMemo(() => {
    const now = SESSION_START_MS
    const windowMs = period === '7d' ? 7 * 86_400_000 : period === '30d' ? 30 * 86_400_000 : Number.POSITIVE_INFINITY
    const rows = history.filter((trade) => {
      if (now - trade.closedAt.getTime() > windowMs) return false
      if (filter === 'winners') return trade.pnl > 0
      if (filter === 'losers') return trade.pnl < 0
      return true
    })
    const byDay = new Map<string, TradeHistory[]>()
    for (const trade of rows) {
      const key = dayKey(trade.closedAt)
      const bucket = byDay.get(key)
      if (bucket) bucket.push(trade)
      else byDay.set(key, [trade])
    }
    return [...byDay.entries()].sort(([a], [b]) => b.localeCompare(a))
  }, [history, filter, period])

  if (groups.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{MOBILE_COPY.history.empty}</p>
  }

  return (
    <div>
      {groups.map(([day, trades]) => {
        const dayPnl = trades.reduce((total, trade) => total + trade.pnl, 0)
        return (
          <section key={day}>
            <h2 className="sticky top-0 z-[5] flex items-center justify-between bg-background px-4 py-2 text-xs text-muted-foreground">
              <span>{day}</span>
              <span className={`font-mono tabular-nums ${dayPnl >= 0 ? 'text-[#10b981]' : 'text-[#f43f5e]'}`}>
                {formatMoney(dayPnl)}
              </span>
            </h2>
            {trades.map((trade) => (
              <div key={trade.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{trade.symbol}</span>
                    <span className="text-[11px] text-muted-foreground">{trade.side} {formatLots(trade.sizeLots)}</span>
                  </div>
                  <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {formatPrice(trade.symbol, trade.entryPrice)} → {formatPrice(trade.symbol, trade.exitPrice)} ·{' '}
                    {REASON_LABEL[trade.closeReason]} · {trade.closedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <span className={`font-mono text-sm font-semibold tabular-nums ${trade.pnl >= 0 ? 'text-[#10b981]' : 'text-[#f43f5e]'}`}>
                  {formatMoney(trade.pnl)}
                </span>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
