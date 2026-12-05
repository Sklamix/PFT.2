import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { jsonError, safeError } from '@/lib/admin/http'
import { setUserAbuseFlag } from '@/lib/accounts/abuse-status'

export const dynamic = 'force-dynamic'

/**
 * Manual fraud/abuse status.
 *
 * ADMIN-only and reason-gated: this blocks resets, payouts and new purchases for
 * the trader until an admin clears it. Nothing automated ever sets or clears it —
 * unlike the risk flag, which the cron raises and expires on its own.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireAdmin()
  if (error) return error
  if (session.role !== 'ADMIN') return jsonError('Only an admin can change the abuse status.', 403)

  try {
    const { id } = await context.params
    const body = (await request.json().catch(() => ({}))) as { action?: unknown; reason?: unknown }
    if (body.action !== 'flag' && body.action !== 'clear') {
      return jsonError('action must be flag or clear.', 400)
    }
    const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
    if (reason.length < 10) return jsonError('A reason of at least 10 characters is required.', 400)

    const result = await setUserAbuseFlag({
      userId: id,
      actorId: session.sub,
      action: body.action,
      reason,
    })
    if (!result) return jsonError('Trader not found.', 404)
    return NextResponse.json(result)
  } catch (error) {
    return safeError(error)
  }
}
