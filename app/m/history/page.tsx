'use client'

import { useState } from 'react'

import { HistoryList, type HistoryFilter, type HistoryPeriod } from '@/components/mobile/HistoryList'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useMobileBook } from '@/lib/mobile/useMobileBook'

const FILTERS: Array<{ id: HistoryFilter; label: string }> = [
  { id: 'all', label: MOBILE_COPY.history.all },
  { id: 'winners', label: MOBILE_COPY.history.winners },
  { id: 'losers', label: MOBILE_COPY.history.losers },
]

const PERIODS: Array<{ id: HistoryPeriod; label: string }> = [
  { id: '7d', label: MOBILE_COPY.history.days7 },
  { id: '30d', label: MOBILE_COPY.history.days30 },
  { id: 'all', label: MOBILE_COPY.history.allTime },
]

export default function MobileHistoryPage() {
  const { history } = useMobileBook()
  const [filter, setFilter] = useState<HistoryFilter>('all')
  const [period, setPeriod] = useState<HistoryPeriod>('30d')

  return (
    <div className="min-h-dvh text-foreground">
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 px-4 pb-2.5 pt-3 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div>
            <p className="m-eyebrow">{MOBILE_COPY.tabs.history}</p>
            <h1 className="mt-0.5 text-[17px] font-semibold tracking-tight text-[#f4f7ff]">Trade log</h1>
          </div>
          <span className="m-badge">{history.length} total</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="m-segment flex flex-1" role="group" aria-label="Result filter">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
                className="flex-1"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="m-segment" role="group" aria-label="Period filter">
            {PERIODS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={period === item.id}
                onClick={() => setPeriod(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <HistoryList history={history} filter={filter} period={period} />
    </div>
  )
}
