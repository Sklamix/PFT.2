import { NextResponse } from 'next/server'
import QRCode from 'qrcode'
import { getAdminSession, getPendingAuth } from '@/lib/admin/auth'
import { recordActivity } from '@/lib/admin/activity'
import { jsonError, safeError } from '@/lib/admin/http'
import { beginTotpEnrollment, readTotpStatus } from '@/lib/admin/totp-store'

/**
 * Starts (or restarts) authenticator enrollment.
 *
 * Accepted actors:
 *   - a pending session that was just created with `enroll: true` (first login), or
 *   - a fully verified staff session rotating its authenticator.
 *
 * An account that already has an active authenticator is refused: otherwise a
 * stolen session could call this endpoint to wipe the second factor and leave
 * the account protected by a password alone. It must be disabled explicitly
 * with a current code first.
 */

async function resolveActor() {
  const session = await getAdminSession()
  if (session) return { sub: session.sub, email: session.email }
  const pending = await getPendingAuth()
  if (pending) return { sub: pending.sub, email: pending.email }
  return null
}

export async function POST(request: Request) {
  try {
    const actor = await resolveActor()
    if (!actor) return jsonError('Sign in first', 401)

    const status = await readTotpStatus(actor.sub)
    if (!status) return jsonError('Authenticator storage unavailable', 503)
    if (status.enabled) {
      return jsonError(
        'An authenticator is already active for this account. Turn it off with a current code before adding a new one.',
        409,
      )
    }

    const enrollment = await beginTotpEnrollment(actor.sub, actor.email)
    if (!enrollment) return jsonError('Authenticator storage unavailable', 503)

    // Rendered server-side so the secret never has to reach a third-party QR service.
    const qrDataUrl = await QRCode.toDataURL(enrollment.otpauthUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 240,
    })

    void recordActivity({
      actorId: actor.sub,
      action: 'STAFF_TOTP_ENROLLMENT_STARTED',
      request,
    })

    return NextResponse.json({
      secret: enrollment.secret,
      otpauthUrl: enrollment.otpauthUrl,
      qrDataUrl,
    })
  } catch (error) {
    return safeError(error)
  }
}
