import { NextResponse } from 'next/server'
import { getAdminSession, getPendingAuth } from '@/lib/admin/auth'
import { safeError } from '@/lib/admin/http'
import { readTotpStatus } from '@/lib/admin/totp-store'
import { secondFactorRequired } from '@/lib/admin/totp'

/**
 * Reports the second-factor state for the signed-in (or half-signed-in) staff
 * member, so the desk UI knows whether to show the security panel.
 */
export async function GET() {
  try {
    const session = await getAdminSession()
    const pending = session ? null : await getPendingAuth()
    const actor = session ?? pending
    if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const status = await readTotpStatus(actor.sub)
    return NextResponse.json({
      enabled: status?.enabled ?? false,
      enrollmentStarted: status?.enrollmentStarted ?? false,
      recoveryCodesLeft: status?.recoveryCodesLeft ?? 0,
      enabledAt: status?.enabledAt ?? null,
      required: secondFactorRequired(),
      pending: Boolean(pending),
    })
  } catch (error) {
    return safeError(error)
  }
}
