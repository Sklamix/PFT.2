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
  const up = change >= 0
  const monogram = symbol.symbol.replace(/[^A-Z]/g, '').slice(0, 3)

  function clear() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = undefined
    start.current = null
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className={`m-quote-row ${isFavorite ? 'is-fav' : ''}`}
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
        className="-ml-2 flex h-10 w-7 shrink-0 items-center justify-center"
      >
        <Star
          aria-hidden
          className={`h-4 w-4 ${isFavorite ? 'fill-[#4388ff] text-[#4388ff]' : 'text-[#526485]'}`}
        />
      </button>
      <div aria-hidden className="m-symbol-tile">{monogram}</div>

      <div className="min-w-0 flex-1">
        <p className="m-num text-[14px] font-semibold leading-tight text-[#f4f7ff]">{symbol.symbol}</p>
        <p className="mt-1 truncate text-[11px] text-[#8fa3c4]">{symbol.name}</p>
      </div>

      <div className="shrink-0 text-right">
        <p className="m-num text-[13px] font-semibold leading-tight text-[#e7edff]">
          {quote ? (
            <>
              <span>{formatPrice(symbol.symbol, quote.bid)}</span>
              <span className="mx-1 text-[#526485]">/</span>
              <span>{formatPrice(symbol.symbol, quote.ask)}</span>
            </>
          ) : (
            <span className="text-[#526485]">— / —</span>
          )}
        </p>
        <div className="mt-1 flex items-center justify-end gap-1.5">
          <span className={`m-change-pill ${up ? 'up' : 'down'}`}>{formatPercent(change)}</span>
          <span className="m-num text-[10px] text-[#8fa3c4]">
            {quote ? formatPips(symbol.symbol, quote.ask - quote.bid) : '—'} {MOBILE_COPY.quotes.pips}
          </span>
        </div>
      </div>
    </div>
  )
}
