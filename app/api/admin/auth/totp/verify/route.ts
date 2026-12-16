import { NextResponse } from 'next/server'
import {
  applySessionCookie,
  getPendingAuth,
  signSession,
} from '@/lib/admin/auth'
import { recordActivity } from '@/lib/admin/activity'
import { publicOriginBlock } from '@/lib/admin/public-origin'
import { jsonError, safeError } from '@/lib/admin/http'
import { prisma } from '@/lib/prisma'
import { consumeSecondFactor } from '@/lib/admin/totp-store'
import { createReservationLimiter, type RateLimitReservation } from '@/lib/security/attempt-limiter'
import { clientIp } from '@/lib/security/client-ip'

/**
 * Step 2 of staff authentication: the authenticator (or a recovery) code.
 *
 * Rate limited per account and per IP so the six-digit space cannot be walked.
 * The consumed code is remembered (`totpLastUsedStep`) so replaying it inside
 * its 30-second window fails.
 */

const WINDOW_MS = 15 * 60_000
const ACCOUNT_LIMIT = 10
const IP_LIMIT = 30
const accountLimiter = createReservationLimiter({ limit: ACCOUNT_LIMIT, windowMs: WINDOW_MS })
const ipLimiter = createReservationLimiter({ limit: IP_LIMIT, windowMs: WINDOW_MS })

function tooManyAttempts(retryAfterMs: number) {
  const seconds = Math.max(1, Math.ceil(retryAfterMs / 1_000))
  return NextResponse.json(
    { error: 'Too many verification attempts. Start over in a few minutes.' },
    { status: 429, headers: { 'Retry-After': String(seconds) } },
  )
}

async function releaseQuietly(
  limiter: { release: (reservation: RateLimitReservation) => Promise<void> },
  reservation: RateLimitReservation | null,
): Promise<void> {
  if (!reservation) return
  try {
    await limiter.release(reservation)
  } catch (error) {
    console.error('[pft admin totp] rate-limit reservation release failed', error)
  }
}

export async function POST(request: Request) {
  const blocked = await publicOriginBlock()
  if (blocked) return blocked
  try {
    const pending = await getPendingAuth()
    if (!pending) {
      return jsonError('Your sign-in attempt expired. Enter your password again.', 401)
    }

    const body = (await request.json().catch(() => ({}))) as { code?: string }
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    if (!code) return jsonError('Enter the 6-digit code from your authenticator app')

    const accountKey = `totp:${pending.sub}`
    const ipKey = `ip:${clientIp(request)}`
    let accountReservation: RateLimitReservation | null = null
    let ipReservation: RateLimitReservation | null = null
    try {
      accountReservation = await accountLimiter.reserve(accountKey)
      if (!accountReservation.granted) return tooManyAttempts(accountReservation.retryAfterMs)
      ipReservation = await ipLimiter.reserve(ipKey)
      if (!ipReservation.granted) {
        await releaseQuietly(accountLimiter, accountReservation)
        accountReservation = null
        return tooManyAttempts(ipReservation.retryAfterMs)
      }
    } catch (error) {
      await Promise.all([
        releaseQuietly(accountLimiter, accountReservation),
        releaseQuietly(ipLimiter, ipReservation),
      ])
      console.error('[pft admin totp] rate limiter unavailable', error)
      return jsonError('Verification service temporarily unavailable', 503)
    }

    try {
      const result = await consumeSecondFactor(pending.sub, code)

      if (!result.ok) {
        // Failed attempts stay consumed — the reservation is deliberately not released.
        const message =
          result.reason === 'replayed'
            ? 'That code was already used. Wait for the next one.'
            : result.reason === 'missing'
              ? 'This account has no authenticator configured. Sign in again to set one up.'
              : 'That code is not valid. Check your authenticator and try again.'
        return jsonError(message, result.reason === 'missing' ? 409 : 401)
      }

      await Promise.all([
        releaseQuietly(accountLimiter, accountReservation),
        releaseQuietly(ipLimiter, ipReservation),
      ])
      accountReservation = null
      ipReservation = null
      await accountLimiter.reset(accountKey)

      // Role and token version are re-read: a demotion or forced sign-out that
      // happened between the password step and now must still take effect.
      const user = await prisma.user.findUnique({
        where: { id: pending.sub },
        select: { id: true, email: true, name: true, role: true, tokenVersion: true, archivedAt: true },
      })
      if (!user || user.role === 'TRADER' || user.archivedAt) {
        return jsonError('Staff role required', 403)
      }
      if (user.role !== pending.role) {
        return jsonError('Your access level changed. Sign in again.', 401)
      }

      const token = signSession({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tokenVersion: Number.isInteger(user.tokenVersion) ? user.tokenVersion : 0,
        canConfirmPayouts: false,
      })
      const response = NextResponse.json({
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
        secondFactor: result.method,
        recoveryCodesLeft: result.recoveryCodesLeft,
      })
      void recordActivity({
        actorId: user.id,
        action: 'STAFF_LOGIN',
        request,
        metadata: { role: user.role, secondFactor: result.method },
      })
      return applySessionCookie(response, token)
    } catch (error) {
      await Promise.all([
        releaseQuietly(accountLimiter, accountReservation),
        releaseQuietly(ipLimiter, ipReservation),
      ])
      return safeError(error)
    }
  } catch (error) {
    return safeError(error)
  }
}
