import { NextResponse } from 'next/server'
import { applySessionCookie, getAdminSession, getPendingAuth, signSession } from '@/lib/admin/auth'
import { recordActivity } from '@/lib/admin/activity'
import { jsonError, safeError } from '@/lib/admin/http'
import { prisma } from '@/lib/prisma'
import { activateTotp } from '@/lib/admin/totp-store'
import { createReservationLimiter } from '@/lib/security/attempt-limiter'

/**
 * Confirms enrollment with the first code from the app, then either
 *   - finishes the login (pending session) by issuing a real session, or
 *   - returns the recovery codes to the already signed-in staff member.
 *
 * The recovery codes are returned exactly once; only their HMACs are stored.
 */

const attemptLimiter = createReservationLimiter({ limit: 10, windowMs: 15 * 60_000 })

export async function POST(request: Request) {
  try {
    const pending = await getPendingAuth()
    const session = pending ? null : await getAdminSession()
    const actor = pending ?? session
    if (!actor) return jsonError('Sign in first', 401)

    const body = (await request.json().catch(() => ({}))) as { code?: string }
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    if (!code) return jsonError('Enter the 6-digit code from your authenticator app')

    const reservation = await attemptLimiter.reserve(`activate:${actor.sub}`).catch(() => null)
    if (!reservation) return jsonError('Verification service temporarily unavailable', 503)
    if (!reservation.granted) {
      const seconds = Math.max(1, Math.ceil(reservation.retryAfterMs / 1_000))
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        { status: 429, headers: { 'Retry-After': String(seconds) } },
      )
    }

    const result = await activateTotp(actor.sub, code)
    if (!result.ok) {
      if (result.reason === 'missing') {
        return jsonError('Start the setup again to get a fresh secret.', 409)
      }
      return jsonError('That code is not valid yet. Wait for the next one and try again.', 401)
    }
    await attemptLimiter.reset(`activate:${actor.sub}`).catch(() => undefined)

    void recordActivity({
      actorId: actor.sub,
      action: 'STAFF_TOTP_ENABLED',
      request,
      metadata: { recoveryCodes: result.recoveryCodes.length },
    })

    // A pending visitor finishes the login here: the password step already
    // succeeded, and the authenticator is now live.
    if (pending) {
      const user = await prisma.user.findUnique({
        where: { id: pending.sub },
        select: { id: true, email: true, name: true, role: true, tokenVersion: true, archivedAt: true },
      })
      if (!user || user.role === 'TRADER' || user.archivedAt) {
        return jsonError('Staff role required', 403)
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
        recoveryCodes: result.recoveryCodes,
        secondFactor: 'enrolled',
      })
      void recordActivity({
        actorId: user.id,
        action: 'STAFF_LOGIN',
        request,
        metadata: { role: user.role, secondFactor: 'enrolled' },
      })
      return applySessionCookie(response, token)
    }

    return NextResponse.json({ recoveryCodes: result.recoveryCodes, secondFactor: 'enrolled' })
  } catch (error) {
    return safeError(error)
  }
}
