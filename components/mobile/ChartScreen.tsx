'use client'

import { useEffect } from 'react'

import { useMobileConnection } from '@/components/mobile/MobileGuard'
import { QuoteHeader } from '@/components/mobile/QuoteHeader'
import { TradeButtons } from '@/components/mobile/TradeButtons'
import { TradingChart } from '@/components/terminal/TradingChart'
import { useMarketData } from '@/hooks/useMarketData'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatPercent, formatPips, formatPrice } from '@/lib/mobile/format'
import { useTradingStore } from '@/lib/stores/useTradingStore'

export function ChartScreen({ symbol }: { symbol: string }) {
  const { bid, ask, priceChangePercent24h } = useMarketData()
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol)
  const { state } = useMobileConnection()

  useEffect(() => {
    setSelectedSymbol(symbol)
  }, [setSelectedSymbol, symbol])

  const spread = Number.isFinite(bid) && Number.isFinite(ask) ? ask - bid : null
  const mid = Number.isFinite(bid) && Number.isFinite(ask) ? (bid + ask) / 2 : null

  return (
    <div className="flex h-[calc(100dvh-56px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] flex-col bg-background">
      <QuoteHeader symbol={symbol} status={state} />
      <div className="flex h-7 shrink-0 items-center gap-3 border-b border-border px-3 font-mono text-xs tabular-nums">
        <span>{formatPrice(symbol, mid)}</span>
        <span className="text-muted-foreground">
          {MOBILE_COPY.quotes.spread} {spread == null ? '—' : formatPips(symbol, spread)} {MOBILE_COPY.quotes.pips}
        </span>
        <span className={priceChangePercent24h >= 0 ? 'text-[#10b981]' : 'text-[#f43f5e]'}>
          {formatPercent(priceChangePercent24h)}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <TradingChart compact showToolbar={false} />
      </div>
      <TradeButtons symbol={symbol} status={state} />
    </div>
  )
}
