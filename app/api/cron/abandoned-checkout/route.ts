import { NextResponse } from 'next/server'
import { jsonError, safeError } from '@/lib/admin/http'
import { cleanAbandonedCheckouts } from '@/lib/maintenance/abandoned-checkout'
import { safeSecretEqual } from '@/lib/security/secret-compare'

export const dynamic = 'force-dynamic'

/** Daily sweep of unpaid guest-checkout debris (7-day grace period). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const auth = request.headers.get('authorization')
  if (!secret || !auth || !safeSecretEqual(auth, `Bearer ${secret}`)) {
    return jsonError('Unauthorized cron request', 401)
  }
  try {
    return NextResponse.json({ ok: true, ...(await cleanAbandonedCheckouts()) })
  } catch (error) {
    return safeError(error)
  }
}
