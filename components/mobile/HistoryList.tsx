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

  const summary = useMemo(() => {
    const rows = groups.flatMap(([, trades]) => trades)
    const net = rows.reduce((total, trade) => total + trade.pnl, 0)
    const wins = rows.filter((trade) => trade.pnl > 0).length
    return { net, winRate: rows.length ? (wins / rows.length) * 100 : 0, count: rows.length }
  }, [groups])

  return (
    <div>
      <section className="m-panel mx-4 mt-3 p-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="m-eyebrow">Realised P&amp;L</p>
            <p className={`m-num mt-1.5 text-[26px] font-semibold leading-none ${summary.net >= 0 ? 'text-[#2fd8a4]' : 'text-[#fb7185]'}`}>
              {summary.net >= 0 ? '+' : ''}{formatMoney(summary.net)}
            </p>
          </div>
          <div className="text-right">
            <p className="m-eyebrow">Win rate</p>
            <p className="m-num mt-1.5 text-lg font-semibold text-[#e7edff]">{summary.winRate.toFixed(0)}%</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <span className="m-badge">{summary.count} trades</span>
          <span className="m-badge">{period === '7d' ? MOBILE_COPY.history.days7 : period === '30d' ? MOBILE_COPY.history.days30 : MOBILE_COPY.history.allTime}</span>
        </div>
      </section>

      {groups.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{MOBILE_COPY.history.empty}</p>
      ) : (
        groups.map(([day, trades]) => {
          const dayPnl = trades.reduce((total, trade) => total + trade.pnl, 0)
          return (
            <section key={day}>
              <h2 className="m-section-title sticky top-0 z-[5] bg-background/95 backdrop-blur-sm">
                <span>{day}</span>
                <span className={`m-num ml-2 text-[11px] ${dayPnl >= 0 ? 'text-[#2fd8a4]' : 'text-[#fb7185]'}`}>
                  {dayPnl >= 0 ? '+' : ''}{formatMoney(dayPnl)}
                </span>
              </h2>
              {trades.map((trade) => (
                <div key={trade.id} className="flex items-center gap-3 border-b border-[#223052]/55 px-4 py-3">
                  <div className="m-symbol-tile !h-9 !w-9 !flex-none !text-[9px]" aria-hidden>
                    {trade.symbol.replace(/[^A-Z]/g, '').slice(0, 3)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="m-num text-[13px] font-semibold text-[#f4f7ff]">{trade.symbol}</span>
                      <span className="m-num text-[10px] text-[#8fa3c4]">{trade.side} {formatLots(trade.sizeLots)}</span>
                    </div>
                    <p className="m-num mt-1 truncate text-[10px] text-[#8fa3c4]">
                      {formatPrice(trade.symbol, trade.entryPrice)} → {formatPrice(trade.symbol, trade.exitPrice)} ·{' '}
                      {REASON_LABEL[trade.closeReason]} · {trade.closedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span className={`m-num shrink-0 text-[14px] font-semibold ${trade.pnl >= 0 ? 'text-[#2fd8a4]' : 'text-[#fb7185]'}`}>
                    {trade.pnl >= 0 ? '+' : ''}{formatMoney(trade.pnl)}
                  </span>
                </div>
              ))}
            </section>
          )
        })
      )}
    </div>
  )
}
