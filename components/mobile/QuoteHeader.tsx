'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { SymbolPickerCompact } from '@/components/terminal/SymbolPicker'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import type { ConnectionState } from '@/lib/mobile/useConnection'
import { loadStoredTimeframes, useTimeframeStore } from '@/lib/stores/useTimeframeStore'
import { useTradingStore } from '@/lib/stores/useTradingStore'

const TF_OPTIONS = [
  { id: '1m', label: 'M1' },
  { id: '5m', label: 'M5' },
  { id: '15m', label: 'M15' },
  { id: '1h', label: 'H1' },
  { id: '4h', label: 'H4' },
  { id: '1d', label: 'D1' },
] as const

const STATUS_TONE: Record<ConnectionState, string> = {
  LIVE: 'text-[#2fd8a4]',
  STALE: 'text-[#fb7185]',
  OFFLINE: 'text-[#fb7185]',
}

export function QuoteHeader({ symbol, status }: { symbol: string; status: ConnectionState }) {
  const router = useRouter()
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol)
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol)
  const selectedTf = useTimeframeStore((state) => state.selected)
  const selectTf = useTimeframeStore((state) => state.select)

  useEffect(() => {
    loadStoredTimeframes()
  }, [])

  const activeTf = TF_OPTIONS.some((item) => item.id === selectedTf) ? selectedTf : '15m'

  return (
    <div className="shrink-0 border-b border-border bg-[#0b1122]/80 px-3 pb-2.5 pt-3 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <SymbolPickerCompact
          selectedSymbol={selectedSymbol || symbol}
          onSelect={(next) => {
            setSelectedSymbol(next)
            router.replace(`/m/chart/${next}`)
          }}
        />
        <span className={`m-num flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider ${STATUS_TONE[status]}`} aria-live="polite">
          <span className={status === 'LIVE' ? 'm-live-dot' : 'm-stale-dot'} aria-hidden />
          {MOBILE_COPY.connection[status.toLowerCase() as 'live' | 'stale' | 'offline']}
        </span>
      </div>

      <div className="m-segment mt-2.5 flex w-full" role="group" aria-label={MOBILE_COPY.chart.timeframe}>
        {TF_OPTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={activeTf === item.id}
            onClick={() => selectTf({ id: item.id, label: item.label, seconds: 0, custom: false })}
            className="flex-1"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}
