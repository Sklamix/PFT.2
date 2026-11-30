'use client'

import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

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
    <div className="m-tradebar">
      <button
        type="button"
        disabled={disabled}
        onClick={() => open('SELL')}
        className="m-trade-btn sell"
      >
        <span className="flex items-center gap-2">
          <ArrowDownRight aria-hidden className="h-4 w-4" strokeWidth={2.4} />
          {MOBILE_COPY.chart.sell}
        </span>
        <span className="m-num">{formatPrice(symbol, bid)}</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => open('BUY')}
        className="m-trade-btn buy"
      >
        <span className="m-num">{formatPrice(symbol, ask)}</span>
        <span className="flex items-center gap-2">
          {MOBILE_COPY.chart.buy}
          <ArrowUpRight aria-hidden className="h-4 w-4" strokeWidth={2.4} />
        </span>
      </button>
      {disabled && (
        <p role="status" className="sr-only">
          {MOBILE_COPY.connection.waitingPrice}
        </p>
      )}
    </div>
  )
}
