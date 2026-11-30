import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import type { PrismaClient } from '@prisma/client'
import {
  ensureTerminalCredential,
  revealTerminalPassword,
  rotateTerminalCredential,
  verifyTerminalCredential,
} from '@/lib/trader/terminal-password-repo'

type Row = Record<string, unknown> & { accountId: string; passwordHash: string; passwordCipher: string | null }

class FakeCredentialDb {
  rows = new Map<string, Row>()
  terminalCredential = {
    findUnique: async ({ where }: { where: { accountId: string } }) => this.rows.get(where.accountId) ?? null,
    create: async ({ data }: { data: Row }) => {
      if (this.rows.has(data.accountId)) {
        const error = Object.assign(new Error('duplicate'), { code: 'P2002' })
        throw error
      }
      this.rows.set(data.accountId, data)
      return data
    },
    upsert: async ({ create, update }: { create: Row; update: Record<string, unknown> }) => {
      const existing = this.rows.get(create.accountId)
      const row = { ...(existing ?? create), ...(existing ? update : {}) } as Row
      this.rows.set(row.accountId, row)
      return row
    },
    update: async ({ where, data }: { where: { accountId: string }; data: Record<string, unknown> }) => {
      const row = { ...this.rows.get(where.accountId), ...data } as Row
      this.rows.set(where.accountId, row)
      return row
    },
  }
  asDb() {
    return this as unknown as Pick<PrismaClient, 'terminalCredential'>
  }
}

const KEY = randomBytes(32).toString('base64')
const ENV = 'TERMINAL_SECRET_KEY'

function withKey<T>(value: string | undefined, run: () => Promise<T>): Promise<T> {
  const previous = process.env[ENV]
  if (value === undefined) delete process.env[ENV]
  else process.env[ENV] = value
  return run().finally(() => {
    if (previous === undefined) delete process.env[ENV]
    else process.env[ENV] = previous
  })
}

test('ensure stores a cipher and the hash still verifies', async () => {
  await withKey(KEY, async () => {
    const db = new FakeCredentialDb()
    const issued = await ensureTerminalCredential('acc-1', db.asDb())
    assert.ok(issued)
    const row = db.rows.get('acc-1')!
    assert.ok(row.passwordCipher && row.passwordCipher.startsWith('v1:'))
    assert.equal(await verifyTerminalCredential('acc-1', issued.password, db.asDb()), 'ok')
    const reveal = await revealTerminalPassword('acc-1', db.asDb())
    assert.deepEqual(reveal, { available: true, password: issued.password })
  })
})

test('rotate replaces the cipher and invalidates the old password', async () => {
  await withKey(KEY, async () => {
    const db = new FakeCredentialDb()
    const first = await ensureTerminalCredential('acc-2', db.asDb())
    const before = db.rows.get('acc-2')!.passwordCipher
    const second = await rotateTerminalCredential('acc-2', 'admin-1', db.asDb())
    assert.notEqual(first?.password, second)
    assert.notEqual(db.rows.get('acc-2')!.passwordCipher, before)
    assert.equal(await verifyTerminalCredential('acc-2', first!.password, db.asDb()), 'invalid')
    assert.deepEqual(await revealTerminalPassword('acc-2', db.asDb()), { available: true, password: second })
  })
})

test('without a key, provisioning still succeeds with a NULL cipher', async () => {
  await withKey(undefined, async () => {
    const db = new FakeCredentialDb()
    const issued = await ensureTerminalCredential('acc-3', db.asDb())
    assert.ok(issued)
    assert.equal(db.rows.get('acc-3')!.passwordCipher, null)
    assert.deepEqual(await revealTerminalPassword('acc-3', db.asDb()), { available: false, reason: 'legacy' })
  })
})

test('reveal distinguishes legacy and not_configured', async () => {
  const db = new FakeCredentialDb()
  db.rows.set('acc-4', { accountId: 'acc-4', passwordHash: 'x', passwordCipher: null })
  assert.deepEqual(await revealTerminalPassword('acc-4', db.asDb()), { available: false, reason: 'legacy' })

  await withKey(KEY, async () => {
    const withCipher = new FakeCredentialDb()
    withCipher.rows.set('acc-5', {
      accountId: 'acc-5',
      passwordHash: 'x',
      passwordCipher: (await import('@/lib/crypto/secret-box')).sealSecret('pw', 'acc-5'),
    })
    await withKey(undefined, async () => {
      assert.deepEqual(await revealTerminalPassword('acc-5', withCipher.asDb()), {
        available: false,
        reason: 'not_configured',
      })
    })
  })
})
