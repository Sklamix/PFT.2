'use client'

import { useMarketData } from '@/hooks/useMarketData'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatPrice } from '@/lib/mobile/format'
import { hapticImpact } from '@/lib/mobile/haptics'
import type { ConnectionState } from '@/lib/mobile/useConnection'
import { useOrderSheet, type OrderSide } from '@/lib/mobile/useOrderSheet'

export function TradeButtons({ symbol, status }: { symbol: string; status: ConnectionState }) {
  const { bid, ask } = useMarketData()
  const openOrder = useOrderSheet((state) => state.open)
  const disabled = status !== 'LIVE' || !Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0

  function open(side: OrderSide) {
    if (disabled) return
    hapticImpact('medium')
    openOrder({ symbol, side, quote: { bid, ask } })
  }

  return (
    <div className="shrink-0 border-t border-border">
      <div className="flex h-16">
        <button
          type="button"
          disabled={disabled}
          onClick={() => open('SELL')}
          className="flex h-16 w-1/2 items-center justify-center gap-2 bg-[#f43f5e] text-base font-semibold text-background transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>{MOBILE_COPY.chart.sell}</span>
          <span className="font-mono tabular-nums">{formatPrice(symbol, bid)}</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => open('BUY')}
          className="flex h-16 w-1/2 items-center justify-center gap-2 border-l border-border bg-[#10b981] text-base font-semibold text-background transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>{MOBILE_COPY.chart.buy}</span>
          <span className="font-mono tabular-nums">{formatPrice(symbol, ask)}</span>
        </button>
      </div>
      {disabled && (
        <p role="status" className="pb-[env(safe-area-inset-bottom)] pt-1 text-center text-[11px] text-muted-foreground">
          {MOBILE_COPY.connection.waitingPrice}
        </p>
      )}
    </div>
  )
}
