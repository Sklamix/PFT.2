'use client'

import { TimeframeSheet } from '@/components/mobile/TimeframeSheet'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useOrderMode, type OrderMode } from '@/lib/mobile/useOrderMode'

const MODES: Array<{ id: Exclude<OrderMode, 'none'>; label: string }> = [
  { id: 'market', label: MOBILE_COPY.chart.market },
  { id: 'limit', label: MOBILE_COPY.chart.limit },
]

export function OrderModeBar({ timeframe }: { timeframe: string }) {
  const mode = useOrderMode((state) => state.mode)
  const setMode = useOrderMode((state) => state.setMode)

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="m-segment" role="group" aria-label={MOBILE_COPY.chart.market}>
        {MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={mode === item.id}
            onClick={() => setMode(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <TimeframeSheet selected={timeframe} />
    </div>
  )
}
