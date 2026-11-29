import test, { after, before, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Terminal credential login regressions (no database).
 *
 * Prisma, the limiter, the trader password check and the risk/email helpers are
 * mocked; the resolver, validation, anti-enumeration and rate-limit ordering in
 * the route are the real code under test.
 */

const CORRECT_PASSWORD = 'correct-password'
const SESSION = { sub: 'user-1', email: 'trader@example.com', name: 'Trader', tokenVersion: 0 }

let accountRows: Array<{
  id: string
  userId: string
  mt5Server: string
  user: { email: string; role: string; archivedAt: Date | null }
}> = []
let riskContext: { lastLoginIp: string | null; failedLoginCount: number } | null = null
let credentialCheck: 'ok' | 'invalid' | 'locked' | 'missing' = 'missing'
let resolveCalls = 0
const limitCalls: number[] = []
let resolveAccountByLogin: (login: string, server: string) => Promise<unknown>
let postTerminalLogin: (request: Request) => Promise<Response>

function request(body: unknown, ip = '203.0.113.9') {
  return new Request('http://localhost:3100/api/auth/terminal-login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-vercel-forwarded-for': ip },
    body: JSON.stringify(body),
  })
}

/** Resolve against scripts/ so the specifier matches the app's relative imports. */
function mockLocal(specifier: string, options: { exports: Record<string, unknown> }) {
  const target = pathToFileURL(path.resolve(process.cwd(), 'scripts', specifier)).href
  mock.module(target, options)
}

before(async () => {
  process.env.DATABASE_URL = 'postgresql://test.invalid:5432/pft_dbtest'
  process.env.TRADER_SESSION_SECRET = 'test-trader-secret-0123456789'

  mockLocal('../lib/prisma', {
    exports: {
      prisma: {
        tradingAccount: {
          findMany: async (args: { where?: { mt5Login?: string } }) => {
            resolveCalls += 1
            return args?.where?.mt5Login === '5189546534' ? accountRows : []
          },
        },
        user: {
          update: async () => ({}),
          findUnique: async () => ({ name: 'Trader', tokenVersion: 0 }),
        },
      },
    },
  })
  mockLocal('../lib/trader/rate-limit', {
    exports: {
      isRateLimited: async (_key: string, limit: number) => {
        limitCalls.push(limit)
        const count = limitCalls.filter((value) => value === limit).length
        return count > limit
      },
      resetRateLimit: async () => undefined,
    },
  })
  mockLocal('../lib/trader/accounts', {
    exports: {
      authenticateTrader: async (email: string, password: string) =>
        email === SESSION.email && password === CORRECT_PASSWORD ? SESSION : null,
    },
  })
  mockLocal('../lib/trader/auth', {
    exports: {
      issueTraderSession: async (session: typeof SESSION) => ({ ...session, sessionId: 'test-session' }),
      applyTraderCookie: (response: Response) => {
        response.headers.set('x-test-trader-cookie', 'set')
        return response
      },
    },
  })
  mockLocal('../lib/trader/login-risk', {
    exports: {
      getLoginRiskContext: async () => riskContext,
      isLoginRisky: (input: { lastLoginIp: string | null; failedLoginCount: number }, ip: string) =>
        input.failedLoginCount > 1 || Boolean(input.lastLoginIp && input.lastLoginIp !== ip),
      recordFailedLogin: async () => undefined,
      recordSuccessfulLogin: async () => undefined,
    },
  })
  mockLocal('../lib/trader/email-codes', {
    exports: { issueStepUpEmailCode: async () => ({ ok: true }) },
  })
  mockLocal('../lib/trader/terminal-password-repo', {
    exports: { verifyTerminalCredential: async () => credentialCheck },
  })
  mockLocal('../lib/admin/activity', {
    exports: { recordActivity: async () => undefined },
  })

  resolveAccountByLogin = (await import('../lib/trader/login-by-account')).resolveAccountByLogin
  postTerminalLogin = (await import('../app/api/auth/terminal-login/route')).POST
})

beforeEach(() => {
  accountRows = [
    {
      id: 'account-1',
      userId: SESSION.sub,
      mt5Server: 'PFT-Live-Server',
      user: { email: SESSION.email, role: 'TRADER', archivedAt: null },
    },
  ]
  riskContext = null
  credentialCheck = 'missing'
  resolveCalls = 0
  limitCalls.length = 0
})

after(() => {
  mock.restoreAll()
})

test('resolves an account by trading login', async () => {
  const resolved = (await resolveAccountByLogin(' 5189546534 ', ' PFT-Live-Server ')) as Record<string, string>
  assert.deepEqual(resolved, {
    accountId: 'account-1',
    userId: 'user-1',
    email: SESSION.email,
    mt5Server: 'PFT-Live-Server',
  })
})

test('server comparison is case-insensitive and trimmed', async () => {
  const resolved = await resolveAccountByLogin('5189546534', 'pft-live-server')
  assert.equal((resolved as { accountId: string }).accountId, 'account-1')
})

test('mismatched server resolves to null', async () => {
  assert.equal(await resolveAccountByLogin('5189546534', 'PFT-Demo-Server'), null)
})

test('archived traders resolve to null', async () => {
  accountRows[0].user.archivedAt = new Date()
  assert.equal(await resolveAccountByLogin('5189546534', 'PFT-Live-Server'), null)
})

test('a login shared by different users fails closed', async () => {
  const warn = mock.method(console, 'warn', () => undefined)
  accountRows.push({
    id: 'account-2',
    userId: 'user-2',
    mt5Server: 'PFT-Live-Server',
    user: { email: 'other@example.com', role: 'TRADER', archivedAt: null },
  })
  assert.equal(await resolveAccountByLogin('5189546534', 'PFT-Live-Server'), null)
  assert.equal(warn.mock.calls.length, 1)
  warn.mock.restore()
})

test('route returns the same 401 for unknown login, wrong server and wrong password', async () => {
  const responses = await Promise.all([
    postTerminalLogin(request({ login: 'unknown', server: 'PFT-Live-Server', password: CORRECT_PASSWORD })),
    postTerminalLogin(request({ login: '5189546534', server: 'PFT-Demo-Server', password: CORRECT_PASSWORD })),
    postTerminalLogin(request({ login: '5189546534', server: 'PFT-Live-Server', password: 'wrong' })),
  ])
  const bodies = await Promise.all(responses.map((response) => response.json()))
  for (const [index, response] of responses.entries()) {
    assert.equal(response.status, 401)
    assert.deepEqual(bodies[index], { error: 'Invalid login, server or password.' })
  }
})

test('11th attempt from the same login is rate limited before resolution', async () => {
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const response = await postTerminalLogin(
      request({ login: '5189546534', server: 'PFT-Live-Server', password: 'wrong' }),
    )
    assert.equal(response.status, 401)
  }
  const callsBefore = resolveCalls
  const response = await postTerminalLogin(
    request({ login: '5189546534', server: 'PFT-Live-Server', password: CORRECT_PASSWORD }),
  )
  assert.equal(response.status, 429)
  assert.deepEqual(await response.json(), { error: 'Too many attempts. Try again in a few minutes.' })
  assert.equal(resolveCalls, callsBefore, 'the limiter must run before account resolution')
})

test('successful login returns the account id and sets the trader cookie', async () => {
  const response = await postTerminalLogin(
    request({ login: '5189546534', server: 'PFT-Live-Server', password: CORRECT_PASSWORD }),
  )
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-test-trader-cookie'), 'set')
  const body = (await response.json()) as { trader: { sub: string }; accountId: string }
  assert.equal(body.trader.sub, SESSION.sub)
  assert.equal(body.accountId, 'account-1')
})

test('trading password signs in without the PFT account password', async () => {
  credentialCheck = 'ok'
  const response = await postTerminalLogin(
    request({ login: '5189546534', server: 'PFT-Live-Server', password: 'Kf7mQ2pXaB' }),
  )
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-test-trader-cookie'), 'set')
  const body = (await response.json()) as { accountId: string }
  assert.equal(body.accountId, 'account-1')
})

test('PFT account password is refused when a trading credential exists', async () => {
  credentialCheck = 'invalid'
  const response = await postTerminalLogin(
    request({ login: '5189546534', server: 'PFT-Live-Server', password: CORRECT_PASSWORD }),
  )
  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: 'Invalid login, server or password.' })
})

test('locked trading credential returns the shared rate-limit message', async () => {
  credentialCheck = 'locked'
  const response = await postTerminalLogin(
    request({ login: '5189546534', server: 'PFT-Live-Server', password: 'Kf7mQ2pXaB' }),
  )
  assert.equal(response.status, 429)
  assert.deepEqual(await response.json(), { error: 'Too many attempts. Try again in a few minutes.' })
})

test('risky login returns stepUp without a session', async () => {
  riskContext = { lastLoginIp: '198.51.100.1', failedLoginCount: 0 }
  const response = await postTerminalLogin(
    request({ login: '5189546534', server: 'PFT-Live-Server', password: CORRECT_PASSWORD }),
  )
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    stepUp: true,
    email: SESSION.email,
    accountId: 'account-1',
  })
  assert.equal(response.headers.get('x-test-trader-cookie'), null)
})
