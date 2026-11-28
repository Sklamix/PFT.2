import test from 'node:test'
import assert from 'node:assert/strict'
import { buildBreachNotice, type BreachNotice } from '../lib/email/breach-notice'

const until = new Date('2026-11-30T12:00:00Z')

const base: BreachNotice = {
  to: 'trader@example.com',
  name: 'Trader',
  displayId: 'PFT-10K-1',
  label: 'Daily loss',
  reason: 'Daily loss limit reached',
  consequences: ['Trading on this account is closed.'],
  appealWindowDays: 7,
  accountId: 'account-1',
  resetDiscountPct: 20,
  resetDiscountUntil: until,
  reference: 'ref-1',
}

test('fresh breach email includes reset CTA and discount date', () => {
  const built = buildBreachNotice(base)
  assert.ok(built.cta)
  assert.equal(built.cta?.label, 'Reset account · 20% off')
  assert.ok(built.cta?.url.includes('/dashboard/accounts?reset=account-1'))
  assert.match(built.text, /20% breach discount applies until/)
  assert.match(built.html, /20%/)
})

test('expired discount email has no CTA or discount mention', () => {
  const built = buildBreachNotice({ ...base, resetDiscountPct: 0, resetDiscountUntil: null })
  assert.equal(built.cta, undefined)
  assert.doesNotMatch(built.text, /breach discount applies/)
})
