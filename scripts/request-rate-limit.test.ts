import assert from 'node:assert/strict'
import test from 'node:test'

import { enforceRequestRateLimit } from '../lib/security/request-rate-limit'

test('admits up to the limit, then returns 429 with Retry-After', async () => {
  const key = `test:${Date.now()}:${Math.random()}`
  const input = { key, limit: 10, windowMs: 60_000 }

  for (let index = 0; index < 10; index += 1) {
    assert.equal(await enforceRequestRateLimit(input), null, `request ${index + 1} should pass`)
  }

  const blocked = await enforceRequestRateLimit(input)
  assert.ok(blocked, 'the 11th request must be blocked')
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers.get('retry-after')) >= 1)
})

test('fails open when the durable store is unavailable', async () => {
  const env = process.env as unknown as Record<string, string | undefined>
  const previousEnv = env.NODE_ENV
  const previousDatabaseUrl = env.DATABASE_URL
  env.NODE_ENV = 'production'
  delete env.DATABASE_URL
  try {
    const key = `test:fail-open:${Date.now()}`
    assert.equal(
      await enforceRequestRateLimit({ key, limit: 1, windowMs: 60_000 }),
      null,
      'an unavailable store must not take the trading terminal down',
    )
  } finally {
    env.NODE_ENV = previousEnv
    if (previousDatabaseUrl === undefined) delete env.DATABASE_URL
    else env.DATABASE_URL = previousDatabaseUrl
  }
})
