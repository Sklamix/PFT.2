import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  base32Decode,
  base32Encode,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  otpauthUrl,
  secondFactorRequired,
  totpCode,
  verifyTotp,
} from '../lib/admin/totp'

/**
 * Second-factor primitives must match what Google Authenticator computes, so the
 * core of this file is the RFC 6238 Appendix B vector table.
 */

process.env.ADMIN_TOTP_KEY = 'pft-test-totp-key-0123456789'

const ROOT = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(ROOT, relative), 'utf8')

// RFC 6238 Appendix B, SHA-1, secret "12345678901234567890" (20 ASCII bytes).
const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
const RFC_VECTORS: [seconds: number, eightDigits: string][] = [
  [59, '94287082'],
  [1111111109, '07081804'],
  [1111111111, '14050471'],
  [1234567890, '89005924'],
  [2000000000, '69279037'],
  [20000000000, '65353130'],
]

test('TOTP matches the RFC 6238 SHA-1 vectors (6-digit truncation)', () => {
  for (const [seconds, expected] of RFC_VECTORS) {
    // The RFC publishes 8 digits; this implementation issues 6, which is the
    // same dynamic-truncation value modulo 10^6.
    assert.equal(totpCode(RFC_SECRET, seconds * 1000), expected.slice(-6), `T=${seconds}`)
  }
})

test('Base32 round-trips the RFC secret', () => {
  assert.equal(base32Decode(RFC_SECRET).toString('utf8'), '12345678901234567890')
  const random = generateTotpSecret()
  assert.equal(random.length, 32, '20 bytes encode to 32 Base32 characters')
  assert.match(random, /^[A-Z2-7]+$/)
  assert.equal(base32Encode(base32Decode(random)), random)
})

test('verification accepts one step of drift and rejects more', () => {
  const secret = generateTotpSecret()
  const now = 1_700_000_000_000
  const code = totpCode(secret, now)

  assert.equal(verifyTotp(secret, code, now), Math.floor(now / 1000 / 30))
  // 30s early / 30s late still work: real devices drift.
  assert.ok(verifyTotp(secret, totpCode(secret, now - 30_000), now) !== null)
  assert.ok(verifyTotp(secret, totpCode(secret, now + 30_000), now) !== null)
  // Two steps away is outside the accepted window.
  assert.equal(verifyTotp(secret, totpCode(secret, now + 60_000), now), null)
  assert.equal(verifyTotp(secret, totpCode(secret, now - 60_000), now), null)
  // Anything that is not six digits never reaches the HMAC comparison.
  assert.equal(verifyTotp(secret, '12345', now), null)
  assert.equal(verifyTotp(secret, 'abcdef', now), null)
  assert.equal(verifyTotp(secret, '', now), null)
})

test('the otpauth URL is scannable by standard authenticator apps', () => {
  const url = otpauthUrl('ops@pft.test', RFC_SECRET)
  assert.ok(url.startsWith('otpauth://totp/'))
  const params = new URL(url).searchParams
  assert.equal(params.get('secret'), RFC_SECRET)
  assert.equal(params.get('algorithm'), 'SHA1')
  assert.equal(params.get('digits'), '6')
  assert.equal(params.get('period'), '30')
  assert.equal(params.get('issuer'), 'PFT Operations')
  assert.ok(decodeURIComponent(url).includes('PFT Operations:ops@pft.test'))
})

test('secrets are encrypted at rest and tampering is detected', () => {
  const secret = generateTotpSecret()
  const cipher = encryptTotpSecret(secret)
  assert.ok(cipher.startsWith('v1:'))
  assert.ok(!cipher.includes(secret), 'the plaintext secret must not survive in the ciphertext')
  assert.equal(decryptTotpSecret(cipher), secret)

  const parts = cipher.split(':')
  const tamperedData = Buffer.from(parts[3], 'base64url')
  tamperedData[0] ^= 0xff
  const tampered = [parts[0], parts[1], parts[2], tamperedData.toString('base64url')].join(':')
  assert.throws(() => decryptTotpSecret(tampered), 'AES-GCM must reject a modified payload')

  assert.throws(() => decryptTotpSecret('v2:a:b:c'), /Unsupported TOTP secret format/)
})

test('recovery codes are unique, well-formed and matched case-insensitively', () => {
  const codes = generateRecoveryCodes(10)
  assert.equal(codes.length, 10)
  assert.equal(new Set(codes).size, 10)
  for (const code of codes) assert.match(code, /^[0-9A-F]{5}-[0-9A-F]{5}$/)

  const hash = hashRecoveryCode(codes[0])
  assert.equal(hashRecoveryCode(codes[0].toLowerCase()), hash)
  assert.equal(hashRecoveryCode(`  ${codes[0]}  `), hash)
  assert.notEqual(hashRecoveryCode(codes[1]), hash)
  assert.equal(hash.length, 64)
})

test('the second factor is on unless it is explicitly disabled', () => {
  const previous = process.env.ADMIN_REQUIRE_TOTP
  try {
    delete process.env.ADMIN_REQUIRE_TOTP
    assert.equal(secondFactorRequired(), true)
    process.env.ADMIN_REQUIRE_TOTP = '0'
    assert.equal(secondFactorRequired(), false)
    process.env.ADMIN_REQUIRE_TOTP = '1'
    assert.equal(secondFactorRequired(), true)
  } finally {
    if (previous === undefined) delete process.env.ADMIN_REQUIRE_TOTP
    else process.env.ADMIN_REQUIRE_TOTP = previous
  }
})

test('a password alone never yields a staff session cookie', () => {
  const login = read('app/api/admin/auth/login/route.ts')
  // The password step either demands a code or an enrollment...
  assert.ok(login.includes('twoFactorRequired'))
  assert.ok(login.includes('totpEnrollmentRequired'))
  // ...and hands back only the short-lived pending cookie in both cases.
  assert.ok(login.includes('applyPendingCookie'))
  assert.equal(
    (login.match(/return applySessionCookie/g) ?? []).length,
    1,
    'a session cookie is issued from exactly one branch: the one where the second factor is disabled',
  )
  const disabledBranch = login.slice(login.indexOf("secondFactor: 'disabled'"))
  assert.ok(disabledBranch.includes('return applySessionCookie'))
})

test('the code step consumes the factor and re-reads the role', () => {
  const verify = read('app/api/admin/auth/totp/verify/route.ts')
  assert.ok(verify.includes('consumeSecondFactor'))
  assert.ok(verify.includes('getPendingAuth'))
  assert.ok(verify.includes('prisma.user.findUnique'), 'role and tokenVersion are re-read at step 2')
  assert.ok(verify.includes('createReservationLimiter'), 'the six-digit space must be rate limited')
})

test('enrollment cannot silently replace an active authenticator', () => {
  const setup = read('app/api/admin/auth/totp/setup/route.ts')
  assert.ok(setup.includes('status.enabled'))
  assert.ok(setup.includes('409'))
  assert.ok(setup.includes('QRCode.toDataURL'), 'the QR is rendered server-side, never via a third party')
})

test('session cookies are hardened and the legacy name stays readable', () => {
  const constants = read('lib/admin/constants.ts')
  assert.ok(constants.includes('`__Host-${ADMIN_COOKIE}`'))
  assert.ok(constants.includes('`__Host-${ADMIN_PENDING_COOKIE}`'))

  const auth = read('lib/admin/auth.ts')
  assert.ok(auth.includes('adminCookieName()'), 'writes use the hardened name')
  assert.ok(auth.includes('adminCookieNames()'), 'reads accept the legacy name for one deploy')
  assert.ok(auth.includes('httpOnly: true'))
  assert.ok(auth.includes("secure: process.env.NODE_ENV === 'production'"))
  // Deleting a `__Host-` cookie without Secure is rejected by the browser, so
  // the pending cookie would outlive the login it belongs to.
  assert.ok(auth.includes('clearCookieOptions()'))
  assert.ok(
    /function clearCookieOptions\(\)[\s\S]{0,220}secure:/.test(auth),
    'cookie deletion must carry Secure in production',
  )
  // Replay protection: a code cannot be used twice inside its own window.
  const store = read('lib/admin/totp-store.ts')
  assert.ok(store.includes('totpLastUsedStep'))
  assert.ok(store.includes("reason: 'replayed'"))
})

test('the ops surface sits behind an optional Basic Auth gate', () => {
  const proxy = read('proxy.ts')
  assert.ok(proxy.includes('ADMIN_BASIC_AUTH_USER'))
  assert.ok(proxy.includes('ADMIN_BASIC_AUTH_PASS'))
  assert.ok(proxy.includes('WWW-Authenticate'))
  assert.ok(proxy.includes('adminCookieNames()'), 'the redirect gate understands both cookie names')
  assert.ok(proxy.includes("'/api/admin/:path*'"), 'the API is gated too, not just the pages')
  assert.ok(proxy.includes("'/staff'"), 'the support desk is a staff surface as well')
})

test('admin pages and APIs are marked non-indexable', () => {
  const config = read('next.config.mjs')
  assert.ok(config.includes('X-Robots-Tag'))
  assert.ok(config.includes('noindex, nofollow, noarchive, nosnippet'))
  assert.ok(config.includes("source: '/admin/:path*'"))

  const robots = read('app/robots.ts')
  assert.ok(robots.includes("'/admin'"))
  assert.ok(robots.includes("'/api/'"))
})

test('an unreadable secret falls back to enrollment instead of locking the account out', () => {
  const store = read('lib/admin/totp-store.ts')
  assert.ok(store.includes('readLoginTotpState'))
  assert.ok(store.includes('secretIsReadable'))
  // Rotating the encryption key must not turn a valid account into one that can
  // neither pass the code step nor start enrollment.
  const reset = store.slice(store.indexOf('stored secret is unreadable'))
  assert.ok(reset.includes('totpSecretCipher: null'))
  assert.ok(reset.includes('totpEnabledAt: null'))
  assert.ok(reset.includes('totpRecoveryCodeHashes: { set: [] }'))

  const login = read('app/api/admin/auth/login/route.ts')
  assert.ok(login.includes('readLoginTotpState'), 'login must use the self-healing read')
})

test('archived staff can neither sign in nor keep a session', () => {
  const repo = read('lib/admin/repository.ts')
  assert.ok(
    /findStaffByEmail[\s\S]{0,600}archivedAt: null/.test(repo),
    'the login lookup must exclude archived rows',
  )
  const auth = read('lib/admin/auth.ts')
  assert.ok(/if \(user\.archivedAt\) return null/.test(auth), 'an archived row must kill the session')
  for (const route of [
    'app/api/admin/auth/totp/verify/route.ts',
    'app/api/admin/auth/totp/activate/route.ts',
  ]) {
    assert.ok(read(route).includes('user.archivedAt'), `${route} must reject archived staff`)
  }
})

test('the TOTP migration is registered with the production executor', () => {
  const sql = read('prisma/sql/admin-totp.sql')
  assert.ok(sql.includes('"totpSecretCipher"'))
  assert.ok(sql.includes('"totpRecoveryCodeHashes"'))
  assert.ok(sql.includes('IF NOT EXISTS'), 'the migration must be re-runnable')

  const executor = read('scripts/production-migration-executor.ts')
  assert.ok(executor.includes("file: 'admin-totp.sql'"))
  const bootstrap = read('scripts/bootstrap-production.cjs')
  assert.ok(bootstrap.includes("'admin-totp.sql'"))
})
