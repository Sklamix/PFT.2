'use client'

import { useEffect } from 'react'

import { MobileSymbolPicker } from '@/components/mobile/MobileSymbolPicker'
import { OrderModeBar } from '@/components/mobile/OrderModeBar'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import type { ConnectionState } from '@/lib/mobile/useConnection'
import { loadStoredTimeframes, useTimeframeStore } from '@/lib/stores/useTimeframeStore'

const STATUS_TONE: Record<ConnectionState, string> = {
  LIVE: 'text-[#2fd8a4]',
  STALE: 'text-[#fb7185]',
  OFFLINE: 'text-[#fb7185]',
}

/** One row for symbol/feed, one compact row for order mode + timeframe. */
export function QuoteHeader({ symbol, status }: { symbol: string; status: ConnectionState }) {
  const selectedTf = useTimeframeStore((state) => state.selected)

  useEffect(() => {
    loadStoredTimeframes()
  }, [])

  return (
    <div className="shrink-0 border-b border-[#223052]/70 bg-[#0b1122]/80 px-3 pb-2 pt-2.5 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <MobileSymbolPicker symbol={symbol} />
        <span className={`m-num flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider ${STATUS_TONE[status]}`} aria-live="polite">
          <span className={status === 'LIVE' ? 'm-live-dot' : 'm-stale-dot'} aria-hidden />
          {MOBILE_COPY.connection[status.toLowerCase() as 'live' | 'stale' | 'offline']}
        </span>
      </div>
      <div className="mt-2">
        <OrderModeBar timeframe={selectedTf} symbol={symbol} />
      </div>
    </div>
  )
}
