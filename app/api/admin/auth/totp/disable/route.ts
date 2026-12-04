import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/admin/auth'
import { recordActivity } from '@/lib/admin/activity'
import { jsonError, safeError } from '@/lib/admin/http'
import { disableTotp } from '@/lib/admin/totp-store'
import { createReservationLimiter } from '@/lib/security/attempt-limiter'

/**
 * Turns the authenticator off. Requires a current code (or a recovery code), so
 * a stolen session alone cannot strip the second factor.
 *
 * This does not create a lockout: the next password login simply walks the
 * account through enrollment again.
 */

const attemptLimiter = createReservationLimiter({ limit: 10, windowMs: 15 * 60_000 })

export async function POST(request: Request) {
  try {
    const session = await getAdminSession()
    if (!session) return jsonError('Unauthorized', 401)

    const body = (await request.json().catch(() => ({}))) as { code?: string }
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    if (!code) return jsonError('Enter a current authenticator code to confirm')

    const reservation = await attemptLimiter.reserve(`disable:${session.sub}`).catch(() => null)
    if (!reservation) return jsonError('Verification service temporarily unavailable', 503)
    if (!reservation.granted) {
      const seconds = Math.max(1, Math.ceil(reservation.retryAfterMs / 1_000))
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        { status: 429, headers: { 'Retry-After': String(seconds) } },
      )
    }

    const disabled = await disableTotp(session.sub, code)
    if (!disabled) return jsonError('That code is not valid.', 401)

    await attemptLimiter.reset(`disable:${session.sub}`).catch(() => undefined)
    void recordActivity({ actorId: session.sub, action: 'STAFF_TOTP_DISABLED', request })
    return NextResponse.json({ ok: true, enabled: false })
  } catch (error) {
    return safeError(error)
  }
}
