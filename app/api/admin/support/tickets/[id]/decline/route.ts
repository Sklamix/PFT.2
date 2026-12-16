import { NextResponse } from 'next/server'

import { requireSupportWrite } from '@/lib/support/http'
import { assertSameOrigin } from '@/lib/security/csrf'
import { declineSupportTicket } from '@/lib/support/service'
import { handleSupportError } from '@/lib/support/http'

export const dynamic = 'force-dynamic'

/**
 * Decline an unassigned ticket. The worker is remembered on the ticket, so it
 * leaves their available queue and never pushes to them again.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireSupportWrite()
  if (error) return error

  const originError = assertSameOrigin(_request)
  if (originError) return originError

  try {
    const { id } = await context.params
    const result = await declineSupportTicket({
      ref: id,
      actorId: session.sub,
      request: _request,
    })
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json({ ok: true, duplicate: result.duplicate })
  } catch (cause) {
    return handleSupportError(cause)
  }
}
