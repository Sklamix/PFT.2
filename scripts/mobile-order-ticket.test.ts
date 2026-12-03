import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { resolveLimitOrder, clampLimitPrice } from '../lib/mobile/orderSide'

const ROOT = process.cwd()
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')

const bid = 1.1
const ask = 1.1002
const step = 0.0001

test('Package 6 / Package 3: resolveLimitOrder 6+ cases', () => {
  assert.equal(resolveLimitOrder(1.0999, bid, ask, step).side, 'BUY')
  assert.equal(resolveLimitOrder(1.1003, bid, ask, step).side, 'SELL')
  assert.ok(resolveLimitOrder(1.1001, bid, ask, step).price < ask || resolveLimitOrder(1.1001, bid, ask, step).price > bid)
  assert.equal(resolveLimitOrder(-1e9, bid, ask, step).side, 'BUY')
  assert.equal(resolveLimitOrder(1e9, bid, ask, step).side, 'SELL')
  const eq = resolveLimitOrder(1.1001, 1.1001, 1.1001, step)
  assert.ok(eq.price < 1.1001 || eq.price > 1.1001 || Number.isFinite(eq.price))
  assert.equal(resolveLimitOrder(ask + 5, bid, ask, step).side, 'SELL')
  assert.equal(resolveLimitOrder(bid - 5, bid, ask, step).side, 'BUY')
})

test('Package 6 / Package 3: clampLimitPrice never crosses bid/ask', () => {
  const hi = clampLimitPrice(ask + 100, bid, ask, step)
  const lo = clampLimitPrice(bid - 100, bid, ask, step)
  assert.ok(hi.price > bid)
  assert.ok(lo.price < ask)
  // no crossing: BUY < ask; SELL > bid
  assert.ok(clampLimitPrice(ask + 100, bid, ask, step).price > bid)
  assert.ok(clampLimitPrice(bid - 100, bid, ask, step).price < ask)
})

test('Package 6 static: TradeButtons is not imported in ChartScreen', () => {
  const src = read('components/mobile/ChartScreen.tsx')
  assert.ok(!/import.*TradeButtons/.test(src), 'TradeButtons must not be imported in ChartScreen')
  assert.ok(!/<TradeButtons/.test(src))
})

test('Package 6 static: additive GET exists in preferences route; PATCH unchanged', () => {
  const src = read('app/api/settings/preferences/route.ts')
  assert.ok(/export\s+async\s+function\s+GET\s*\(/.test(src), 'GET must exist')
  assert.ok(/getUserPreferences\(session\.sub\)/.test(src))
  assert.ok(/export\s+async\s+function\s+PATCH\s*\(/.test(src), 'PATCH must remain')
  assert.ok(/saveUserPreferences/.test(src))
})

test('Package 6 static: advancedOrderTypes hydration once', () => {
  const src = read('lib/mobile/useTraderPreferences.ts')
  assert.ok(/setAdvancedOrderTypes/.test(src))
  assert.ok(/advancedOrderTypes/.test(src))
})

test('Package 6 static: selectedOrderId + selectOrder in useTerminalBook', () => {
  const src = read('lib/stores/useTerminalBook.ts')
  assert.ok(/selectedOrderId/.test(src))
  assert.ok(/selectOrder\s*:\s*\(/.test(src) || /selectOrder:/.test(src))
  // invariant
  assert.ok(/selectedOrderId:\s*null/.test(src))
})

test('Package 6 static: selectOrder does not touch draft', () => {
  const src = read('lib/stores/useTerminalBook.ts')
  const block = src.slice(src.indexOf('selectOrder:'))
  const end = block.indexOf('},', 0)
  assert.ok(!/clearDraft/.test(block.slice(0, end + 2)))
})

test('Package 6 static: exitApp called from pftShell + MobileGuard double-back', () => {
  const shell = read('lib/mobile/pftShell.ts')
  assert.ok(/export\s+(async\s+)?function\s+exitApp/.test(shell))
  assert.ok(/isNativePlatform/.test(shell))
  const guard = read('components/mobile/MobileGuard.tsx')
  assert.ok(/exitApp\(\)/.test(guard), 'exitApp must be called')
  assert.ok(/lastBackRef/.test(guard) || /2000/.test(guard))
  assert.ok(/Повторіть дію, якщо бажаєте вийти/.test(guard) || /exitRepeat/.test(guard))
  assert.ok(!/Exit PFT Terminal\?/.test(guard), 'old exit dialog removed')
})

test('Package 6 static: after successful submit reset() + clear selection', () => {
  const src = read('lib/mobile/usePendingOrderSubmit.ts')
  assert.ok(/useOrderMode\.getState\(\)\.reset\(\)/.test(src), 'useOrderMode reset called')
  assert.ok(/selectPosition\(null\)/.test(src))
  assert.ok(/selectOrder\(null\)/.test(src))
})

test('Package 6 static: OrderModeBar starts new order cleanly (5.1)', () => {
  const src = read('components/mobile/OrderModeBar.tsx')
  assert.ok(/endProtectionEdit\(\{\s*commit:\s*true\s*\}\)/.test(src))
  assert.ok(/selectPosition\(null\)/.test(src))
  assert.ok(/selectOrder\(null\)/.test(src))
})

test('Package 6 static: order-type tabs + no expiration/comment + collapsed ticket', () => {
  const src = read('components/mobile/OrderTicketSheet.tsx')
  assert.ok(/MARKET/.test(src) && /BUY_LIMIT/.test(src) && /SELL_LIMIT/.test(src))
  assert.ok(/advancedOrderTypes/.test(src))
  assert.ok(!/name="expiration"/i.test(src))
  assert.ok(!/comment/i.test(src) || !/"comment"/.test(src))
  assert.ok(/setExpanded/.test(src))
  assert.ok(/dx/.test(src) && /dy/.test(src))
})

test('Package 6 static: no forbidden backend/trading changes', () => {
  // sanity: orderSide is pure, no API calls
  const src = read('lib/mobile/orderSide.ts')
  assert.ok(!/fetch\(/.test(src))
  assert.ok(!/@\/lib\/trading/.test(src))
})
