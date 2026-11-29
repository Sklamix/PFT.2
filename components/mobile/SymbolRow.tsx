'use client'

import { useRef } from 'react'
import { Star } from 'lucide-react'

import { getSymbol, type MarketSymbol } from '@/lib/constants/symbols'
import { hapticImpact } from '@/lib/mobile/haptics'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatPercent, formatPips, formatPrice } from '@/lib/mobile/format'
import { useFavoritesStore } from '@/lib/stores/useFavoritesStore'

export type LiveQuote = { bid: number; ask: number; providerTime?: string }

const LONG_PRESS_MS = 400
const MOVE_TOLERANCE_PX = 10

export function SymbolRow({
  symbol,
  quote,
  onTap,
  onLongPress,
}: {
  symbol: MarketSymbol
  quote?: LiveQuote
  onTap: () => void
  onLongPress: () => void
}) {
  const favorites = useFavoritesStore((state) => state.favorites)
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const longPressed = useRef(false)
  const isFavorite = favorites.includes(symbol.id)
  const meta = getSymbol(symbol.symbol)
  const mid = quote ? (quote.bid + quote.ask) / 2 : meta.mockBasePrice
  const change = meta.mockBasePrice > 0 ? ((mid - meta.mockBasePrice) / meta.mockBasePrice) * 100 : 0

  function clear() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = undefined
    start.current = null
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className="flex h-14 items-center gap-2 border-b border-border px-4 active:bg-card"
      onClick={() => {
        if (longPressed.current) {
          longPressed.current = false
          return
        }
        onTap()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onTap()
        }
      }}
      onPointerDown={(event) => {
        start.current = { x: event.clientX, y: event.clientY }
        longPressed.current = false
        timer.current = setTimeout(() => {
          longPressed.current = true
          hapticImpact('medium')
          onLongPress()
        }, LONG_PRESS_MS)
      }}
      onPointerMove={(event) => {
        const origin = start.current
        if (!origin) return
        if (
          Math.abs(event.clientX - origin.x) > MOVE_TOLERANCE_PX ||
          Math.abs(event.clientY - origin.y) > MOVE_TOLERANCE_PX
        ) clear()
      }}
      onPointerUp={clear}
      onPointerCancel={clear}
      onPointerLeave={clear}
    >
      <button
        type="button"
        aria-label={isFavorite ? `Remove ${symbol.symbol} from favorites` : `Add ${symbol.symbol} to favorites`}
        onClick={(event) => {
          event.stopPropagation()
          toggleFavorite(symbol.id)
        }}
        className="flex h-12 w-8 shrink-0 items-center justify-center"
      >
        <Star aria-hidden className={`h-4 w-4 ${isFavorite ? 'fill-primary text-primary' : 'text-muted-foreground'}`} />
      </button>

      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight">{symbol.symbol}</p>
        <p className="truncate text-xs text-muted-foreground">{symbol.name}</p>
      </div>

      <div className="text-right">
        <p className="font-mono text-[13px] tabular-nums leading-tight">
          {formatPrice(symbol.symbol, quote?.bid)} / {formatPrice(symbol.symbol, quote?.ask)}
        </p>
        <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
          <span className={change >= 0 ? 'text-[#10b981]' : 'text-[#f43f5e]'}>{formatPercent(change)}</span>
          <span className="mx-1">·</span>
          {quote ? formatPips(symbol.symbol, quote.ask - quote.bid) : '—'} {MOBILE_COPY.quotes.pips}
        </p>
      </div>
    </div>
  )
}
