import test from 'node:test'
import assert from 'node:assert/strict'
import { ResetError, resetDiscount } from '../lib/accounts/reset'
import { resolveBasePriceFromRow } from '@/lib/pricing/base-price'

const H = 60 * 60 * 1000
const now = new Date('2026-11-28T12:00:00Z')

const account = (overrides: Partial<Parameters<typeof resetDiscount>[0]> = {}) => ({
  status: 'BREACHED_DAILY',
  breachReason: null,
  frozenAt: new Date(now.getTime() - 47 * H),
  updatedAt: new Date(now.getTime() - 47 * H),
  ...overrides,
})

test('47-hour breach keeps the 20% discount', () => {
  const result = resetDiscount(account(), now)
  assert.equal(result.discountPct, 20)
  assert.ok(result.discountValidUntil != null)
})

test('49-hour breach has no discount', () => {
  const result = resetDiscount(account({ frozenAt: new Date(now.getTime() - 49 * H) }), now)
  assert.equal(result.discountPct, 0)
  assert.equal(result.discountValidUntil, null)
})

test('abuse breach is not eligible and has no discount', () => {
  const result = resetDiscount(account({ breachReason: 'fraud detected' }), now)
  assert.equal(result.eligible, false)
  assert.equal(result.discountPct, 0)
})

const plan = (accountSize: number, dailyLossType: 3 | 4 | 5 = 3) => ({
  accountSize,
  challengeType: '2-STEP' as const,
  dailyLossType,
})

test('pricing row exists: reset uses the price the trader actually paid', () => {
  assert.equal(resolveBasePriceFromRow(43, plan(10_000)), 43)
  assert.equal(resolveBasePriceFromRow(109, plan(25_000)), 109)
  assert.equal(Math.round(43 * 0.8 * 100) / 100, 34.40)
  assert.equal(Math.round(109 * 0.8 * 100) / 100, 87.20)
})

test('pricing row missing: canonical fallback keeps reset available', () => {
  assert.equal(resolveBasePriceFromRow(null, plan(10_000)), 43)
  assert.equal(resolveBasePriceFromRow(null, plan(25_000)), 109)
})

test('pricing row missing and no canonical price: fail closed with provisioning', () => {
  assert.throws(
    () => resolveBasePriceFromRow(null, plan(200_000)),
    (error: unknown) => error instanceof ResetError && error.code === 'provisioning',
  )
})

test('static drawdown premium is preserved', () => {
  assert.equal(resolveBasePriceFromRow(43, { ...plan(10_000), drawdownMode: 'static' }), 49)
})
