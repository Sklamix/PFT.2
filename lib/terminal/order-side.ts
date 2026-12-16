/**
 * Package 3: limit orders self-resolve side and cannot cross the market.
 *
 * Market (Market order) is NOT affected; this applies only to `limit` mode.
 */

export type LimitSide = 'BUY' | 'SELL'

export type ResolvedLimit = { price: number; side: LimitSide }

function roundToStep(value: number, step: number): number {
  if (!Number.isFinite(step) || step <= 0) return value
  const snapped = Math.round(value / step) * step
  // Avoid floating-point dust (e.g. 1.1000000000000001).
  return Number(snapped.toFixed(Math.max(0, -Math.floor(Math.log10(step)) + 6)))
}

/**
 * Clamp a raw limit price so it can never cross the market, and infer side.
 *
 * - `price < ask`  → BUY LIMIT,  max `ask - step`
 * - `price > bid`  → SELL LIMIT, min `bid + step`
 * - exactly on market → cannot cross; clamped one step to the non-crossing side
 * - extremes → clamped to `ask - step` (BUY) / `bid + step` (SELL)
 * - `bid === ask` → clamped `ask - step` (BUY) / `bid + step` (SELL), no crossing
 */
export function resolveLimitOrder(price: number, bid: number, ask: number, step: number): ResolvedLimit {
  const safeStep = Number.isFinite(step) && step > 0 ? step : 0
  const safeBid = Number.isFinite(bid) ? bid : price
  const safeAsk = Number.isFinite(ask) ? ask : price

  // Which side of the market are we on?
  const mid = (safeBid + safeAsk) / 2
  const raw = Number.isFinite(price) ? price : mid

  let side: LimitSide
  if (raw < mid) side = 'BUY'
  else if (raw > mid) side = 'SELL'
  else side = raw < safeAsk ? 'BUY' : 'SELL' // exactly on market: prefer no-crossing side

  // Spec wording: strictly below ask => BUY; strictly above bid => SELL.
  if (raw < safeAsk) side = 'BUY'
  else if (raw > safeBid) side = 'SELL'

  let clamped: number
  if (side === 'BUY') {
    // Buy Limit lives below ask; can never reach/pierce ask.
    clamped = Math.min(raw, safeAsk - safeStep)
  } else {
    // Sell Limit lives above bid; can never reach/pierce bid.
    clamped = Math.max(raw, safeBid + safeStep)
  }

  // Guard against inverted/crossed books.
  if (safeAsk - safeStep < safeBid + safeStep) {
    // No room to avoid crossing; snap to the chosen side.
    clamped = side === 'BUY' ? safeAsk - safeStep : safeBid + safeStep
  }

  return { price: roundToStep(clamped, safeStep || 1e-9), side }
}

/** `clampLimitPrice(raw, bid, ask, step)` returns `{ price, side }`. */
export function clampLimitPrice(raw: number, bid: number, ask: number, step: number): ResolvedLimit {
  return resolveLimitOrder(raw, bid, ask, step)
}

/**
 * SL/TP validity for a given side + entry; returns re-seeded defaults when invalid.
 * SL below entry for BUY, above for SELL; TP inverse. `null`/0/empty → invalid.
 */
export function isStopTakeValid(
  side: LimitSide,
  entry: number,
  stopLoss: number | null,
  takeProfit: number | null,
): { stopLossValid: boolean; takeProfitValid: boolean } {
  const slOk =
    stopLoss != null && Number.isFinite(stopLoss) && stopLoss > 0
      ? side === 'BUY' ? stopLoss < entry : stopLoss > entry
      : false
  const tpOk =
    takeProfit != null && Number.isFinite(takeProfit) && takeProfit > 0
      ? side === 'BUY' ? takeProfit > entry : takeProfit < entry
      : false
  return { stopLossValid: slOk, takeProfitValid: tpOk }
}
