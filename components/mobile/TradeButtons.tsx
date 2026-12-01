'use client'

import { ArrowDownRight, ArrowUpRight, X } from 'lucide-react'

import { useMarketData } from '@/hooks/useMarketData'
import { getSymbol } from '@/lib/constants/symbols'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatPrice } from '@/lib/mobile/format'
import { hapticImpact, hapticSelection } from '@/lib/mobile/haptics'
import type { ConnectionState } from '@/lib/mobile/useConnection'
import { useOrderMode } from '@/lib/mobile/useOrderMode'
import { useOrderSheet, type OrderSide } from '@/lib/mobile/useOrderSheet'
import { defaultPendingPrices, useOrderTicketStore } from '@/lib/stores/useOrderTicketStore'

export function TradeButtons({ symbol, status }: { symbol: string; status: ConnectionState }) {
  const mode = useOrderMode((state) => state.mode)
  const resetMode = useOrderMode((state) => state.reset)
  const { bid, ask } = useMarketData()
  const openOrder = useOrderSheet((state) => state.open)
  const setSide = useOrderTicketStore((state) => state.setSide)
  const setField = useOrderTicketStore((state) => state.setField)
  const setOrderType = useOrderTicketStore((state) => state.setOrderType)
  const openPending = useOrderTicketStore((state) => state.openPending)
  const disabled = status !== 'LIVE' || !Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0

  if (mode === 'none') return null

  function open(side: OrderSide) {
    if (disabled) return
    hapticImpact('medium')
    // OrderModeBar already planted defaults when the trader chose Market/Limit.
    // Re-seeding them here would throw away SL/TP lines the trader dragged on the
    // chart, so only do it when the side or symbol actually changed (the levels
    // are side-relative and must flip).
    const ticket = useOrderTicketStore.getState()
    const needsSeed = ticket.side !== side || ticket.symbol !== symbol
    setSide(side)
    const price = side === 'BUY' ? ask : bid
    const entry = Number.isFinite(price) && price > 0 ? price : getSymbol(symbol).mockBasePrice
    if (mode === 'limit') {
      if (needsSeed || ticket.orderType !== 'pending') openPending(symbol, side, entry, 'LIMIT')
    } else {
      setOrderType('market')
      setField('limitPrice', '')
      if (needsSeed) {
        const defaults = defaultPendingPrices(symbol, side, entry, 'LIMIT')
        const decimals = getSymbol(symbol).priceDecimals
        setField('stopLoss', defaults.stopLoss.toFixed(decimals))
        setField('takeProfit', defaults.takeProfit.toFixed(decimals))
      }
    }
    openOrder({ symbol, side, quote: { bid, ask }, mode: mode === 'limit' ? 'limit' : 'market' })
  }

  function clearMode() {
    // reset() clears the whole draft through the shared helper.
    resetMode()
    hapticSelection()
  }

  const hint = mode === 'market' ? MOBILE_COPY.chart.marketOrder : MOBILE_COPY.chart.limitOrder

  return (
    <div>
      <div className="m-tradebar">
        <button type="button" disabled={disabled} onClick={() => open('SELL')} className="m-trade-btn sell">
          <span className="flex items-center gap-2">
            <ArrowDownRight aria-hidden className="h-4 w-4" strokeWidth={2.4} />
            {MOBILE_COPY.chart.sell}
          </span>
          <span className="m-num">{formatPrice(symbol, bid)}</span>
        </button>
        <button type="button" disabled={disabled} onClick={() => open('BUY')} className="m-trade-btn buy">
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
      <div className="m-mode-hint">
        <span className={mode === 'market' ? 'text-[#4ae3b4]' : 'text-[#7fb0ff]'}>{hint}</span>
        <button type="button" onClick={clearMode} aria-label={MOBILE_COPY.chart.resetMode} className="flex h-8 w-8 items-center justify-center text-[#8fa3c4]">
          <X aria-hidden className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
