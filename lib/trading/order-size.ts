import { getSymbol, lotsForMarginUsd } from '@/lib/constants/symbols'

export type OrderSizeInput = {
  /** 'usd' converts the margin budget to lots; 'lots' uses the typed lot value. */
  source: 'lots' | 'usd'
  lots: number
  marginUsd: number
  symbol: string
  price: number
  leverage: number
}

/**
 * One canonical order-size calculation for the ticket, P&L preview and chart.
 * Broker step is 0.01 lot; normalize once so no 0.9099999 leaks into the UI.
 */
export function orderSize(input: OrderSizeInput): number {
  if (input.source === 'lots') return Number(input.lots.toFixed(2))
  const raw = lotsForMarginUsd(input.symbol, input.marginUsd, input.price, input.leverage)
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Number((Math.floor(raw * 100) / 100).toFixed(2))
}

export function symbolPriceDecimals(symbol: string): number {
  return getSymbol(symbol).priceDecimals
}
