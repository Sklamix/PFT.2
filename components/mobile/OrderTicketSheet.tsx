'use client'

import { useEffect, useRef, useState } from 'react'

import { MobileSymbolPicker } from '@/components/mobile/MobileSymbolPicker'
import { calculatePnlUsd, getSymbol, requiredMarginUsd } from '@/lib/constants/symbols'
import { formatMoney, formatPrice, formatLots } from '@/lib/mobile/format'
import { hapticSelection } from '@/lib/mobile/haptics'
import { useMarketData } from '@/hooks/useMarketData'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useMobileBook } from '@/lib/mobile/useMobileBook'
import { useOrderMode } from '@/lib/mobile/useOrderMode'
import { useOrderSheet } from '@/lib/mobile/useOrderSheet'
import { useOrderSubmit } from '@/lib/mobile/useOrderSubmit'
import { usePendingOrderSubmit } from '@/lib/mobile/usePendingOrderSubmit'
import { useTraderPreferences } from '@/lib/mobile/useTraderPreferences'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import { defaultPendingPrices, useOrderTicketStore, type PendingTicketType } from '@/lib/stores/useOrderTicketStore'

type OrderTab = 'MARKET' | 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP' | 'BUY_STOP_LIMIT' | 'SELL_STOP_LIMIT'

const MIN_LOTS = 0.01
const MAX_LOTS = 50
const LOT_PRESETS = [0.1, 0.5, 1] as const

function tabLabel(tab: OrderTab): string {
  switch (tab) {
    case 'MARKET': return MOBILE_COPY.chart.marketOrder
    case 'BUY_LIMIT': return 'Buy Limit'
    case 'SELL_LIMIT': return 'Sell Limit'
    case 'BUY_STOP': return 'Buy Stop'
    case 'SELL_STOP': return 'Sell Stop'
    case 'BUY_STOP_LIMIT': return 'Buy Stop Limit'
    case 'SELL_STOP_LIMIT': return 'Sell Stop Limit'
  }
}

function pendingTypeFor(tab: OrderTab): PendingTicketType {
  if (tab.endsWith('STOP_LIMIT')) return 'STOP_LIMIT'
  if (tab.endsWith('STOP')) return 'STOP'
  return 'LIMIT'
}

/**
 * Package 2: slides-up order ticket. Collapsed (~90px) <-> expanded.
 * Replaces TradeButtons. No expiration, no comment.
 */
export function OrderTicketSheet({ symbol }: { symbol: string }) {
  const { bid, ask, priceChangePercent24h: _pc } = useMarketData()
  const { metrics } = useMobileBook()
  const leverage = useTerminalBook((s) => s.account?.leverage ?? 100)

  const mode = useOrderMode((s) => s.mode)
  const ticketSymbol = useOrderTicketStore((s) => s.symbol)
  const side = useOrderTicketStore((s) => s.side)
  const orderType = useOrderTicketStore((s) => s.orderType)
  const pendingType = useOrderTicketStore((s) => s.pendingType)
  const limitPrice = useOrderTicketStore((s) => s.limitPrice)
  const stopLoss = useOrderTicketStore((s) => s.stopLoss)
  const takeProfit = useOrderTicketStore((s) => s.takeProfit)
  const lotsText = useOrderTicketStore((s) => s.lotsText)
  const advancedOrderTypes = useOrderTicketStore((s) => s.advancedOrderTypes)
  const setField = useOrderTicketStore((s) => s.setField)
  const setSide = useOrderTicketStore((s) => s.setSide)
  const setOrderType = useOrderTicketStore((s) => s.setOrderType)
  const setPendingType = useOrderTicketStore((s) => s.setPendingType)
  const setLotsText = useOrderTicketStore((s) => s.setLotsText)

  // Package 2: hydrate advancedOrderTypes once after login.
  useTraderPreferences(mode !== 'none')

  const [expanded, setExpanded] = useState(false)

  const tabRowRef = useRef<HTMLDivElement | null>(null)
  const tabSwipeStart = useRef<{ x: number; y: number } | null>(null)

  const sym = ticketSymbol || symbol
  const meta = getSymbol(sym)
  const lots = Number(lotsText)
  const validLots = Number.isFinite(lots) && lots >= MIN_LOTS && lots <= MAX_LOTS
  const quoteReady = Number.isFinite(bid) && bid > 0 && Number.isFinite(ask) && ask > 0
  const isLimit = orderType === 'pending'
  const entryPrice = isLimit
    ? (Number.isFinite(Number(limitPrice)) && Number(limitPrice) > 0 ? Number(limitPrice) : (side === 'BUY' ? ask : bid))
    : (side === 'BUY' ? ask : bid)
  const safeEntry = Number.isFinite(entryPrice) && entryPrice > 0 ? entryPrice : meta.mockBasePrice

  const margin = validLots ? requiredMarginUsd(sym, lots, safeEntry, leverage) : 0
  const freeMargin = metrics.freeMargin
  const riskUsd = validLots && stopLoss.trim() !== '' && Number(stopLoss) > 0
    ? Math.abs(calculatePnlUsd(sym, side, lots, safeEntry, Number(stopLoss))) : 0
  const rewardUsd = validLots && takeProfit.trim() !== '' && Number(takeProfit) > 0
    ? Math.abs(calculatePnlUsd(sym, side, lots, safeEntry, Number(takeProfit))) : 0

  // Confirm disabled until fresh quote + valid lot (+ valid limit for limit modes).
  const validLimit = !isLimit || (Number.isFinite(Number(limitPrice)) && Number(limitPrice) > 0)
  const confirmDisabled = !quoteReady || !validLots || !validLimit

  // Submission (reuse existing web terminal logic; no new business logic).
  const emptyIntent = { symbol: sym, side: side as 'BUY' | 'SELL', quote: null, idempotencyKey: 'ticket', mode: (isLimit ? 'limit' : 'market') as 'market' | 'limit' }
  const intentFromSheet = useOrderSheet((s) => s.intent)
  const marketSubmit = useOrderSubmit(intentFromSheet ?? emptyIntent)
  const pendingSubmit = usePendingOrderSubmit(intentFromSheet ?? emptyIntent)
  const busy = marketSubmit.status === 'submitting' || pendingSubmit.status === 'submitting'

  function confirm() {
    const sl = stopLoss.trim() === '' ? null : Number(stopLoss)
    const tp = takeProfit.trim() === '' ? null : Number(takeProfit)
    const base = { lots: validLots ? lots : 0, stopLoss: sl != null && Number.isFinite(sl) ? sl : null, takeProfit: tp != null && Number.isFinite(tp) ? tp : null }
    if (isLimit) void pendingSubmit.submit({ ...base, limitPrice: Number(limitPrice) })
    else void marketSubmit.submit(base)
    setExpanded(false)
  }

  const tabs: OrderTab[] = advancedOrderTypes
    ? ['MARKET', 'BUY_LIMIT', 'SELL_LIMIT', 'BUY_STOP', 'SELL_STOP', 'BUY_STOP_LIMIT', 'SELL_STOP_LIMIT']
    : ['MARKET', 'BUY_LIMIT', 'SELL_LIMIT']

  const activeTab: OrderTab = !isLimit
    ? 'MARKET'
    : side === 'BUY'
      ? (pendingType === 'STOP' ? 'BUY_STOP' : pendingType === 'STOP_LIMIT' ? 'BUY_STOP_LIMIT' : 'BUY_LIMIT')
      : (pendingType === 'STOP' ? 'SELL_STOP' : pendingType === 'STOP_LIMIT' ? 'SELL_STOP_LIMIT' : 'SELL_LIMIT')

  function selectTab(tab: OrderTab) {
    hapticSelection()
    if (tab === 'MARKET') { setOrderType('market'); return }
    setOrderType('pending')
    setPendingType(pendingTypeFor(tab))
    const nextSide = tab.startsWith('BUY') ? 'BUY' : 'SELL'
    setSide(nextSide)
    // Re-seed defaults for the (possibly new) side.
    const defaults = defaultPendingPrices(sym, nextSide, safeEntry, pendingTypeFor(tab))
    if (stopLoss.trim() === '') setField('stopLoss', defaults.stopLoss.toFixed(meta.priceDecimals))
    if (takeProfit.trim() === '') setField('takeProfit', defaults.takeProfit.toFixed(meta.priceDecimals))
    if (!limitPrice) setField('limitPrice', (side === 'BUY' ? ask : bid).toFixed(meta.priceDecimals))
  }

  // Horizontal swipe on the tab row switches type; |dx| > |dy| + 8.
  function onTabPointerDown(e: React.PointerEvent) { tabSwipeStart.current = { x: e.clientX, y: e.clientY } }
  function onTabPointerUp(e: React.PointerEvent) {
    const start = tabSwipeStart.current
    tabSwipeStart.current = null
    if (!start) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) > Math.abs(dy) + 8 && Math.abs(dx) > 24) {
      const idx = tabs.indexOf(activeTab)
      const next = Math.max(0, Math.min(tabs.length - 1, idx + (dx < 0 ? 1 : -1)))
      if (tabs[next]) selectTab(tabs[next])
    }
  }

  // Keep collapsed bar in sync when ticket closes.
  useEffect(() => { if (mode === 'none') setExpanded(false) }, [mode])

  // Nothing to show when no ticket is being prepared.
  if (mode === 'none') return null

  const confirmLabel = !isLimit
    ? (side === 'SELL' ? `Sell ${MOBILE_COPY.chart.market}` : `Buy ${MOBILE_COPY.chart.market}`)
    : `${side === 'SELL' ? 'Sell' : 'Buy'} ${pendingType === 'STOP' ? 'Stop' : pendingType === 'STOP_LIMIT' ? 'Stop Limit' : 'Limit'}`

  // Provide Ukrainian-friendly dynamic labels falling back to EN when missing.
  const confirmText = (() => {
    if (!isLimit) return side === 'SELL' ? 'Продати за ринком' : 'Купити за ринком'
    const verb = side === 'SELL' ? 'Sell' : 'Buy'
    const type = pendingType === 'STOP' ? 'Stop' : pendingType === 'STOP_LIMIT' ? 'Stop Limit' : 'Limit'
    return `Встановити ${verb} ${type}`
  })()

  return (
    <div
      role="region"
      aria-label={MOBILE_COPY.order.title(sym, side)}
      className="m-order-ticket shrink-0 border-t border-[#223052] bg-[#070b16]"
      data-expanded={expanded ? 'true' : 'false'}
    >
      {/* grabber */}
      <button
        type="button"
        aria-label={expanded ? 'Collapse ticket' : 'Expand ticket'}
        onClick={() => setExpanded((v) => !v)}
        onTouchStart={(e) => { tabSwipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
        onTouchEnd={(e) => {
          const s = tabSwipeStart.current; tabSwipeStart.current = null
          if (s && e.changedTouches[0].clientY < s.y - 24) setExpanded(true) // swipe up on grabber -> expand
        }}
        className="mx-auto my-2 block h-1.5 w-10 rounded-full bg-[#223052]"
      />

      {!expanded ? (
        /* ---- collapsed (~88-96px) ---- */
        <div className="flex items-center gap-2 px-3 pb-3">
          <button type="button" className="flex items-center gap-1 text-sm font-semibold">
            {sym} <span aria-hidden>▾</span>
          </button>
          <button type="button" aria-label={MOBILE_COPY.order.stopLoss} onClick={() => { setExpanded(true); }} className="h-9 w-9 rounded-full border border-[#f97316] text-[11px] font-bold text-[#f97316]">SL</button>
          <button type="button" aria-label={MOBILE_COPY.order.takeProfit} onClick={() => { setExpanded(true); }} className="h-9 w-9 rounded-full border border-[#22c55e] text-[11px] font-bold text-[#22c55e]">TP</button>
          <button
            type="button"
            disabled={confirmDisabled || busy}
            onClick={confirm}
            aria-label={confirmText}
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#4388ff] text-white disabled:opacity-40"
          >→</button>
        </div>
      ) : (
        /* ---- expanded (MT5-like) ---- */
        <div className="max-h-[60dvh] overflow-y-auto px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {/* volume */}
          <div className="flex items-center gap-2 py-2">
            <input inputMode="decimal" aria-label={MOBILE_COPY.order.size} value={lotsText}
              onChange={(e) => setLotsText(e.target.value.replace(/[^0-9.]/g, ''))}
              className="m-num h-11 flex-1 rounded-[11px] border border-[#223052] bg-[#02040a]/55 px-3 text-sm" />
            <span className="text-xs text-muted-foreground">Лоти</span>
            <button type="button" aria-label="Decrease lots" onClick={() => setLotsText(String(Math.max(MIN_LOTS, (lots || 0.1) - 0.01)))} className="h-11 w-11 rounded-[11px] border border-[#223052]">−</button>
            <button type="button" aria-label="Increase lots" onClick={() => setLotsText(String(Math.min(MAX_LOTS, (lots || 0.1) + 0.01)))} className="h-11 w-11 rounded-[11px] border border-[#223052]">+</button>
          </div>
          <input type="range" aria-label="Lot slider" min={MIN_LOTS} max={MAX_LOTS} step={0.01} value={validLots ? lots : 0.1}
            onChange={(e) => setLotsText(e.target.value)} className="w-full" />
          <div className="mt-1 flex gap-1">
            {LOT_PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setLotsText(p.toFixed(2))} className="rounded border border-[#223052] px-2 py-1 text-[11px]">{p.toFixed(2)}</button>
            ))}
          </div>

          {/* margin */}
          <div className="flex justify-between py-2 text-[11px]">
            <span>Маржа ≈ {formatMoney(margin)} USD</span>
            <span>Вільно: {formatMoney(freeMargin)} USD</span>
          </div>

          {/* price */}
          {isLimit ? (
            <label className="block py-1">
              <span className="text-[11px]">{MOBILE_COPY.order.limitPrice}</span>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Price down" onClick={() => setField('limitPrice', (Number(limitPrice) - 10 ** -meta.priceDecimals).toFixed(meta.priceDecimals))} className="h-11 w-9 rounded border border-[#223052]">−</button>
                <input inputMode="decimal" aria-label={MOBILE_COPY.order.limitPrice} value={limitPrice}
                  onChange={(e) => setField('limitPrice', e.target.value.replace(/[^0-9.]/g, ''))}
                  className="m-num h-11 flex-1 rounded-[11px] border border-[#223052] bg-[#02040a]/55 px-3 text-sm" />
                <button type="button" aria-label="Price up" onClick={() => setField('limitPrice', (Number(limitPrice) + 10 ** -meta.priceDecimals).toFixed(meta.priceDecimals))} className="h-11 w-9 rounded border border-[#223052]">+</button>
              </div>
            </label>
          ) : (
            <div className="py-1 text-[11px]">{formatPrice(sym, safeEntry)}</div>
          )}

          {/* SL / TP */}
          <div className="grid grid-cols-2 gap-3 py-2">
            <label className="block rounded-[11px] border border-[#f97316] p-2">
              <span className="text-[11px] font-bold text-[#f97316]">{MOBILE_COPY.order.stopLoss}</span>
              <input inputMode="decimal" aria-label={MOBILE_COPY.order.stopLoss} value={stopLoss}
                onChange={(e) => setField('stopLoss', e.target.value.replace(/[^0-9.]/g, ''))}
                className="m-num mt-1 h-10 w-full rounded border border-[#223052] bg-[#02040a]/55 px-2 text-sm" />
              <span className="mt-1 block text-[10px] text-muted-foreground">{formatMoney(riskUsd)} USD</span>
            </label>
            <label className="block rounded-[11px] border border-[#22c55e] p-2">
              <span className="text-[11px] font-bold text-[#22c55e]">{MOBILE_COPY.order.takeProfit}</span>
              <input inputMode="decimal" aria-label={MOBILE_COPY.order.takeProfit} value={takeProfit}
                onChange={(e) => setField('takeProfit', e.target.value.replace(/[^0-9.]/g, ''))}
                className="m-num mt-1 h-10 w-full rounded border border-[#223052] bg-[#02040a]/55 px-2 text-sm" />
              <span className="mt-1 block text-[10px] text-muted-foreground">{formatMoney(rewardUsd)} USD</span>
            </label>
          </div>

          {/* big confirm */}
          <button type="button" disabled={confirmDisabled || busy} onClick={confirm}
            className={`m-confirm ${side === 'SELL' ? 'sell' : 'buy'} w-full`}>
            {confirmText || confirmLabel}
          </button>

          {/* order-type tabs */}
          <div
            ref={tabRowRef}
            className="mt-3 flex gap-1 overflow-x-auto pb-1"
            onPointerDown={onTabPointerDown}
            onPointerUp={onTabPointerUp}
            style={{ touchAction: 'pan-x' }}
          >
            {tabs.map((tab) => (
              <button key={tab} type="button" aria-pressed={activeTab === tab} onClick={() => selectTab(tab)}
                className={`whitespace-nowrap rounded-lg border px-3 py-2 text-[11px] ${activeTab === tab ? 'border-[#4388ff] text-[#4388ff]' : 'border-[#223052]'}`}>
                {tabLabel(tab)}
              </button>
            ))}
          </div>
        </div>
      )}

      <MobileSymbolPicker symbol={sym} />
    </div>
  )
}
