import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

/**
 * Reversible storage for one-time terminal passwords. The key is supplied by the
 * environment only; there is no default and no fallback plaintext path.
 * AAD binds a ciphertext to its account, so a row copied from A cannot be opened
 * as B even with the same key.
 */
const VERSION = 'v1'
const ALGO = 'aes-256-gcm'
const IV_BYTES = 12
const KEY_BYTES = 32

export type SecretBoxCode = 'missing_key' | 'invalid_key' | 'tampered' | 'format'

export class SecretBoxError extends Error {
  readonly code: SecretBoxCode
  constructor(message: string, code: SecretBoxCode) {
    super(message)
    this.name = 'SecretBoxError'
    this.code = code
  }
}

function key(): Buffer {
  const raw = process.env.TERMINAL_SECRET_KEY
  if (!raw) throw new SecretBoxError('TERMINAL_SECRET_KEY is not configured', 'missing_key')
  const buf = Buffer.from(raw, 'base64')
  if (buf.length !== KEY_BYTES) throw new SecretBoxError('TERMINAL_SECRET_KEY must be 32 bytes, base64', 'invalid_key')
  return buf
}

export function secretBoxConfigured(): boolean {
  try {
    key()
    return true
  } catch {
    return false
  }
}

export function sealSecret(plain: string, context: string): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv(ALGO, key(), iv)
  cipher.setAAD(Buffer.from(context, 'utf8'))
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return [VERSION, iv.toString('base64'), cipher.getAuthTag().toString('base64'), ct.toString('base64')].join(':')
}

export function openSecret(payload: string, context: string): string {
  const parts = payload.split(':')
  if (parts.length !== 4 || parts[0] !== VERSION) throw new SecretBoxError('Unsupported secret format', 'format')
  const [, ivB64, tagB64, ctB64] = parts
  try {
    const decipher = createDecipheriv(ALGO, key(), Buffer.from(ivB64, 'base64'))
    decipher.setAAD(Buffer.from(context, 'utf8'))
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8')
  } catch (error) {
    if (error instanceof SecretBoxError) throw error
    throw new SecretBoxError('Secret could not be opened', 'tampered')
  }
}
