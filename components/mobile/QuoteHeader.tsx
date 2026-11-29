'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown } from 'lucide-react'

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
  LIVE: 'text-[#10b981]',
  STALE: 'text-[#f43f5e]',
  OFFLINE: 'text-[#f43f5e]',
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

  return (
    <div className="flex h-13 shrink-0 items-center gap-2 border-b border-border px-3">
      <SymbolPickerCompact
        selectedSymbol={selectedSymbol || symbol}
        onSelect={(next) => {
          setSelectedSymbol(next)
          router.replace(`/m/chart/${next}`)
        }}
      />
      <div className="relative ml-auto">
        <select
          aria-label={MOBILE_COPY.chart.timeframe}
          value={TF_OPTIONS.some((item) => item.id === selectedTf) ? selectedTf : '15m'}
          onChange={(event) => {
            const spec = TF_OPTIONS.find((item) => item.id === event.target.value)
            if (spec) selectTf({ id: spec.id, label: spec.label, seconds: 0, custom: false })
          }}
          className="h-10 appearance-none rounded-[10px] border border-border bg-card pl-3 pr-7 font-mono text-xs text-foreground outline-none focus:border-primary"
        >
          {TF_OPTIONS.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      </div>
      <span className={`flex items-center gap-1 font-mono text-[11px] ${STATUS_TONE[status]}`} aria-live="polite">
        <span aria-hidden>●</span> {MOBILE_COPY.connection[status.toLowerCase() as 'live' | 'stale' | 'offline']}
      </span>
    </div>
  )
}
