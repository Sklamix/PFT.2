import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ABUSE_RESET_MESSAGE, isAbuseFlagged } from '../lib/accounts/abuse-status'
import { resetDiscount } from '../lib/accounts/reset'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

/**
 * Fraud status is manual by design: an admin decision that never expires on its
 * own, unlike the automated risk flag which the cron clears after 30 clean days.
 */
test('only a manual date marks a trader as abusive', () => {
  assert.equal(isAbuseFlagged({ abuseFlaggedAt: new Date('2026-12-05T10:00:00Z') }), true)
  assert.equal(isAbuseFlagged({ abuseFlaggedAt: null }), false)
})

test('the reset discount refuses an abuse-flagged trader before any status math', () => {
  const account = {
    status: 'BREACHED_DAILY',
    breachReason: 'daily loss',
    frozenAt: new Date('2026-12-05T09:00:00Z'),
    updatedAt: new Date('2026-12-05T09:00:00Z'),
  }
  const now = new Date('2026-12-05T10:00:00Z')
  // Same account, same breach: eligible without the flag, refused with it.
  assert.equal(resetDiscount(account, now).eligible, true)
  const flagged = resetDiscount({ ...account, abuseFlagged: true }, now)
  assert.equal(flagged.eligible, false)
  assert.equal(flagged.discountPct, 0)
  assert.equal(flagged.reason, ABUSE_RESET_MESSAGE)
})

test('reset eligibility checks abuse before anything that could look available', () => {
  const source = read('lib/accounts/reset.ts')
  const abuse = source.indexOf('account.user.abuseFlaggedAt')
  assert.ok(abuse > 0, 'the check must exist')
  assert.ok(abuse < source.indexOf("account.status === 'FROZEN_STANDBY'"), 'before the frozen check')
  assert.ok(abuse < source.indexOf('account.user.archivedAt != null'), 'before the archive check')
  assert.match(source, /new ResetError\(ABUSE_RESET_MESSAGE, 'abuse'\)/)
})

test('payouts and checkout are blocked while the flag is set', () => {
  const payouts = read('lib/payouts/eligibility.ts')
  assert.match(payouts, /abuseFlaggedAt: true/)
  assert.ok(payouts.indexOf("code: 'ABUSE_HOLD'") < payouts.indexOf("code: 'RISK_REVIEW_HOLD'"))
  assert.match(read('app/api/payouts/route.ts'), /ABUSE_HOLD: 403/)

  const checkout = read('app/api/checkout/route.ts')
  assert.match(checkout, /abuseFlaggedAt: true/)
  assert.ok(checkout.indexOf('buyer?.abuseFlaggedAt') < checkout.indexOf('buyer?.riskFlaggedAt'))
})

test('only an admin can set it, and only with a reason', () => {
  const route = read('app/api/admin/users/[id]/abuse-flag/route.ts')
  assert.match(route, /session\.role !== 'ADMIN'/)
  assert.match(route, /reason\.length < 10/)
  assert.match(route, /setUserAbuseFlag/)

  const lib = read('lib/accounts/abuse-status.ts')
  assert.match(lib, /USER_ABUSE_FLAGGED/)
  assert.match(lib, /USER_ABUSE_FLAG_CLEARED/)
  // Nothing automated may write it: no cron, no rule engine import here.
  assert.ok(!lib.includes('risk-flags'))
})

test('the desk shows the status and can toggle it', () => {
  const table = read('components/admin/risk-table.tsx')
  assert.match(table, /row\.abuseFlagged/)
  assert.match(table, /Mark as fraud/)
  assert.match(table, /Clear fraud status/)
  assert.match(read('components/admin/admin-desk.tsx'), /\/abuse-flag/)
})

test('storage is additive and registered like every other migration', () => {
  assert.match(read('prisma/schema.prisma'), /abuseFlaggedAt DateTime\?/)
  assert.match(read('prisma/sql/user-abuse-flag.sql'), /ADD COLUMN IF NOT EXISTS "abuseFlaggedAt"/)
  assert.match(read('scripts/production-migration-executor.ts'), /file: 'user-abuse-flag\.sql'/)
  assert.match(read('scripts/bootstrap-production.cjs'), /'user-abuse-flag\.sql'/)
})
