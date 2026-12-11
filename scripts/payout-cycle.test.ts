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

test('gate and dashboard read model share the calendar helper', () => {
  for (const file of ['lib/payouts/eligibility.ts', 'lib/dashboard/payouts.ts']) {
    assert.match(source(file), /from ['"]@?\/?[^\n]*payouts\/cycle['"]|from '\.\/cycle'/)
  }
  const gate = source('lib/payouts/eligibility.ts')
  assert.match(gate, /payoutEligibleAt\(\{ reference: referenceTime, now, lastPayoutAt \}\)/)
  assert.match(gate, /payout window opens at 00:00 CET\/CEST on the next 7-day boundary/)
})

test('both counters are scoped to the current fixed 7-day block', () => {
  const gate = source('lib/payouts/eligibility.ts')
  assert.match(gate, /cycleWindowContaining\(referenceTime, now\)/)
  assert.match(gate, /openedAt: \{ gte: cycleStart, lt: window\.end \}/)
  assert.match(gate, /window\.start\.getTime\(\) > fundingTime\.getTime\(\)/)
  const readModel = source('lib/dashboard/payouts.ts')
  assert.match(readModel, /cycleWindowContaining\(anchor, now\)/)
  assert.match(readModel, /trade\.openedAt\.getTime\(\) >= window\.start\.getTime\(\)/)
  assert.match(readModel, /trade\.openedAt\.getTime\(\) < window\.end\.getTime\(\)/)
  assert.match(readModel, /payoutEligibleAt: eligibleAt/)
  const progress = source('lib/payouts/progress.ts')
  assert.match(progress, /payoutEligibleAt: number \| null/)
  assert.ok(!/nextPayoutAt/.test(progress))
})

test('the helper counts Berlin calendar dates and opens at local midnight', () => {
  const helper = source('lib/payouts/cycle.ts')
  assert.match(helper, /TIME_ZONE = 'Europe\/Berlin'/)
  assert.match(helper, /PAYOUT_CYCLE_DAYS = 7/)
  assert.match(helper, /localMidnight\(/)
  assert.match(helper, /cycleWindowContaining\(reference: Date, now: Date\): CycleWindow/)
  assert.match(helper, /payoutEligibleAt\(input: \{/)
  assert.match(helper, /if \(paidThisBlock\) return window\.end/)
  // The news window is a different rule and keeps its elapsed-time interval.
  assert.ok(!/NEWS_HOLD_MS/.test(helper))
})

test('published rules describe the midnight opening and the DST guarantee', () => {
  const internal = source('docs/PFT-rulebook-v1.md')
  assert.match(internal, /з 00:00 CET\/CEST 7-го календарного дня/)
  assert.match(internal, /не як 7×24 години/)
  assert.match(internal, /скидаються \*\*о 00:00 CET\/CEST 7-го дня\*\*/)
  const publicRulebook = source('lib/rules/public-rulebook.ts')
  assert.match(publicRulebook, /opens at 00:00 CET\/CEST on the 7th calendar day/)
  assert.match(publicRulebook, /daylight-saving change does not move the date/)
  assert.match(publicRulebook, /reset at 00:00 CET\/CEST on the 7th calendar day, even if no payout was made/)
})
