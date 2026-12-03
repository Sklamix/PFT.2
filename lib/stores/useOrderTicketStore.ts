'use client'

import { create } from 'zustand'
import { getSymbol } from '@/lib/constants/symbols'
import type { OrderSide } from '@/lib/types/terminal'

export type OrderTicketType = 'market' | 'pending'
export type PendingTicketType = 'LIMIT' | 'STOP' | 'STOP_LIMIT'
export type TicketPriceField = 'limitPrice' | 'stopPrice' | 'stopLoss' | 'takeProfit'

type TicketState = {
  symbol: string
  orderType: OrderTicketType
  pendingType: PendingTicketType
  side: OrderSide
  limitPrice: string
  stopPrice: string
  stopLoss: string
  takeProfit: string
  /** Canonical order size in lots. Every calculation and the chart read this. */
  sizeLots: number
  /** Which field the trader typed into last; drives the other input's display. */
  sizeSource: 'lots' | 'usd'
  /** Raw lot text so the field does not fight the trader while typing. */
  lotsText: string
  /** Raw text of the USD margin budget. */
  marginBudget: string
  /** Show STOP / STOP-LIMIT in the order ticket. Synced with the trader's preferences. */
  advancedOrderTypes: boolean
  setOrderType: (type: OrderTicketType) => void
  setPendingType: (type: PendingTicketType) => void
  setSide: (side: OrderSide) => void
  setField: (field: TicketPriceField, value: string) => void
  setSizeLots: (lots: number, source: 'lots' | 'usd') => void
  setLotsText: (value: string) => void
  setMarginBudget: (value: string) => void
  setAdvancedOrderTypes: (value: boolean) => void
  /** Package 3: set side for a limit order; re-seed SL/TP if invalid for the new side. */
  applyLimitSide: (side: OrderSide, symbol: string, entry: number, type?: PendingTicketType) => void
  openPending: (symbol: string, side: OrderSide, entry: number, type?: PendingTicketType) => void
  /** Clears only the draft prices/type; size, side and symbol are preserved. */
  clearDraft: () => void
  resetForSymbol: (symbol: string) => void
}

function roundPrice(value: number, decimals: number) {
  const step = 10 ** -decimals
  return Number((Math.round(value / step) * step).toFixed(decimals))
}

/** Default preview levels around a pending entry; line dragging can adjust them afterwards. */
export function defaultPendingPrices(symbol: string, side: OrderSide, entry: number, type: PendingTicketType) {
  const meta = getSymbol(symbol)
  const price = Number.isFinite(entry) && entry > 0 ? entry : meta.mockBasePrice
  const point = 10 ** -meta.priceDecimals
  const offset =
    meta.category === 'forex'
      ? meta.pipSize * 10
      : meta.category === 'index'
        ? meta.pipSize * 10
        : Math.max(point * 20, price * 0.001)
  const risk =
    meta.category === 'forex'
      ? meta.pipSize * 8
      : meta.category === 'index'
        ? meta.pipSize * 20
        : Math.max(point * 20, price * 0.002)
  const direction = side === 'BUY' ? 1 : -1
  const stop = type === 'LIMIT' ? 0 : price + offset * direction
  const limit =
    type === 'STOP'
      ? stop
      : type === 'STOP_LIMIT'
        ? stop + offset * 0.5 * direction
        : price - offset * direction
  const entryPrice = type === 'STOP' ? stop : limit
  return {
    limitPrice: roundPrice(limit, meta.priceDecimals),
    stopPrice: type === 'LIMIT' ? 0 : roundPrice(stop, meta.priceDecimals),
    stopLoss: roundPrice(entryPrice - risk * direction, meta.priceDecimals),
    takeProfit: roundPrice(entryPrice + risk * 2 * direction, meta.priceDecimals),
  }
}

const storedAdvancedOrderTypes =
  typeof window !== 'undefined' && window.localStorage.getItem('pft:advancedOrderTypes') === 'true'

export const useOrderTicketStore = create<TicketState>((set, get) => ({
  symbol: '',
  orderType: 'market',
  pendingType: 'LIMIT',
  side: 'BUY',
  limitPrice: '',
  stopPrice: '',
  stopLoss: '',
  takeProfit: '',
  sizeLots: 0.1,
  sizeSource: 'lots',
  lotsText: '0.10',
  marginBudget: '500',
  advancedOrderTypes: storedAdvancedOrderTypes,

  setOrderType: (orderType) => set({ orderType }),
  setPendingType: (pendingType) => set({ pendingType }),
  setSide: (side) => set({ side }),
  setField: (field, value) => set({ [field]: value } as Pick<TicketState, TicketPriceField>),
  setSizeLots: (sizeLots, sizeSource) => set({
    sizeLots,
    sizeSource,
    lotsText: sizeSource === 'lots' ? sizeLots.toFixed(2) : get().lotsText,
  }),
  setLotsText: (lotsText) => {
    const parsed = Number(lotsText)
    set({
      lotsText,
      ...(Number.isFinite(parsed) ? { sizeLots: parsed, sizeSource: 'lots' as const } : {}),
    })
  },
  setMarginBudget: (marginBudget) => set({ marginBudget }),
  setAdvancedOrderTypes: (value) => {
    set({ advancedOrderTypes: value })
    try {
      window.localStorage.setItem('pft:advancedOrderTypes', String(value))
    } catch {
      // Storage unavailable; the choice still applies for this session.
    }
  },

  applyLimitSide: (side, symbol, entry, type = 'LIMIT') => {
    const cur = get()
    const decimals = getSymbol(symbol).priceDecimals
    const entryPrice = Number.isFinite(entry) && entry > 0 ? entry : getSymbol(symbol).mockBasePrice
    const slNum = cur.stopLoss.trim() === '' ? null : Number(cur.stopLoss)
    const tpNum = cur.takeProfit.trim() === '' ? null : Number(cur.takeProfit)
    const slOk = slNum != null && Number.isFinite(slNum) && slNum > 0 && (side === 'BUY' ? slNum < entryPrice : slNum > entryPrice)
    const tpOk = tpNum != null && Number.isFinite(tpNum) && tpNum > 0 && (side === 'BUY' ? tpNum > entryPrice : tpNum < entryPrice)
    const updates: Partial<TicketState> = { side }
    if (!slOk || !tpOk) {
      const defaults = defaultPendingPrices(symbol, side, entryPrice, type)
      if (!slOk) updates.stopLoss = defaults.stopLoss.toFixed(decimals)
      if (!tpOk) updates.takeProfit = defaults.takeProfit.toFixed(decimals)
    }
    set(updates)
  },

  openPending: (symbol, side, entry, type = 'LIMIT') => {
    const defaults = defaultPendingPrices(symbol, side, entry, type)
    set({
      symbol,
      orderType: 'pending',
      pendingType: type,
      side,
      limitPrice: defaults.limitPrice.toFixed(getSymbol(symbol).priceDecimals),
      stopPrice: defaults.stopPrice ? defaults.stopPrice.toFixed(getSymbol(symbol).priceDecimals) : '',
      stopLoss: defaults.stopLoss.toFixed(getSymbol(symbol).priceDecimals),
      takeProfit: defaults.takeProfit.toFixed(getSymbol(symbol).priceDecimals),
    })
  },

  clearDraft: () => set({
    limitPrice: '',
    stopPrice: '',
    stopLoss: '',
    takeProfit: '',
    orderType: 'market',
    pendingType: 'LIMIT',
  }),

  resetForSymbol: (symbol) => {
    // Explicit calls must always clear the draft, including for the same symbol.
    get().clearDraft()
    set({ symbol })
  },
}))
