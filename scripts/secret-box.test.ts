import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { SecretBoxError, openSecret, sealSecret, secretBoxConfigured } from '@/lib/crypto/secret-box'

const KEY = randomBytes(32).toString('base64')
const ENV = 'TERMINAL_SECRET_KEY'

function withKey<T>(value: string | undefined, run: () => T): T {
  const previous = process.env[ENV]
  if (value === undefined) delete process.env[ENV]
  else process.env[ENV] = value
  try {
    return run()
  } finally {
    if (previous === undefined) delete process.env[ENV]
    else process.env[ENV] = previous
  }
}

test('roundtrip with the same context', () => {
  withKey(KEY, () => {
    const sealed = sealSecret('Abc123!', 'acc-1')
    assert.match(sealed, /^v1:[^:]+:[^:]+:[^:]+$/)
    assert.equal(openSecret(sealed, 'acc-1'), 'Abc123!')
    assert.equal(secretBoxConfigured(), true)
  })
})

test('a different context cannot open the ciphertext', () => {
  withKey(KEY, () => {
    const sealed = sealSecret('Abc123!', 'acc-1')
    assert.throws(
      () => openSecret(sealed, 'acc-2'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'tampered',
    )
  })
})

test('one flipped ciphertext byte is detected', () => {
  withKey(KEY, () => {
    const sealed = sealSecret('Abc123!', 'acc-1')
    const [v, iv, tag, ct] = sealed.split(':')
    const bytes = Buffer.from(ct, 'base64')
    bytes[0] ^= 1
    const tampered = [v, iv, tag, bytes.toString('base64')].join(':')
    assert.throws(
      () => openSecret(tampered, 'acc-1'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'tampered',
    )
  })
})

test('a different key cannot open the ciphertext', () => {
  withKey(KEY, () => {
    const sealed = sealSecret('Abc123!', 'acc-1')
    withKey(randomBytes(32).toString('base64'), () => {
      assert.throws(
        () => openSecret(sealed, 'acc-1'),
        (error: unknown) => error instanceof SecretBoxError && error.code === 'tampered',
      )
    })
  })
})

test('missing and invalid keys are reported by code', () => {
  withKey(undefined, () => {
    assert.throws(
      () => sealSecret('x', 'acc-1'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'missing_key',
    )
    assert.equal(secretBoxConfigured(), false)
  })
  withKey('not-a-key', () => {
    assert.throws(
      () => sealSecret('x', 'acc-1'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'invalid_key',
    )
  })
})

test('garbage payload is a format error', () => {
  withKey(KEY, () => {
    assert.throws(
      () => openSecret('garbage', 'acc-1'),
      (error: unknown) => error instanceof SecretBoxError && error.code === 'format',
    )
  })
})

test('two seals of the same value differ (random IV)', () => {
  withKey(KEY, () => {
    assert.notEqual(sealSecret('Abc123!', 'acc-1'), sealSecret('Abc123!', 'acc-1'))
  })
})
