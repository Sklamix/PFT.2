import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BACKUP_EXCLUSION_NOTE,
  promoAppliedNote,
  promoRejectionMessage,
  type PromoCheckoutContext,
  type PromoRejectionState,
} from '@/lib/promo/messages'

const context: PromoCheckoutContext = {
  accountSize: 10_000,
  challengeType: '2-STEP',
  dailyLossType: 3,
}

const rejected = (patch: Partial<PromoRejectionState>): PromoRejectionState => ({
  reason: 'SCOPE',
  message: 'Not valid for this account size or evaluation type.',
  ...patch,
})

test('scope message names the plans the code actually allows', () => {
  assert.equal(
    promoRejectionMessage(
      rejected({ scope: { accountSizes: [], challengeTypes: ['2-STEP'], dailyLossTypes: [] } }),
      { ...context, challengeType: '1-STEP' },
    ),
    'Valid for 2-Step evaluations only.',
  )
  assert.equal(
    promoRejectionMessage(
      rejected({ scope: { accountSizes: [], challengeTypes: ['1-STEP'], dailyLossTypes: [] } }),
      context,
    ),
    'Valid for 1-Step evaluations only.',
  )
  assert.equal(
    promoRejectionMessage(
      rejected({ scope: { accountSizes: [], challengeTypes: [], dailyLossTypes: [5] } }),
      context,
    ),
    'Valid only for the 5% daily-loss plan.',
  )
  assert.equal(
    promoRejectionMessage(
      rejected({ scope: { accountSizes: [], challengeTypes: [], dailyLossTypes: [3, 5] } }),
      { ...context, dailyLossType: 4 },
    ),
    'Valid only for the 3% and 5% daily-loss plan.',
  )
})

test('scope message lists the allowed account sizes', () => {
  assert.equal(
    promoRejectionMessage(
      rejected({ scope: { accountSizes: [25_000, 50_000], challengeTypes: [], dailyLossTypes: [] } }),
      context,
    ),
    'Valid only for $25k and $50k accounts — your plan is $10k.',
  )
})

test('other reasons stay specific and never fall back to the generic string', () => {
  assert.equal(
    promoRejectionMessage(rejected({ reason: 'EXPIRED', endsAt: '2026-11-30T00:00:00.000Z' }), context),
    'This code expired on 30 Nov 2026.',
  )
  assert.equal(
    promoRejectionMessage(rejected({ reason: 'EXHAUSTED', redeemedCount: 5, maxRedemptions: 5 }), context),
    'This code has reached its limit (5/5).',
  )
  assert.equal(
    promoRejectionMessage(rejected({ reason: 'PER_USER' }), context),
    'You have already used this code.',
  )
})

test('backup exclusion is announced only when both sides apply', () => {
  assert.equal(promoAppliedNote(true, true), null)
  assert.equal(promoAppliedNote(false, false), null)
  assert.equal(promoAppliedNote(false, true), BACKUP_EXCLUSION_NOTE)
})
