import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluatePromo, resolveBuyerId, type PromoRecord } from '@/lib/promo/validate'
import { isPaidOrderStatus } from '@/lib/promo/stats'
import { priceFromPricingRow } from '@/lib/pricing/preview-price'

const promo: PromoRecord = {
  id: 'p1',
  code: 'PFT-ONCE',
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
const ctx = { accountSize: 10_000, challengeType: '2-STEP' as const, dailyLossType: 3 as const }

test('guest checkout resolves the buyer by email before validation (7.1)', async () => {
  const buyerId = await resolveBuyerId(undefined, '  Trader@Example.com ', async (email) => {
    assert.equal(email, 'trader@example.com')
    return 'user-1'
  })
  assert.equal(buyerId, 'user-1')
  assert.deepEqual(evaluatePromo(promo, { ...ctx, userId: buyerId }, 43, 1), { ok: false, reason: 'PER_USER' })
})

test('a signed-in buyer keeps their session id (7.1)', async () => {
  const buyerId = await resolveBuyerId('session-user', 'trader@example.com', async () => {
    throw new Error('should not be called')
  })
  assert.equal(buyerId, 'session-user')
})

test('stats count only paid orders (7.2)', () => {
  assert.equal(isPaidOrderStatus('PAID'), true)
  for (const status of ['PENDING', 'FAILED', 'EXPIRED', 'CANCELLED', 'REFUNDED']) {
    assert.equal(isPaidOrderStatus(status), false)
  }
})

test('preview reads the DB row and fails closed without it (7.3)', () => {
  assert.equal(priceFromPricingRow(43), 43)
  assert.equal(priceFromPricingRow(null), null)
  assert.equal(priceFromPricingRow(Number.NaN), null)
})
