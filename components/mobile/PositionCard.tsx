'use client'

import { useRef, useState } from 'react'
import { X } from 'lucide-react'

import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatLots, formatMoney, formatPrice } from '@/lib/mobile/format'
import { hapticImpact, hapticSelection } from '@/lib/mobile/haptics'
import type { Position } from '@/lib/types/terminal'

const REVEAL_PX = 72
const LONG_PRESS_MS = 450

export function PositionCard({
  position,
  onClose,
  onLongPress,
}: {
  position: Position
  onClose: () => void
  onLongPress?: (position: Position) => void
}) {
  const [offset, setOffset] = useState(0)
  const start = useRef<{ x: number; y: number; active: boolean } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const suppressClick = useRef(false)
  const profit = position.floatingPnl >= 0
  const buy = position.side === 'BUY'

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = undefined
  }

  return (
    <div className={`m-position ${buy ? 'buy' : 'sell'}`}>
      <button
        type="button"
        onClick={() => {
          onClose()
          hapticSelection()
        }}
        className="absolute inset-y-0 right-0 flex w-20 items-center justify-center bg-[#e11d48] text-background"
      >
        <span className="flex flex-col items-center gap-1 text-xs font-semibold">
          <X aria-hidden className="h-4 w-4" />
          {MOBILE_COPY.trade.close}
        </span>
      </button>
      <div
        role="button"
        tabIndex={0}
        className="m-position-front relative flex min-h-[92px] items-center gap-3 px-4 py-3 transition-transform duration-150"
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          start.current = { x: event.clientX, y: event.clientY, active: false }
          suppressClick.current = false
          clearTimer()
          if (onLongPress) {
            timer.current = setTimeout(() => {
              suppressClick.current = true
              setOffset(0)
              hapticImpact('medium')
              onLongPress(position)
            }, LONG_PRESS_MS)
          }
        }}
        onPointerMove={(event) => {
          const origin = start.current
          if (!origin) return
          const dx = event.clientX - origin.x
          const dy = event.clientY - origin.y
          if (!origin.active && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
            origin.active = true
            clearTimer()
          }
          if (origin.active) setOffset(Math.max(-REVEAL_PX, Math.min(0, dx)))
        }}
        onPointerUp={() => {
          clearTimer()
          setOffset((current) => (current <= -REVEAL_PX / 2 ? -REVEAL_PX : 0))
          start.current = null
        }}
        onPointerCancel={() => {
          clearTimer()
          setOffset(0)
          start.current = null
        }}
        onPointerLeave={clearTimer}
        onContextMenu={(event) => {
          if (!onLongPress) return
          event.preventDefault()
          clearTimer()
          onLongPress(position)
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false
            return
          }
          if (offset < 0) setOffset(0)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') onClose()
        }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="m-num text-[15px] font-semibold text-[#f4f7ff]">{position.symbol}</span>
            <span
              className={`m-num rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                buy ? 'bg-[#2fd8a4]/12 text-[#2fd8a4]' : 'bg-[#fb7185]/12 text-[#fb7185]'
              }`}
            >
              {position.side} {formatLots(position.sizeLots)}
            </span>
          </div>
          <p className="m-num mt-1.5 text-[10px] text-[#8fa3c4]">
            <span>{MOBILE_COPY.trade.sl} {position.stopLoss == null ? '—' : formatPrice(position.symbol, position.stopLoss)}</span>
            <span className="mx-1.5 text-[#526485]">·</span>
            <span>{MOBILE_COPY.trade.tp} {position.takeProfit == null ? '—' : formatPrice(position.symbol, position.takeProfit)}</span>
          </p>
          <p className="m-num mt-1.5 text-[10px] text-[#526485]">
            {formatPrice(position.symbol, position.entryPrice)}
            <span className="mx-1.5">→</span>
            {formatPrice(position.symbol, position.currentPrice)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`m-num text-[18px] font-semibold ${profit ? 'text-[#2fd8a4]' : 'text-[#fb7185]'}`}>
            {profit ? '+' : ''}{formatMoney(position.floatingPnl)}
          </p>
          <p className="m-eyebrow mt-1">P&amp;L</p>
        </div>
      </div>
    </div>
  )
}
