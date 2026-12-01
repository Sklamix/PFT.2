'use client'

import { useCallback, useEffect } from 'react'

import { useMobileConnection } from '@/components/mobile/MobileGuard'
import { QuoteHeader } from '@/components/mobile/QuoteHeader'
import { TradeButtons } from '@/components/mobile/TradeButtons'
import { TradingChart } from '@/components/terminal/TradingChart'
import { useMarketData } from '@/hooks/useMarketData'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatPercent, formatPips, formatPrice } from '@/lib/mobile/format'
import { LAST_SYMBOL_KEY } from '@/app/m/chart/page'
import { useOrderMode } from '@/lib/mobile/useOrderMode'
import { useOrderTicketStore } from '@/lib/stores/useOrderTicketStore'
import { useTradingStore } from '@/lib/stores/useTradingStore'

export function ChartScreen({ symbol }: { symbol: string }) {
  const { bid, ask, priceChangePercent24h } = useMarketData()
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol)
  const resetMode = useOrderMode((state) => state.reset)
  const resetForSymbol = useOrderTicketStore((state) => state.resetForSymbol)
  const setField = useOrderTicketStore((state) => state.setField)
  const { state } = useMobileConnection()

  useEffect(() => {
    setSelectedSymbol(symbol)
    resetMode()
    resetForSymbol(symbol)
    try {
      window.localStorage.setItem(LAST_SYMBOL_KEY, symbol)
    } catch {
      // Remembering the symbol is best-effort.
    }
  }, [resetForSymbol, resetMode, setSelectedSymbol, symbol])

  // A tap on empty chart space clears only the new-order draft levels.
  const clearPreview = useCallback(() => {
    // Position protection lines are committed on exit (web behaviour), not cleared.
    if (useOrderMode.getState().mode === 'none') return
    setField('stopLoss', '')
    setField('takeProfit', '')
  }, [setField])

  const spread = Number.isFinite(bid) && Number.isFinite(ask) ? ask - bid : null
  const mid = Number.isFinite(bid) && Number.isFinite(ask) ? (bid + ask) / 2 : null
  const up = priceChangePercent24h >= 0

  return (
    <div className="flex h-[calc(100dvh-56px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] flex-col bg-background">
      <QuoteHeader symbol={symbol} status={state} />

      <div className="flex shrink-0 items-end justify-between gap-3 px-4 py-2.5">
        <div>
          <p className="m-eyebrow">{symbol} · MID</p>
          <p className="m-num mt-0.5 text-[22px] font-semibold leading-none text-[#f4f7ff]">
            {formatPrice(symbol, mid)}
          </p>
        </div>
        <div className="text-right">
          <span className={`m-change-pill ${up ? 'up' : 'down'}`}>{formatPercent(priceChangePercent24h)}</span>
          <p className="m-num mt-1.5 text-[10px] text-[#8fa3c4]">
            {MOBILE_COPY.quotes.spread} {spread == null ? '—' : formatPips(symbol, spread)} {MOBILE_COPY.quotes.pips}
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col border-t border-[#223052]/60">
        <TradingChart compact showToolbar={false} onEmptyPlotPointerDown={clearPreview} />
      </div>
      <TradeButtons symbol={symbol} status={state} />
    </div>
  )
}
