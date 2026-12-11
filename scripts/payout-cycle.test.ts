import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const source = (relative: string) => readFileSync(path.resolve(relative), 'utf8')

/**
 * The rulebook promises 7 calendar days. A 7 * 24h interval drifted by an hour at every
 * CET/CEST transition, so all three callers must go through the same calendar helper.
 */
test('no payout caller computes 7 times 24 hours itself', () => {
  for (const file of [
    'lib/payouts/eligibility.ts',
    'lib/payouts/progress.ts',
    'lib/dashboard/payouts.ts',
  ]) {
    const text = source(file)
    assert.ok(!/PAYOUT_INTERVAL_MS/.test(text), `${file} still has a 7x24 payout interval constant`)
  }
})

test('gate, progress card and dashboard read model share the calendar helper', () => {
  for (const file of [
    'lib/payouts/eligibility.ts',
    'lib/payouts/progress.ts',
    'lib/dashboard/payouts.ts',
  ]) {
    assert.match(source(file), /from ['"]@?\/?[^\n]*payouts\/cycle['"]|from '\.\/cycle'/)
  }
  const gate = source('lib/payouts/eligibility.ts')
  assert.match(gate, /isPayoutWindowOpen\(referenceTime, now\)/)
  assert.match(gate, /7th calendar day after the first trade or the previous payout/)
})

test('the helper counts Berlin calendar dates and opens at local midnight', () => {
  const helper = source('lib/payouts/cycle.ts')
  assert.match(helper, /TIME_ZONE = 'Europe\/Berlin'/)
  assert.match(helper, /PAYOUT_CYCLE_DAYS = 7/)
  assert.match(helper, /localMidnight\(/)
  assert.match(helper, /isPayoutWindowOpen\(reference: Date, now: Date\): boolean/)
  // The news window is a different rule and keeps its elapsed-time interval.
  assert.ok(!/NEWS_HOLD_MS/.test(helper))
})

test('published rules describe the midnight opening and the DST guarantee', () => {
  const internal = source('docs/PFT-rulebook-v1.md')
  assert.match(internal, /з 00:00 CET\/CEST 7-го календарного дня/)
  assert.match(internal, /не як 7×24 години/)
  const publicRulebook = source('lib/rules/public-rulebook.ts')
  assert.match(publicRulebook, /opens at 00:00 CET\/CEST on the 7th calendar day/)
  assert.match(publicRulebook, /daylight-saving change does not move the date/)
})
