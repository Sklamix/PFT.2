import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto'

/**
 * RFC 6238 TOTP (SHA-1, 6 digits, 30-second step) compatible with Google
 * Authenticator, Authy, 1Password and any other standard authenticator app.
 *
 * Secrets are stored encrypted with AES-256-GCM; the key is derived from
 * ADMIN_TOTP_KEY (preferred) or ADMIN_SESSION_SECRET, so a database dump alone
 * cannot produce valid codes.
 */

const STEP_SECONDS = 30
const DIGITS = 6
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export const TOTP_ISSUER = 'PFT Operations'

function keyMaterial(): Buffer {
  const secret = process.env.ADMIN_TOTP_KEY?.trim() || process.env.ADMIN_SESSION_SECRET?.trim()
  if (!secret || secret.length < 16) {
    throw new Error('ADMIN_TOTP_KEY or ADMIN_SESSION_SECRET is required for TOTP')
  }
  return createHash('sha256').update(`pft-totp:${secret}`).digest()
}

export function generateTotpSecret(bytes = 20): string {
  return base32Encode(randomBytes(bytes))
}

export function base32Encode(buffer: Buffer): string {
  let bits = 0
  let value = 0
  let output = ''
  for (const byte of buffer) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  return output
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const bytes: number[] = []
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char)
    if (index === -1) continue
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

export function totpCode(secret: string, forTimeMs = Date.now(), step = STEP_SECONDS): string {
  const counter = Math.floor(forTimeMs / 1000 / step)
  const counterBuffer = Buffer.alloc(8)
  counterBuffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0)
  counterBuffer.writeUInt32BE(counter >>> 0, 4)
  const digest = createHmac('sha1', base32Decode(secret)).update(counterBuffer).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)
  return String(binary % 10 ** DIGITS).padStart(DIGITS, '0')
}

/** Accepts the current step plus one step of clock drift in either direction. */
export function verifyTotp(secret: string, token: string, forTimeMs = Date.now(), window = 1): number | null {
  const normalized = token.replace(/\s+/g, '')
  if (!/^\d{6}$/.test(normalized)) return null
  const current = Math.floor(forTimeMs / 1000 / STEP_SECONDS)
  for (let offset = -window; offset <= window; offset += 1) {
    const step = current + offset
    const expected = totpCode(secret, step * STEP_SECONDS * 1000)
    const a = Buffer.from(normalized)
    const b = Buffer.from(expected)
    if (a.length === b.length && timingSafeEqual(a, b)) return step
  }
  return null
}

export function otpauthUrl(email: string, secret: string): string {
  const label = encodeURIComponent(`${TOTP_ISSUER}:${email}`)
  const params = new URLSearchParams({
    secret,
    issuer: TOTP_ISSUER,
    algorithm: 'SHA1',
    digits: String(DIGITS),
    period: String(STEP_SECONDS),
  })
  return `otpauth://totp/${label}?${params.toString()}`
}

export function encryptTotpSecret(secret: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', keyMaterial(), iv)
  const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`
}

export function decryptTotpSecret(value: string): string {
  const [version, ivB64, tagB64, dataB64] = value.split(':')
  if (version !== 'v1' || !ivB64 || !tagB64 || !dataB64) throw new Error('Unsupported TOTP secret format')
  const decipher = createDecipheriv('aes-256-gcm', keyMaterial(), Buffer.from(ivB64, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]).toString('utf8')
}

export function hashRecoveryCode(code: string): string {
  return createHmac('sha256', keyMaterial()).update(`recovery:${code.trim().toUpperCase()}`).digest('hex')
}

export function generateRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(5).toString('hex').toUpperCase()
    return `${raw.slice(0, 5)}-${raw.slice(5, 10)}`
  })
}

/**
 * The second factor is mandatory for staff unless it is explicitly switched off
 * with `ADMIN_REQUIRE_TOTP=0` (break-glass for a lockout, or for local dev).
 *
 * Default-on matters: a brand new deployment where nobody has enrolled yet must
 * still walk the first admin through enrollment, otherwise the protection would
 * quietly never apply.
 */
export function secondFactorRequired(): boolean {
  return process.env.ADMIN_REQUIRE_TOTP !== '0'
}

