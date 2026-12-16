import { NextResponse } from 'next/server'

import { requireSupportWrite } from '@/lib/support/http'
import { assertSameOrigin } from '@/lib/security/csrf'
import { claimSupportTicket } from '@/lib/support/service'
import { handleSupportError } from '@/lib/support/http'

export const dynamic = 'force-dynamic'

/**
 * Accept an unassigned ticket as an order. The first accept wins; the ticket
 * becomes read-only for every other staff member from this point on.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireSupportWrite()
  if (error) return error

  const originError = assertSameOrigin(_request)
  if (originError) return originError

  try {
    const { id } = await context.params
    const result = await claimSupportTicket({
      ref: id,
      actorId: session.sub,
      request: _request,
    })
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json({ ticket: result.ticket })
  } catch (cause) {
    return handleSupportError(cause)
  }
}
