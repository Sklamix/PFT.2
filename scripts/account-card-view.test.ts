import test from 'node:test'
import assert from 'node:assert/strict'
import { densityFor } from '../lib/dashboard/account-card-view'

test('density scales with the number of visible accounts', () => {
  assert.equal(densityFor(0), 'hero')
  assert.equal(densityFor(1), 'hero')
  assert.equal(densityFor(2), 'standard')
  assert.equal(densityFor(4), 'standard')
  assert.equal(densityFor(5), 'compact')
  assert.equal(densityFor(6), 'compact')
})
