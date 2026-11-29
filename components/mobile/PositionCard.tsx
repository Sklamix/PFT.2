'use client'

import { useRef, useState } from 'react'

import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatLots, formatMoney, formatPrice } from '@/lib/mobile/format'
import { hapticSelection } from '@/lib/mobile/haptics'
import type { Position } from '@/lib/types/terminal'

const REVEAL_PX = 72

export function PositionCard({ position, onClose }: { position: Position; onClose: () => void }) {
  const [offset, setOffset] = useState(0)
  const start = useRef<{ x: number; y: number; active: boolean } | null>(null)
  const profit = position.floatingPnl >= 0

  return (
    <div className="relative overflow-hidden rounded-[14px] border border-border bg-card">
      <button
        type="button"
        onClick={() => {
          onClose()
          hapticSelection()
        }}
        className="absolute inset-y-0 right-0 flex w-20 items-center justify-center bg-[#f43f5e] text-sm font-semibold text-background"
      >
        {MOBILE_COPY.trade.close}
      </button>
      <div
        role="button"
        tabIndex={0}
        className="relative flex min-h-20 items-center gap-3 bg-card px-4 py-3 transition-transform duration-150"
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={(event) => {
          start.current = { x: event.clientX, y: event.clientY, active: false }
        }}
        onPointerMove={(event) => {
          const origin = start.current
          if (!origin) return
          const dx = event.clientX - origin.x
          const dy = event.clientY - origin.y
          if (!origin.active && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) origin.active = true
          if (origin.active) setOffset(Math.max(-REVEAL_PX, Math.min(0, dx)))
        }}
        onPointerUp={() => {
          setOffset((current) => (current <= -REVEAL_PX / 2 ? -REVEAL_PX : 0))
          start.current = null
        }}
        onPointerCancel={() => {
          setOffset(0)
          start.current = null
        }}
        onClick={() => {
          if (offset < 0) setOffset(0)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') onClose()
        }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{position.symbol}</span>
            <span className={`rounded-[6px] px-1.5 py-0.5 text-[10px] font-semibold ${
              position.side === 'BUY' ? 'bg-[#10b981]/15 text-[#10b981]' : 'bg-[#f43f5e]/15 text-[#f43f5e]'
            }`}>
              {position.side} {formatLots(position.sizeLots)}
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-muted-foreground">
            <span>{MOBILE_COPY.trade.sl} {position.stopLoss == null ? '—' : formatPrice(position.symbol, position.stopLoss)}</span>
            <span className="mx-2">·</span>
            <span>{MOBILE_COPY.trade.tp} {position.takeProfit == null ? '—' : formatPrice(position.symbol, position.takeProfit)}</span>
          </p>
        </div>
        <p className={`font-mono text-lg font-semibold tabular-nums ${profit ? 'text-[#10b981]' : 'text-[#f43f5e]'}`}>
          {formatMoney(position.floatingPnl)}
        </p>
      </div>
    </div>
  )
}
