import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireTrader } from '@/lib/trader/auth'
import { recordActivity } from '@/lib/admin/activity'

export const dynamic = 'force-dynamic'

/**
 * Cancels a PENDING order created from a different browser session or with a
 * mistyped email. Knowing both the order id and the email used at checkout is
 * the proof of ownership; no other order data is exposed.
 */
export async function POST(request: Request) {
  const { session, error } = await requireTrader()
  if (error) return error

  const body = (await request.json().catch(() => null)) as { orderId?: unknown; email?: unknown } | null
  const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : ''
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!orderId || !email) {
    return NextResponse.json({ error: 'Enter the order ID and the email used at checkout.' }, { status: 400 })
  }

  const order = await prisma.order.findUnique({
    where: { providerOrderId: orderId },
    select: { id: true, userId: true, status: true, providerOrderId: true, rawPayload: true, user: { select: { email: true } } },
  })
  if (!order) return NextResponse.json({ error: 'No order with that ID.' }, { status: 404 })

  const payload = order.rawPayload && typeof order.rawPayload === 'object' && !Array.isArray(order.rawPayload)
    ? (order.rawPayload as Record<string, unknown>)
    : {}
  const checkoutEmail = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
  if (checkoutEmail !== email && order.user.email.toLowerCase() !== email) {
    return NextResponse.json({ error: 'The email does not match this order.' }, { status: 403 })
  }
  if (order.status !== 'PENDING') {
    return NextResponse.json({ error: 'Only pending orders can be cancelled.' }, { status: 409 })
  }

  await prisma.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } })
  await recordActivity({
    actorId: session.sub,
    action: 'ORDER_CANCELLED',
    request,
    metadata: { orderId: order.providerOrderId, internalId: order.id, via: 'reference' },
  })
  return NextResponse.json({ status: 'CANCELLED' })
}
