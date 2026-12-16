import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  ADMIN_COOKIE,
  adminCookieName,
  adminCookieNames,
  pendingCookieName,
  pendingCookieNames,
} from '@/lib/admin/constants'
import { publicOriginBlock } from '@/lib/admin/public-origin'
import type { AdminSession, Role } from '@/lib/admin/types'

export { ADMIN_COOKIE }
const STAFF_ROLES: Role[] = ['ADMIN', 'RISK_MANAGER', 'SUPPORT']

/** Verified staff session lifetime. */
export const SESSION_TTL_SEC = 60 * 60 * 12
/**
 * How long a password-verified visitor may take to finish the second factor.
 * Deliberately short: the pending cookie is a half-authenticated credential.
 */
export const PENDING_TTL_SEC = 10 * 60

function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (secret && secret.length >= 16) return secret
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_SESSION_SECRET is required in production')
  }
  return 'pft-dev-admin-session-secret'
}

/**
 * PHASE 1.99: asynchronous scrypt with EXPLICIT parameters.
 *
 * Compatibility contract (identical to the previous synchronous implementation):
 *   - stored format: `saltHex:hashHex`
 *   - salt: 16 random bytes, hex encoded
 *   - derived key: 64 bytes, hex encoded
 *   - scrypt parameters: N=16384, r=8, p=1, maxmem=32 MiB
 *
 * Those are exactly Node's `scryptSync` defaults, now written out so the async
 * and the legacy implementation cannot drift. `crypto.scrypt` with the same
 * options yields byte-identical output, therefore every hash stored before
 * PHASE 1.99 still verifies and NO password reset is required.
 */
export const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 }
const SCRYPT_KEY_LENGTH = 64
const SALT_BYTES = 16

/**
 * Bounded concurrency. `crypto.scrypt` executes on the libuv thread pool (4
 * threads by default) and each in-flight call holds ~16 MiB (128 * N * r).
 * The cap is 4, so at most ~64 MiB of scrypt memory is live at any time and the
 * pending queue cannot grow without bound during a login burst.
 */
const MAX_CONCURRENT_SCRYPT = 4
let activeScrypt = 0
let peakScrypt = 0
const scryptWaiters: Array<() => void> = []

/** Test/diagnostic view of the scrypt concurrency guard. */
export function scryptConcurrencyStats(): {
  active: number
  peak: number
  limit: number
  waiting: number
} {
  return {
    active: activeScrypt,
    peak: peakScrypt,
    limit: MAX_CONCURRENT_SCRYPT,
    waiting: scryptWaiters.length,
  }
}

async function acquireScryptSlot(): Promise<void> {
  if (activeScrypt < MAX_CONCURRENT_SCRYPT) {
    activeScrypt += 1
    peakScrypt = Math.max(peakScrypt, activeScrypt)
    return
  }
  // The slot is handed over by releaseScryptSlot(); `activeScrypt` stays unchanged.
  await new Promise<void>((resolve) => { scryptWaiters.push(resolve) })
}

function releaseScryptSlot(): void {
  const next = scryptWaiters.shift()
  if (next) {
    next()
    return
  }
  activeScrypt = Math.max(0, activeScrypt - 1)
}

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, SCRYPT_KEY_LENGTH, { ...SCRYPT_PARAMS }, (error, derivedKey) => {
      if (error) reject(error)
      else resolve(derivedKey)
    })
  })
}

async function deriveKeyBounded(password: string, salt: Buffer): Promise<Buffer> {
  await acquireScryptSlot()
  try {
    return await deriveKey(password, salt)
  } finally {
    releaseScryptSlot()
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES)
  const hash = await deriveKeyBounded(password, salt)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(':')
  if (!saltHex || !hashHex) return false
  const actual = await deriveKeyBounded(password, Buffer.from(saltHex, 'hex'))
  const expected = Buffer.from(hashHex, 'hex')
  if (actual.length !== expected.length) return false
  return timingSafeEqual(actual, expected)
}

export function signSession(payload: AdminSession, ttlSec = SESSION_TTL_SEC) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec }
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url')
  const sig = createHmac('sha256', sessionSecret()).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifySessionToken(token: string | undefined | null): AdminSession | null {
  if (!token) return null
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null
  const expected = createHmac('sha256', sessionSecret()).update(encoded).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as AdminSession & {
      exp: number
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) return null
    if (!STAFF_ROLES.includes(payload.role)) return null
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      tokenVersion: Number.isInteger(payload.tokenVersion) ? payload.tokenVersion : 0,
      // Capability is never trusted from the signed cookie; it is re-read from the DB.
      canConfirmPayouts: false,
    }
  } catch {
    return null
  }
}

/**
 * Attributes for a Set-Cookie that REMOVES a cookie.
 *
 * `Secure` is not optional here: a browser rejects any `__Host-` cookie that is
 * not Secure, including the empty one used to delete it — the pending cookie
 * would then survive the successful login until it expired on its own.
 */
function clearCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  }
}

export function applySessionCookie(response: NextResponse, token: string) {
  response.cookies.set(adminCookieName(), token, {
    httpOnly: true,
    // Lax, not Strict: a strict cookie is dropped on cross-site top-level
    // navigations, which is exactly what an SSO / Cloudflare Access return
    // looks like — staff would be bounced back to the login form on every
    // entry. Lax already withholds the cookie from cross-site POST/PUT/DELETE,
    // which is the CSRF vector that matters here (all mutating admin calls are
    // POST), and the token itself is HMAC-signed and httpOnly.
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SEC,
  })
  // A fresh verified session supersedes any half-authenticated state.
  response.cookies.set(pendingCookieName(), '', clearCookieOptions())
  return response
}

export function clearSessionCookie(response: NextResponse) {
  for (const name of adminCookieNames()) {
    response.cookies.set(name, '', clearCookieOptions())
  }
  for (const name of pendingCookieNames()) {
    response.cookies.set(name, '', clearCookieOptions())
  }
  return response
}

/**
 * State between "password accepted" and "second factor accepted".
 *
 * `enroll` is true when the account has no authenticator yet and must set one
 * up before it can be granted a session.
 */
export type PendingAuth = {
  sub: string
  email: string
  name: string
  role: Exclude<Role, 'TRADER'>
  tokenVersion: number
  enroll: boolean
}

export function signPendingToken(payload: PendingAuth, ttlSec = PENDING_TTL_SEC): string {
  const body = { ...payload, purpose: 'admin-pending', exp: Math.floor(Date.now() / 1000) + ttlSec }
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url')
  const sig = createHmac('sha256', sessionSecret()).update(`pending.${encoded}`).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifyPendingToken(token: string | undefined | null): PendingAuth | null {
  if (!token) return null
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null
  const expected = createHmac('sha256', sessionSecret()).update(`pending.${encoded}`).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as PendingAuth & {
      exp: number
      purpose: string
    }
    if (payload.purpose !== 'admin-pending') return null
    if (!Number.isFinite(payload.exp) || payload.exp < Math.floor(Date.now() / 1000)) return null
    if (!STAFF_ROLES.includes(payload.role)) return null
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      tokenVersion: Number.isInteger(payload.tokenVersion) ? payload.tokenVersion : 0,
      enroll: payload.enroll === true,
    }
  } catch {
    return null
  }
}

export function applyPendingCookie(response: NextResponse, token: string) {
  response.cookies.set(pendingCookieName(), token, {
    httpOnly: true,
    // Safe to be Strict here: this cookie only ever lives inside the login flow,
    // which is a same-site fetch from our own page.
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: PENDING_TTL_SEC,
  })
  return response
}

export function clearPendingCookie(response: NextResponse) {
  for (const name of pendingCookieNames()) {
    response.cookies.set(name, '', clearCookieOptions())
  }
  return response
}

/** Reads the half-authenticated state from the request cookies. */
export async function getPendingAuth(): Promise<PendingAuth | null> {
  const store = await cookies()
  for (const name of pendingCookieNames()) {
    const pending = verifyPendingToken(store.get(name)?.value)
    if (pending) return pending
  }
  return null
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies()
  let token: string | undefined
  for (const name of adminCookieNames()) {
    const value = store.get(name)?.value
    if (value) {
      token = value
      break
    }
  }
  const session = verifySessionToken(token)
  if (!session || !process.env.DATABASE_URL) return session

  try {
    const { prisma } = await import('@/lib/prisma')
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { tokenVersion: true, role: true, canConfirmPayouts: true, archivedAt: true },
    })
    if (!user || user.role !== session.role || user.tokenVersion !== session.tokenVersion) return null
    // Archiving a staff member must also end the sessions they already hold.
    if (user.archivedAt) return null
    return { ...session, canConfirmPayouts: user.canConfirmPayouts }
  } catch (error) {
    console.error('[pft admin auth] Admin session validation failed', error)
    return null
  }
}

export async function requireStaff() {
  // The public origin never serves the desk, even if OPS_HOST was never set.
  const blocked = await publicOriginBlock()
  if (blocked) return { session: null, error: blocked }

  const session = await getAdminSession()
  if (!session) {
    return { session: null, error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
  return { session, error: null }
}

export async function requireAdmin() {
  const { session, error } = await requireStaff()
  if (error) return { session: null, error }
  if (session.role !== 'ADMIN') {
    return {
      session: null,
      error: NextResponse.json({ error: 'Admin role required' }, { status: 403 }),
    }
  }
  return { session, error: null }
}

/** Owner capability predicate. True only for the trusted owner account. */
export function hasPayoutOwnerCapability(
  user: { canConfirmPayouts: boolean } | null | undefined,
): boolean {
  return user?.canConfirmPayouts === true
}

/**
 * Owner-only guard for confirming manual payouts. Requires an authenticated ADMIN and
 * re-reads the capability from the database (authoritative, never from the signed cookie),
 * so `canConfirmPayouts` cannot be forged via session tampering.
 */
export async function requirePayoutOwner() {
  const { session, error } = await requireAdmin()
  if (error) return { session: null, error }

  if (!process.env.DATABASE_URL) {
    return {
      session: null,
      error: NextResponse.json({ error: 'Owner capability requires a configured database.' }, { status: 503 }),
    }
  }
  try {
    const { prisma } = await import('@/lib/prisma')
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { canConfirmPayouts: true },
    })
    if (!hasPayoutOwnerCapability(user)) {
      return {
        session: null,
        error: NextResponse.json({ error: 'Payout owner capability required' }, { status: 403 }),
      }
    }
  } catch {
    return {
      session: null,
      error: NextResponse.json({ error: 'Owner capability check failed' }, { status: 500 }),
    }
  }
  return { session, error: null }
}
