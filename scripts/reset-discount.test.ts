import test from 'node:test'
import assert from 'node:assert/strict'
import { resetDiscount } from '../lib/accounts/reset'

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
