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
    <div className="min-h-dvh bg-background text-foreground">
      <div className="sticky top-0 z-10 flex gap-2 border-b border-border bg-background px-4 py-2">
        <div className="flex flex-1 gap-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`min-h-11 flex-1 rounded-[10px] text-xs ${filter === item.id ? 'bg-primary text-background' : 'border border-border text-muted-foreground'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={period === item.id}
              onClick={() => setPeriod(item.id)}
              className={`min-h-11 min-w-11 rounded-[10px] px-2 font-mono text-xs ${period === item.id ? 'bg-card text-primary' : 'text-muted-foreground'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <HistoryList history={history} filter={filter} period={period} />
    </div>
  )
}
