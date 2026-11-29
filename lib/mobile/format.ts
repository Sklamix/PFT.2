import { getSymbol } from '@/lib/constants/symbols'

/** All mobile numbers are mono/tabular; callers add the font classes. */
export function formatPrice(symbol: string, value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '—'
  return value.toFixed(getSymbol(symbol).priceDecimals)
}

export function formatMoney(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '—'
  const sign = value < 0 ? '-' : ''
  return `${sign}$${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatPips(symbol: string, value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '—'
  const pips = value / getSymbol(symbol).pipSize
  return pips.toLocaleString('en-US', { maximumFractionDigits: 1 })
}

export function formatLots(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '—'
  return value.toFixed(2)
}

export function formatPercent(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}
