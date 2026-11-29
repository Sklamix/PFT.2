import test, { before, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Trading-password regressions (no database). Prisma is replaced by a small
 * in-memory credential store; hashing, generation and lockout are the real code.
 */

type Record = {
  id: string
  accountId: string
  passwordHash: string
  passwordVersion: number
  issuedAt: Date
  issuedById: string | null
  lastUsedAt: Date | null
  failedAttempts: number
  lockedUntil: Date | null
}

const records = new Map<string, Record>()
const prismaTarget = pathToFileURL(path.resolve(process.cwd(), 'scripts', '..', 'lib', 'prisma')).href

function makeRecord(data: Partial<Record> & { accountId: string; passwordHash: string }): Record {
  return {
    id: `cred-${data.accountId}`,
    passwordVersion: 1,
    issuedAt: new Date(),
    issuedById: null,
    lastUsedAt: null,
    failedAttempts: 0,
    lockedUntil: null,
    ...data,
  }
}

mock.module(prismaTarget, {
  exports: {
    prisma: {
      terminalCredential: {
        findUnique: async ({ where }: { where: { accountId: string } }) => {
          const record = records.get(where.accountId)
          return record ? { ...record } : null
        },
        create: async ({ data }: { data: Partial<Record> & { accountId: string; passwordHash: string } }) => {
          if (records.has(data.accountId)) throw Object.assign(new Error('unique'), { code: 'P2002' })
          const record = makeRecord(data)
          records.set(record.accountId, record)
          return record
        },
        upsert: async ({
          where,
          create,
          update,
        }: {
          where: { accountId: string }
          create: Partial<Record> & { accountId: string; passwordHash: string }
          update: Partial<Record> & { passwordVersion?: { increment: number } }
        }) => {
          const existing = records.get(where.accountId)
          if (!existing) {
            const record = makeRecord(create)
            records.set(record.accountId, record)
            return record
          }
          const { passwordVersion, ...rest } = update
          const record = {
            ...existing,
            ...rest,
            passwordVersion: passwordVersion ? existing.passwordVersion + passwordVersion.increment : existing.passwordVersion,
          }
          records.set(record.accountId, record)
          return record
        },
        update: async ({ where, data }: { where: { accountId: string }; data: Partial<Record> }) => {
          const existing = records.get(where.accountId)
          if (!existing) throw new Error('not found')
          const record = { ...existing, ...data }
          records.set(record.accountId, record)
          return record
        },
      },
    },
  },
})

type PasswordModule = typeof import('../lib/trader/terminal-password')
type RepoModule = typeof import('../lib/trader/terminal-password-repo')
let passwordModule: PasswordModule
let repoModule: RepoModule

before(async () => {
  passwordModule = await import('../lib/trader/terminal-password')
  repoModule = await import('../lib/trader/terminal-password-repo')
  ;({
    generateTerminalPassword,
    hashTerminalPassword,
    verifyTerminalPassword,
    nextFailureState,
    MAX_ATTEMPTS,
  } = passwordModule)
  ;({
    ensureTerminalCredential,
    rotateTerminalCredential,
    verifyTerminalCredential,
    hasTerminalCredential,
  } = repoModule)
  buildCredentialsEmail = (await import('../lib/email/account-credentials')).buildCredentialsEmail
})

let generateTerminalPassword: PasswordModule['generateTerminalPassword']
let hashTerminalPassword: PasswordModule['hashTerminalPassword']
let verifyTerminalPassword: PasswordModule['verifyTerminalPassword']
let nextFailureState: PasswordModule['nextFailureState']
let MAX_ATTEMPTS: PasswordModule['MAX_ATTEMPTS']
let ensureTerminalCredential: RepoModule['ensureTerminalCredential']
let rotateTerminalCredential: RepoModule['rotateTerminalCredential']
let verifyTerminalCredential: RepoModule['verifyTerminalCredential']
let hasTerminalCredential: RepoModule['hasTerminalCredential']
let buildCredentialsEmail: typeof import('../lib/email/account-credentials')['buildCredentialsEmail']

beforeEach(() => {
  records.clear()
})

test('generated password has 10 unambiguous characters', () => {
  const alphabet = /^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]{10}$/
  for (let i = 0; i < 200; i += 1) {
    assert.match(generateTerminalPassword(), alphabet)
  }
  assert.notEqual(generateTerminalPassword(), generateTerminalPassword())
})

test('scrypt hash roundtrips and rejects a different password', async () => {
  const password = generateTerminalPassword()
  const hash = await hashTerminalPassword(password)
  assert.match(hash, /^[0-9a-f]+:[0-9a-f]+$/)
  assert.equal(await verifyTerminalPassword(password, hash), true)
  assert.equal(await verifyTerminalPassword(`${password}x`, hash), false)
})

test('ensure is idempotent: second call returns null and keeps the hash', async () => {
  const first = await ensureTerminalCredential('account-1')
  assert.ok(first?.password)
  const hash = records.get('account-1')!.passwordHash
  assert.equal(await ensureTerminalCredential('account-1'), null)
  assert.equal(records.get('account-1')!.passwordHash, hash)
  assert.equal(await hasTerminalCredential('account-1'), true)
})

test('rotate invalidates the previous password and bumps the version', async () => {
  const first = await ensureTerminalCredential('account-1')
  const second = await rotateTerminalCredential('account-1', 'trader-1')
  assert.notEqual(second, first!.password)
  assert.equal(records.get('account-1')!.passwordVersion, 2)
  assert.equal(await verifyTerminalCredential('account-1', first!.password), 'invalid')
  assert.equal(await verifyTerminalCredential('account-1', second), 'ok')
})

test('five failures lock the credential; a success resets the counter', async () => {
  const issued = await ensureTerminalCredential('account-1')
  const password = issued!.password
  for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
    assert.equal(await verifyTerminalCredential('account-1', 'wrong-password'), 'invalid')
  }
  assert.equal(await verifyTerminalCredential('account-1', 'wrong-password'), 'locked')
  assert.equal(await verifyTerminalCredential('account-1', password), 'locked')

  // Simulate the lock expiring: the counter restarts from zero.
  records.set('account-1', { ...records.get('account-1')!, lockedUntil: new Date(Date.now() - 1_000) })
  assert.equal(await verifyTerminalCredential('account-1', password), 'ok')
  assert.equal(records.get('account-1')!.failedAttempts, 0)
  assert.equal(records.get('account-1')!.lockedUntil, null)
})

test('pure lockout transition caps attempts and opens a 15-minute window', () => {
  const now = 1_700_000_000_000
  const next = nextFailureState(MAX_ATTEMPTS - 1, now)
  assert.equal(next.locked, true)
  assert.equal(next.lockedUntil?.getTime(), now + 15 * 60_000)
  assert.equal(nextFailureState(0, now).locked, false)
})

test('missing credential is reported distinctly for the legacy fallback', async () => {
  assert.equal(await verifyTerminalCredential('unknown-account', 'anything'), 'missing')
  assert.equal(await hasTerminalCredential('unknown-account'), false)
})

function emailDetails(password: string | null): Parameters<typeof buildCredentialsEmail>[0] {
  return {
    plan: {
      planSize: 10_000,
      challengeType: 'one-step',
      drawdownMode: 'trailing',
      dailyLossType: 4,
      hasFrozenBackup: false,
    },
    primary: {
      id: 'account-1',
      displayId: 'PFT-10K-12345',
      mt5Login: '5189546534',
      mt5Server: 'PFT-Demo-Server',
      status: 'ACTIVE',
    },
    standby: null,
    providerOrderId: 'order-1',
    email: 'trader@example.com',
    fullName: 'Trader',
    access: { url: 'https://app.test/login', setPassword: false },
    trading: { primary: password, standby: null },
  }
}

test('credentials email shows the trading password once with the disclaimer', () => {
  const email = buildCredentialsEmail(emailDetails('Kf7mQ2pXaB'))
  assert.equal(email.text.split('Trading password:').length - 1, 1)
  assert.match(email.text, /Trading password: Kf7mQ2pXaB/)
  assert.match(email.text, /It is not your PFT account password/)
  assert.match(email.html, /Trading password/)
})

test('repeat delivery never invents a second password', () => {
  const email = buildCredentialsEmail(emailDetails(null))
  assert.match(email.text, /Trading password: from your previous email/)
  assert.doesNotMatch(email.text, /Trading password: [A-Za-z0-9]{10}/)
})
