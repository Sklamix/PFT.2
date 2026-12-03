'use client'

import { TimeframeSheet } from '@/components/mobile/TimeframeSheet'
import { useMarketData } from '@/hooks/useMarketData'
import { getSymbol } from '@/lib/constants/symbols'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useOrderMode, type OrderMode } from '@/lib/mobile/useOrderMode'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import { defaultPendingPrices, useOrderTicketStore } from '@/lib/stores/useOrderTicketStore'

const MODES: Array<{ id: Exclude<OrderMode, 'none'>; label: string }> = [
  { id: 'market', label: MOBILE_COPY.chart.market },
  { id: 'limit', label: MOBILE_COPY.chart.limit },
]

export function OrderModeBar({ timeframe, symbol }: { timeframe: string; symbol: string }) {
  const mode = useOrderMode((state) => state.mode)
  const setMode = useOrderMode((state) => state.setMode)
  const { bid, ask } = useMarketData()
  const side = useOrderTicketStore((state) => state.side)
  const setOrderType = useOrderTicketStore((state) => state.setOrderType)
  const setField = useOrderTicketStore((state) => state.setField)
  const openPending = useOrderTicketStore((state) => state.openPending)

  async function choose(next: Exclude<OrderMode, 'none'>) {
    // Package 5.1: starting a new order commits/clears any in-progress edit + selection.
    const book = useTerminalBook.getState()
    await book.endProtectionEdit({ commit: true })
    book.selectPosition(null)
    book.selectOrder(null)
    const firstPick = mode === 'none'
    const switchingType = mode !== 'none' && mode !== next
    setMode(next)
    const price = side === 'BUY' ? ask : bid
    const entry = Number.isFinite(price) && price > 0 ? price : getSymbol(symbol).mockBasePrice
    if (next === 'market') {
      setOrderType('market')
      setField('limitPrice', '')
      // Re-seed only on a fresh pick or a real mode switch. Tapping the active
      // segment again must not wipe SL/TP lines the trader already dragged.
      if (firstPick || switchingType) {
        const defaults = defaultPendingPrices(symbol, side, entry, 'LIMIT')
        const decimals = getSymbol(symbol).priceDecimals
        setField('stopLoss', defaults.stopLoss.toFixed(decimals))
        setField('takeProfit', defaults.takeProfit.toFixed(decimals))
      }
    } else if (firstPick || switchingType) {
      openPending(symbol, side, entry, 'LIMIT')
    } else {
      setOrderType('pending')
    }
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="m-segment" role="group" aria-label={MOBILE_COPY.chart.market}>
        {MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={mode === item.id}
            onClick={() => void choose(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <TimeframeSheet selected={timeframe} />
    </div>
  )
}
