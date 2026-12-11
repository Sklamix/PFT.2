import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const source = (relative: string) => readFileSync(path.resolve(relative), 'utf8')

/**
 * Rulebook v1.11: overnight holding during the week is allowed. There is no daily
 * cutoff, no close-only window and no overnight breach; the only automatic close is
 * the neutral Friday weekend close.
 */
test('no daily cutoff or close-only concept remains', () => {
  const cutoff = source('lib/trading/session-cutoff.ts')
  assert.ok(!/CLOSE_ONLY/.test(cutoff), 'close-only constant must be gone')
  assert.ok(!/isCloseOnlyForSymbol/.test(cutoff), 'close-only predicate must be gone')
  assert.match(cutoff, /LONDON_CLOSE_HOUR = 22/)
  assert.match(cutoff, /export function isWeekendCloseDue/)
  assert.match(cutoff, /export function shouldAutoCloseSymbol/)

  for (const file of ['app/api/trading/order/route.ts', 'app/api/trading/pending/route.ts']) {
    assert.ok(!/close-only/i.test(source(file)), `${file} still rejects orders in a close-only window`)
  }
})

test('the weekend close carries no penalty', () => {
  const overnight = source('lib/trading/overnight.ts')
  assert.match(overnight, /export async function enforceWeekendCutoff/)
  assert.match(overnight, /cancelPendingOrdersAtWeekendClose/)
  assert.ok(!/recordOvernightHolding/.test(overnight), 'weekend close must not record a violation')
  assert.ok(!/violation/i.test(overnight), 'weekend close must not return a violation')
  assert.ok(!/sendBreachNotice|voidTrade|PAYOUT_HOLD/.test(overnight), 'no annulment or hold from the close')

  const matrix = source('lib/rules/breach-matrix.ts')
  assert.ok(!/OVERNIGHT_FIRST|OVERNIGHT_SECOND/.test(matrix), 'overnight breach kinds must be removed')

  const enforcement = source('lib/rules/enforcement.ts')
  assert.ok(!/recordOvernightHolding/.test(enforcement))
  assert.ok(!/text\.includes\('overnight'\)/.test(enforcement))
})

test('published rules allow overnight holding and describe the neutral close', () => {
  const rulebook = source('docs/PFT-rulebook-v1.md')
  assert.match(rulebook, /У будні позицію можна тримати через ніч/)
  assert.match(rulebook, /не анулює прибуток/)
  assert.match(rulebook, /не створює breach/)
  assert.ok(!/Повторне порушення overnight\/weekend/.test(rulebook))

  const publicRulebook = source('lib/rules/public-rulebook.ts')
  assert.match(publicRulebook, /holding a position overnight during the week is allowed/)
  assert.match(publicRulebook, /does not remove profit, send a warning/)
  assert.ok(!/a repeated overnight or weekend violation/.test(publicRulebook))
})

test('the rulebook version covers this change', () => {
  const version = source('lib/rules/version.ts')
  assert.match(version, /export const RULES_VERSION = '1\.11'/)
  assert.match(version, /version: '1\.11'/)
  assert.match(version, /Overnight holding during the week is allowed/)
})
