'use client'

import { useState } from 'react'

import { Sheet, SheetContent, SheetOverlay } from '@/components/ui/sheet'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatTimeframeLabel, TIMEFRAMES } from '@/lib/terminal/candles'
import { useTimeframeStore } from '@/lib/stores/useTimeframeStore'

export function timeframeLabel(id: string, seconds: number) {
  const presets: Record<string, string> = {
    '1m': 'M1', '5m': 'M5', '15m': 'M15', '1h': 'H1', '4h': 'H4', '1d': 'D1',
  }
  return presets[id] ?? formatTimeframeLabel(seconds).toUpperCase()
}

export function TimeframeSheet({ selected, onSelect }: { selected: string; onSelect?: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const selectTf = useTimeframeStore((state) => state.select)

  return (
    <>
      <button
        type="button"
        aria-label={MOBILE_COPY.chart.chooseTimeframe}
        onClick={() => setOpen(true)}
        className="m-num flex h-8 shrink-0 items-center gap-1 rounded-md border border-[#223052] bg-[#02040a]/45 px-2 text-[10px] font-semibold text-[#9dc0ff]"
      >
        {timeframeLabel(selected, TIMEFRAMES.find((item) => item.id === selected)?.seconds ?? 900)}
        <span aria-hidden>▾</span>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetOverlay className="bg-[#02040a]/75 backdrop-blur-sm" />
        <SheetContent side="bottom" className="rounded-t-[22px] border-t border-[#223052] bg-[#0b1122] text-foreground">
          <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#223052]" />
          <h2 className="m-eyebrow px-4 pb-3 pt-4">{MOBILE_COPY.chart.chooseTimeframe}</h2>
          <div className="grid grid-cols-4 gap-2 px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
            {TIMEFRAMES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected === item.id}
                onClick={() => {
                  selectTf({ id: item.id, label: timeframeLabel(item.id, item.seconds), seconds: item.seconds, custom: false })
                  onSelect?.(item.id)
                  setOpen(false)
                }}
                className={`m-num flex h-12 items-center justify-center rounded-[10px] border text-xs font-semibold ${
                  selected === item.id
                    ? 'border-[#4388ff] bg-[#4388ff]/20 text-[#dbe8ff]'
                    : 'border-[#223052] bg-[#02040a]/45 text-[#8fa3c4]'
                }`}
              >
                {timeframeLabel(item.id, item.seconds)}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
