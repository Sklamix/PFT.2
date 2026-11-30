import assert from 'node:assert/strict'
import test from 'node:test'
import { calculatePnlUsd, requiredMarginUsd } from '@/lib/constants/symbols'
import { orderSize } from '@/lib/trading/order-size'

const base = { symbol: 'EURUSD', price: 1.09004, leverage: 100, lots: 0 }

test('USD margin 1000 at EURUSD 1.09004 and 1:100 yields 0.91 lot', () => {
  const sizeLots = orderSize({ ...base, source: 'usd', marginUsd: 1000 })
  assert.equal(sizeLots, 0.91)
  assert.equal(sizeLots.toFixed(2), '0.91')
})

test('one orderSize feeds both the ticket P&L and the chart preview', () => {
  const sizeLots = orderSize({ ...base, source: 'usd', marginUsd: 1000 })
  // 94 price points (0.00094) on 0.91 lot: ~$85.5, not $9.4 (0.10 lot) and not $94.
  const pnl = calculatePnlUsd('EURUSD', 'BUY', sizeLots, 1.09004, 1.09098)
  assert.ok(Math.abs(pnl - 85.54) < 0.2, `unexpected P&L ${pnl}`)
  const margin = requiredMarginUsd('EURUSD', sizeLots, 1.09004, 100)
  assert.ok(Math.abs(margin - 991.94) < 0.2, `unexpected margin ${margin}`)
})

test('typed lots are normalized once to the broker step', () => {
  assert.equal(orderSize({ ...base, source: 'lots', lots: 0.9099999, marginUsd: 0 }), 0.91)
  assert.equal(orderSize({ ...base, source: 'lots', lots: 0.1, marginUsd: 0 }), 0.1)
})

test('invalid margin budgets fail closed to zero size', () => {
  assert.equal(orderSize({ ...base, source: 'usd', marginUsd: 0 }), 0)
  assert.equal(orderSize({ ...base, source: 'usd', marginUsd: Number.NaN }), 0)
})
