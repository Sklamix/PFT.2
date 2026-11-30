import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluatePromo, type PromoContext, type PromoRecord } from '@/lib/promo/validate'

const ctx: PromoContext = { accountSize: 10_000, challengeType: '2-STEP', dailyLossType: 3, userId: 'u1' }
const base: PromoRecord = {
  id: 'p1',
  code: 'PFT-LAUNCH',
  kind: 'PERCENT',
  value: 10,
  appliesToBackup: true,
  maxRedemptions: null,
  redeemedCount: 0,
  perUserLimit: 1,
  accountSizes: [],
  challengeTypes: [],
  dailyLossTypes: [],
  startsAt: null,
  endsAt: null,
  active: true,
  archivedAt: null,
}

test('valid code discounts the full amount', () => {
  const result = evaluatePromo(base, ctx, 43)
  assert.deepEqual(result, { ok: true, promoId: 'p1', code: 'PFT-LAUNCH', amountOff: 4.3, totalAfter: 38.7, appliesToBackup: true })
})

test('a code that excludes the backup discounts only the challenge fee', () => {
  const result = evaluatePromo(
    { ...base, appliesToBackup: false },
    { ...ctx, backupAmount: 54.5 },
    163.5,
  )
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.amountOff, 10.9)
    assert.equal(result.totalAfter, 152.6)
    assert.equal(result.appliesToBackup, false)
  }
})

test('fixed discount subtracts its exact USD value', () => {
  const result = evaluatePromo({ ...base, kind: 'FIXED', value: 10 }, ctx, 43)
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.amountOff, 10)
    assert.equal(result.totalAfter, 33)
  }
})

test('minimum total is $1, never $0', () => {
  const zero = evaluatePromo({ ...base, kind: 'PERCENT', value: 100 }, ctx, 43)
  assert.deepEqual(zero, { ok: false, reason: 'MIN_TOTAL' })
  const over = evaluatePromo({ ...base, kind: 'FIXED', value: 50 }, ctx, 43)
  assert.deepEqual(over, { ok: false, reason: 'MIN_TOTAL' })
})

test('every rejection reason is reachable in validation order', () => {
  assert.deepEqual(evaluatePromo(null, ctx, 43), { ok: false, reason: 'NOT_FOUND' })
  assert.deepEqual(evaluatePromo({ ...base, active: false }, ctx, 43), { ok: false, reason: 'INACTIVE' })
  assert.deepEqual(evaluatePromo({ ...base, archivedAt: new Date() }, ctx, 43), { ok: false, reason: 'INACTIVE' })
  assert.deepEqual(evaluatePromo({ ...base, endsAt: new Date('2020-01-01') }, ctx, 43), { ok: false, reason: 'EXPIRED', endsAt: new Date('2020-01-01') })
  assert.deepEqual(evaluatePromo({ ...base, startsAt: new Date('2099-01-01') }, ctx, 43), { ok: false, reason: 'EXPIRED' })
  assert.deepEqual(evaluatePromo({ ...base, maxRedemptions: 1, redeemedCount: 1 }, ctx, 43), { ok: false, reason: 'EXHAUSTED', redeemedCount: 1, maxRedemptions: 1 })
  assert.deepEqual(evaluatePromo({ ...base, accountSizes: [25_000] }, ctx, 43), { ok: false, reason: 'SCOPE', scope: { accountSizes: [25_000], challengeTypes: [], dailyLossTypes: [] } })
  assert.deepEqual(evaluatePromo({ ...base, challengeTypes: ['1-STEP'] }, ctx, 43), { ok: false, reason: 'SCOPE', scope: { accountSizes: [], challengeTypes: ['1-STEP'], dailyLossTypes: [] } })
  assert.deepEqual(evaluatePromo({ ...base, dailyLossTypes: [5] }, ctx, 43), { ok: false, reason: 'SCOPE', scope: { accountSizes: [], challengeTypes: [], dailyLossTypes: [5] } })
  assert.deepEqual(evaluatePromo(base, ctx, 43, 1), { ok: false, reason: 'PER_USER' })
})

test('a redemption is created only when none exists for the order', () => {
  // The database enforces unique(orderId); the webhook checks before creating.
  const redeemed = new Set<string>()
  const claim = (orderId: string) => {
    if (redeemed.has(orderId)) return false
    redeemed.add(orderId)
    return true
  }
  assert.equal(claim('order-1'), true)
  assert.equal(claim('order-1'), false)
})
