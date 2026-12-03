'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'

import { useMobileConnection } from '@/components/mobile/MobileGuard'
import { ProtectionSheet } from '@/components/mobile/ProtectionSheet'
import { QuoteHeader } from '@/components/mobile/QuoteHeader'
import { OrderTicketSheet } from '@/components/mobile/OrderTicketSheet'
import { TradingChart } from '@/components/terminal/TradingChart'
import { useMarketData } from '@/hooks/useMarketData'
import { LAST_SYMBOL_KEY } from '@/lib/mobile/copy'
import { getSymbol } from '@/lib/constants/symbols'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatPercent, formatPips, formatPrice } from '@/lib/mobile/format'
import { useMobileToast } from '@/lib/mobile/useMobileToast'
import { useOrderMode } from '@/lib/mobile/useOrderMode'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import { defaultPendingPrices, useOrderTicketStore } from '@/lib/stores/useOrderTicketStore'
import { useTradingStore } from '@/lib/stores/useTradingStore'

export function ChartScreen({ symbol }: { symbol: string }) {
  const { bid, ask, priceChangePercent24h } = useMarketData()
  const params = useSearchParams()
  const positionId = params.get('positionId')
  const orderId = params.get('orderId')
  const intent = params.get('intent')
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol)
  const mode = useOrderMode((state) => state.mode)
  const resetMode = useOrderMode((state) => state.reset)
  const resetForSymbol = useOrderTicketStore((state) => state.resetForSymbol)
  const beginProtectionEdit = useTerminalBook((state) => state.beginProtectionEdit)
  const endProtectionEdit = useTerminalBook((state) => state.endProtectionEdit)
  const selectPosition = useTerminalBook((state) => state.selectPosition)
  const showToast = useMobileToast((state) => state.show)
  const { state } = useMobileConnection()
  const [protectionOpen, setProtectionOpen] = useState(false)

  const resetDraft = useCallback(() => {
    resetMode()
    resetForSymbol(symbol)
  }, [resetForSymbol, resetMode, symbol])

  useEffect(() => {
    setSelectedSymbol(symbol)
    resetDraft()
    try {
      window.localStorage.setItem(LAST_SYMBOL_KEY, symbol)
    } catch {
      // Remembering the symbol is best-effort.
    }
  }, [resetDraft, setSelectedSymbol, symbol])

  useEffect(() => {
    let disposed = false
    async function applyIntent() {
      if (intent === 'new') {
        await endProtectionEdit({ commit: false })
        resetDraft()
        if (!disposed) setProtectionOpen(false)
        return
      }
      // Package 5.2: intent=modify&orderId=... selects pending + opens ticket.
      if (intent === 'modify' && orderId) {
        const pending = useTerminalBook.getState().pending.find((o) => o.id === orderId)
        if (pending) {
          useTerminalBook.getState().selectOrder(orderId)
          useOrderMode.getState().setMode('limit')
        }
        return
      }
      if (intent !== 'modify' || !positionId) return

      const position = useTerminalBook.getState().positions.find((item) => item.id === positionId)
      if (!position || position.status !== 'OPEN') {
        if (!disposed) {
          setProtectionOpen(false)
          showToast(MOBILE_COPY.trade.positionGone)
        }
        return
      }
      const editing = useTerminalBook.getState().editingPositionId
      if (editing && editing !== positionId) await endProtectionEdit({ commit: false })
      if (disposed) return

      const decimals = getSymbol(position.symbol).priceDecimals
      const defaults = defaultPendingPrices(position.symbol, position.side, position.entryPrice, 'LIMIT')
      beginProtectionEdit(position.id, {
        stopLoss: position.stopLoss == null ? defaults.stopLoss.toFixed(decimals) : String(position.stopLoss),
        takeProfit: position.takeProfit == null ? defaults.takeProfit.toFixed(decimals) : String(position.takeProfit),
      })
      // Fix the selection explicitly after beginProtectionEdit.
      selectPosition(position.id)
      if (!disposed) setProtectionOpen(true)
    }
    void applyIntent()
    return () => { disposed = true }
  }, [endProtectionEdit, intent, positionId, orderId, resetDraft, selectPosition, beginProtectionEdit, showToast, symbol])

  // A tap on empty chart space clears only the new-order draft levels.
  const clearPreview = useCallback(() => {
    // Position protection lines are committed on exit (web behaviour), not cleared.
    if (useOrderMode.getState().mode === 'none') return
    useOrderTicketStore.getState().clearDraft()
  }, [])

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
        <TradingChart compact showToolbar={false} previewMode={mode} onEmptyPlotPointerDown={clearPreview} />
      </div>
      {/* Package 2.0: slides-up order ticket replaces the bottom SELL|BUY bar. */}
      <OrderTicketSheet symbol={symbol} />
      <ProtectionSheet open={protectionOpen} symbol={symbol} onOpenChange={setProtectionOpen} />
    </div>
  )
}
