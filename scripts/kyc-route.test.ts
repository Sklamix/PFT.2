import test, { after, before, mock } from 'node:test'
import assert from 'node:assert/strict'
import type { PrismaClient } from '@prisma/client'
import { TRADER_COOKIE } from '../lib/trader/constants'
import { beginTestPrismaInjection, endTestPrismaInjection } from './test-prisma-injection'

/**
 * Route-level checks without a database or a real Didit session.
 * `next/headers` is replaced with a single signed trader cookie, and the app's
 * TEST-only Prisma injection points every query at an in-memory fake.
 */

const UNAVAILABLE =
  'Identity verification is temporarily unavailable. Our team has been notified — please try again later.'

type FakeState = {
  accounts: Array<{ phase: string; status: string }>
  updates: number
}

const fakeState: FakeState = { accounts: [], updates: 0 }
const traderUser = {
  id: 'user-1',
  name: 'Trader',
  email: 'trader@example.test',
  kycStatus: 'NOT_STARTED',
  kycSessionId: null,
  kycVerifiedAt: null,
  kycNote: null,
  kycUpdatedAt: null,
  challengeStatus: 'PASSED',
  role: 'TRADER',
  tokenVersion: 0,
  activeSessionId: 'session-1',
  archivedAt: null,
}

let cookie = ''
let POST!: (request: Request) => Promise<Response>
let signTraderSession!: typeof import('../lib/trader/auth').signTraderSession

function resolvedChallengeStatus() {
  const accounts = fakeState.accounts
  if (accounts.some((a) => a.phase === 'FUNDED' || a.status === 'FUNDED' || a.status === 'PASSED')) return 'PASSED'
  if (accounts.some((a) => ['BREACHED', 'BREACHED_DAILY', 'BREACHED_MAX'].includes(a.status))) return 'FAILED'
  return 'IN_PROGRESS'
}

const fakePrisma = {
  user: {
    findUnique: async () => ({ ...traderUser, challengeStatus: resolvedChallengeStatus() }),
    update: async ({ data }: { data: Record<string, unknown> }) => {
      fakeState.updates += 1
      return { ...traderUser, ...data }
    },
  },
  tradingAccount: { findMany: async () => fakeState.accounts.map((account) => ({ ...account })) },
  auditLog: { create: async () => ({}) },
} as unknown as PrismaClient

let previousDatabaseUrl: string | undefined

before(async () => {
  // syncChallengeStatus only re-derives when a database is configured; the fake
  // client answers every query, so this URL is never opened.
  previousDatabaseUrl = process.env.DATABASE_URL
  process.env.DATABASE_URL = 'postgresql://fake@localhost/fake'
  beginTestPrismaInjection(fakePrisma)
  mock.module('next/headers', {
    namedExports: {
      cookies: async () => ({
        get: (name: string) => (name === TRADER_COOKIE && cookie ? { name, value: cookie } : undefined),
        set: () => undefined,
        delete: () => undefined,
      }),
      headers: async () => new Headers(),
    },
  })
  const auth = await import('../lib/trader/auth')
  signTraderSession = auth.signTraderSession
  cookie = signTraderSession({
    sub: traderUser.id,
    email: traderUser.email,
    name: traderUser.name,
    tokenVersion: 0,
    sessionId: 'session-1',
  })
  const route = await import('../app/api/kyc/session/route')
  POST = route.POST
})

after(() => {
  mock.restoreAll()
  endTestPrismaInjection()
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = previousDatabaseUrl
})

function setAccounts(accounts: FakeState['accounts']) {
  fakeState.accounts = accounts
  fakeState.updates = 0
}

function post() {
  return POST(new Request('http://localhost/api/kyc/session', { method: 'POST' }))
}

function withEnv(values: Record<string, string | undefined>, run: () => Promise<void>): Promise<void> {
  const names = [...Object.keys(values), 'DIDIT_API_KEY', 'DIDIT_WORKFLOW_ID']
  const previous: Record<string, string | undefined> = {}
  for (const name of names) previous[name] = process.env[name]
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  return run().finally(() => {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name]
      else process.env[name] = previous[name]
    }
  })
}

test('POST /api/kyc/session rejects a passed-but-not-funded account with 403', async () => {
  setAccounts([{ phase: 'PHASE_1', status: 'PASSED' }])
  let fetchCalled = false
  const originalFetch = globalThis.fetch
  globalThis.fetch = (async () => {
    fetchCalled = true
    throw new Error('must not be called')
  }) as typeof fetch
  try {
    const response = await post()
    assert.equal(response.status, 403)
    assert.deepEqual(await response.json(), { error: 'KYC is available only for funded accounts.' })
    assert.equal(fetchCalled, false)
    assert.equal(fakeState.updates, 0, 'kycStatus must stay NOT_STARTED')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('POST /api/kyc/session maps Didit credits failure to 503 and writes no PENDING state', async () => {
  await withEnv(
    { DIDIT_API_KEY: 'pft-test-key-not-real', DIDIT_WORKFLOW_ID: '00000000-0000-0000-0000-000000000000' },
    async () => {
      setAccounts([{ phase: 'FUNDED', status: 'PASSED' }])
      const detail = "You don't have enough credits to perform this request. Please top up at https://business.didit.me"
      const originalFetch = globalThis.fetch
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ detail }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch
      const logged: unknown[] = []
      const originalError = console.error
      console.error = (...args: unknown[]) => {
        logged.push(args)
      }
      try {
        const response = await post()
        assert.equal(response.status, 503)
        assert.deepEqual(await response.json(), { error: UNAVAILABLE })
        assert.equal(fakeState.updates, 0, 'kycStatus must stay NOT_STARTED')
        assert.ok(
          JSON.stringify(logged).includes('DIDIT_NO_CREDITS') && JSON.stringify(logged).includes(detail),
          'server log must carry the code and the raw Didit body',
        )
      } finally {
        console.error = originalError
        globalThis.fetch = originalFetch
      }
    },
  )
})
