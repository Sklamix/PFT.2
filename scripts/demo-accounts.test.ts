import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  availableDemoSizes,
  buildDemoPlan,
  demoPlansPayload,
  parseDemoAccountRequest,
} from '../lib/accounts/demo'
import { MAX_ACTIVE_DEMO_ACCOUNTS } from '../lib/accounts/limits'
import { resetDiscount } from '../lib/accounts/reset'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

/**
 * Demo accounts are full Challenge accounts on simulated funds: same tiers,
 * rules and progression to Funded, but free, capped separately from paid
 * allocation limits, and never payout-eligible.
 */

test('demo sizes are exactly the tiers currently on sale', () => {
  assert.deepEqual(availableDemoSizes(), [1_000, 3_000, 5_000, 10_000, 25_000])
})

test('demo plans payload is server-authored and carries the demo cap', () => {
  const plans = demoPlansPayload(1)
  assert.equal(plans.active, 1)
  assert.equal(plans.limit, MAX_ACTIVE_DEMO_ACCOUNTS)
  assert.deepEqual(plans.sizes.map((item) => item.size), availableDemoSizes())
  assert.deepEqual(plans.challengeTypes.map((item) => item.id), ['1-Step', '2-Step'])
  const oneStep = plans.challengeTypes[0]
  assert.equal(oneStep.profitTargetPct, 10)
  assert.equal(oneStep.dailyDrawdownPct, 4)
  assert.equal(oneStep.overallDrawdownPct, 6)
  assert.equal(oneStep.minTradingDays, 3)
  const twoStep = plans.challengeTypes[1]
  assert.equal(twoStep.profitTargetPct, 8)
  assert.equal(twoStep.phase2TargetPct, 5)
  assert.deepEqual(plans.drawdownModes.map((item) => item.id), ['trailing', 'static'])
})

test('demo request validation rejects unknown sizes, unavailable tiers and bad types', () => {
  assert.equal(parseDemoAccountRequest(null).ok, false)
  assert.equal(parseDemoAccountRequest([]).ok, false)
  assert.equal(parseDemoAccountRequest({ planSize: 2_000, challengeType: '1-Step' }).ok, false)
  // 50k+ is paused in the tier registry; demo must not bypass that.
  const unavailable = parseDemoAccountRequest({ planSize: 50_000, challengeType: '1-Step' })
  assert.equal(unavailable.ok, false)
  assert.match(unavailable.ok ? '' : unavailable.error, /unavailable/i)
  assert.equal(parseDemoAccountRequest({ planSize: 10_000, challengeType: '3-Step' }).ok, false)
  assert.equal(
    parseDemoAccountRequest({ planSize: 10_000, challengeType: '1-Step', drawdownMode: 'fixed' }).ok,
    false,
  )
})

test('demo request validation normalises valid input and defaults drawdown to trailing', () => {
  const parsed = parseDemoAccountRequest({ planSize: 10_000, challengeType: '1-Step' })
  assert.deepEqual(parsed, {
    ok: true,
    input: { planSize: 10_000, challengeType: '1-Step', drawdownMode: 'trailing' },
  })
  const twoStep = parseDemoAccountRequest({ planSize: 25_000, challengeType: 'two-step', drawdownMode: 'static' })
  assert.deepEqual(twoStep, {
    ok: true,
    input: { planSize: 25_000, challengeType: '2-Step', drawdownMode: 'static' },
  })
})

test('demo plan mirrors the paid Challenge rules with no backup add-on', () => {
  const oneStep = buildDemoPlan({ planSize: 5_000, challengeType: '1-Step', drawdownMode: 'trailing' })
  assert.deepEqual(oneStep, {
    planSize: 5_000,
    challengeType: 'one-step',
    drawdownMode: 'trailing',
    dailyLossType: 4,
    hasFrozenBackup: false,
  })
  const twoStep = buildDemoPlan({ planSize: 5_000, challengeType: '2-Step', drawdownMode: 'static' })
  assert.equal(twoStep.challengeType, 'two-step')
  assert.equal(twoStep.dailyLossType, 5)
  assert.equal(twoStep.hasFrozenBackup, false)
})

test('paid reset never applies to a demo account', () => {
  const account = {
    status: 'BREACHED_DAILY',
    breachReason: 'daily loss',
    frozenAt: new Date('2026-12-05T09:00:00Z'),
    updatedAt: new Date('2026-12-05T09:00:00Z'),
    isDemo: true,
  }
  const discount = resetDiscount(account, new Date('2026-12-05T10:00:00Z'))
  assert.equal(discount.eligible, false)
  assert.equal(discount.discountPct, 0)
})

test('demo storage is additive and registered like every other migration', () => {
  const schema = read('prisma/schema.prisma')
  const accountModel = schema.slice(schema.indexOf('model TradingAccount'), schema.indexOf('model RiskEquityBaseline'))
  assert.match(accountModel, /isDemo\s+Boolean\s+@default\(false\)/)
  assert.match(read('prisma/sql/demo-accounts.sql'), /ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false/)
  assert.match(read('scripts/production-migration-executor.ts'), /file: 'demo-accounts\.sql'/)
  assert.match(read('scripts/bootstrap-production.cjs'), /'demo-accounts\.sql'/)
})

test('demo creation is server-side, capped separately and skips paid allocation limits', () => {
  const limits = read('lib/accounts/limits.ts')
  assert.match(limits, /MAX_ACTIVE_DEMO_ACCOUNTS = 3/)
  const usage = limits.slice(limits.indexOf('export async function getAccountUsage'), limits.indexOf('export async function getActiveDemoAccountCount'))
  assert.match(usage, /isDemo: false/)
  assert.match(limits, /export async function getActiveDemoAccountCount/)

  const provisioning = read('lib/provisioning/challenge-account.ts')
  assert.match(provisioning, /getActiveDemoAccountCount\(tx, input\.userId\)/)
  assert.match(provisioning, /if \(isDemo\) \{/)
  assert.match(provisioning, /PFT-DEMO-/)
  assert.match(provisioning, /isDemo,/)

  const route = read('app/api/accounts/demo/route.ts')
  assert.match(route, /requireTrader\(\)/)
  assert.match(route, /parseDemoAccountRequest\(body\)/)
  assert.match(route, /isDemo: true/)
  assert.match(route, /getActiveDemoAccountCount\(prisma, session\.sub\)/)
})

test('demo passes become Funded without the real-money KYC gate', () => {
  const funding = read('lib/trading/funding.ts')
  assert.match(funding, /'kyc_approved' \| 'demo_pass'/)
  assert.match(funding, /if \(!account\.isDemo && account\.user\.kycStatus !== 'APPROVED'\) return null/)
  assert.match(funding, /isDemo: true/)

  const passing = read('lib/trading/passing.ts')
  assert.match(passing, /isDemo: true/)
  assert.match(passing, /trigger: 'demo_pass'/)
  assert.ok(passing.split("trigger: 'demo_pass'").length - 1 >= 2, 'both 1-Step and 2-Step pass branches fund demo accounts')
  assert.match(passing, /if \(!account\.isDemo && account\.user\.kycStatus !== 'APPROVED'\)/)
})

test('demo accounts can never request a payout', () => {
  const eligibility = read('lib/payouts/eligibility.ts')
  assert.match(eligibility, /\| 'DEMO_ACCOUNT'/)
  assert.match(eligibility, /isDemo: true/)
  const demoBlock = eligibility.indexOf("code: 'DEMO_ACCOUNT'")
  assert.ok(demoBlock > 0)
  assert.ok(demoBlock < eligibility.indexOf("code: 'KYC_REQUIRED'"), 'demo refusal comes before KYC/review checks')

  const route = read('app/api/payouts/route.ts')
  assert.match(route, /DEMO_ACCOUNT: 403/)
  assert.match(route, /if \(account\.isDemo\) return \{ error: 'DEMO_ACCOUNT' as const \}/)
  assert.match(route, /isDemo: false/)
})

test('demo accounts stay out of real-money KYC, certificates, public stats and risk desk', () => {
  const kyc = read('lib/kyc/state.ts')
  assert.match(kyc, /const real = accounts\.filter\(\(account\) => !account\.isDemo\)/)
  assert.match(read('lib/certificates/issue.ts'), /isDemo: false/)
  assert.match(read('lib/stats/public-stats.ts'), /where: \{ isDemo: false, OR: \[\{ phase: 'FUNDED' \}, \{ status: 'FUNDED' \}\] \}/)
  assert.match(read('lib/accounts/inactivity.ts'), /isDemo: false/)
  assert.match(read('lib/admin/repository.ts'), /isDemo: false/)
  assert.match(read('lib/dashboard/payouts.ts'), /const payoutAccounts = accounts\.filter\(\(account\) => !account\.isDemo\)/)
  assert.match(read('lib/trading/types.ts'), /isDemo: boolean/)
  assert.match(read('lib/dashboard/accounts.ts'), /isDemo: account\.isDemo/)
})
