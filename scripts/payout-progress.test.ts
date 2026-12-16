import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const source = (relative: string) => readFileSync(path.resolve(relative), 'utf8')

/**
 * The path-to-first-payout panel is a projection of the server gate, not a second rule set.
 * These assertions keep the projection, the read model and the UI from drifting apart.
 */
test('the progress builder imports the enforcement helpers instead of restating the rules', () => {
  const progress = source('lib/payouts/progress.ts')
  for (const helper of [
    'isProfitableDay',
    'exceedsConsistencyLimit',
    'groupPnl',
    'MIN_PROFITABLE_DAYS',
    'PROFITABLE_DAY_LABEL',
  ]) {
    assert.match(progress, new RegExp(`\\b${helper}\\b`), `progress.ts must use ${helper} from eligibility.ts`)
  }
  assert.ok(!/const PROFITABLE_DAY_RATE\s*=/.test(progress), 'rate must not be duplicated in the UI projection')
  assert.ok(!/const CONSISTENCY_LIMIT\s*=/.test(progress), 'consistency limit must not be duplicated')
})

test('both payout metrics in the projection use the entry-day calendar', () => {
  const progress = source('lib/payouts/progress.ts')
  assert.match(progress, /date: trade\.openedAt/)
  assert.ok(!/date: trade\.closedAt/.test(progress), 'close-date bucketing would split the calendar again')
})

test('the progress card publishes the 50% consistency limit', () => {
  const progress = source('lib/payouts/progress.ts')
  assert.match(progress, /Best day ≤50% of profit/)
  assert.match(progress, /50 \/ Math\.max\(consistencyPct, 1\)/)
})

test('every purchased account gets its own progress entry', () => {
  const readModel = source('lib/dashboard/payouts.ts')
  const panel = source('components/dashboard/payout-progress.tsx')

  assert.match(readModel, /progress: PayoutProgress\[\]/)
  // One entry per account, not only the funded ones (demo accounts have no payout path).
  assert.match(readModel, /const progress: PayoutProgress\[\] = payoutAccounts\.map/)
  assert.match(readModel, /return \{\s*payouts: payoutRows[\s\S]*?progress,\s*\}/)

  assert.match(panel, /entries\.map\(\(entry\) => \(\s*<AccountPayoutProgressCard/)

  // The card lives in Trading Accounts, expanded per account — not as one global panel.
  const accountsView = source('components/dashboard/accounts-view.tsx')
  assert.match(accountsView, /AccountPayoutProgressCard/)
  assert.match(accountsView, /payoutProgress\.find\(\(entry\) => entry\.accountId === account\.id\)/)
  assert.match(accountsView, /expanded && progress/)
  assert.match(source('lib/dashboard/accounts.ts'), /const \{ progress \} = await getPayoutsData\(userId\)/)

  // The client bundle must not pull in Prisma through a value import of the server module.
  assert.match(panel, /import type \{ PayoutProgress, ProgressStep, StepState \} from '@\/lib\/payouts\/progress'/)
  assert.ok(!/^import \{[^}]*\} from '@\/lib\/payouts\/progress'/m.test(panel))
})

test('the payout window starts at funding, not at the first trade on the account row', () => {
  const readModel = source('lib/dashboard/payouts.ts')
  assert.match(readModel, /action: \{ in: \[\.\.\.FUNDING_ACTIONS\] \}/)
  assert.match(readModel, /fundingTimeByAccount\.get\(account\.id\)/)
  assert.ok(!/firstTradeByAccount/.test(readModel), 'evaluation trades must not open the payout window')
})

test('the projection is read-only and never authorises a payout', () => {
  const readModel = source('lib/dashboard/payouts.ts')
  const panel = source('components/dashboard/payout-progress.tsx')
  assert.match(readModel, /getActivePayoutHold/)
  assert.ok(!/checkPayoutEligibility\s*\(/.test(panel), 'UI must not run the gate itself')
  assert.match(panel, /Conditions are checked against the same rules as the payout request/)
})
