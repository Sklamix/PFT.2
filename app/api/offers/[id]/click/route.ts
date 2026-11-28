import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireTrader } from '@/lib/trader/auth'
import { isOfferVisible } from '@/lib/offers/active'

export const dynamic = 'force-dynamic'

/** Records the click and only then redirects to the stored URL. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireTrader()
  if (error || !session) return error ?? NextResponse.json({ error: 'Sign in to continue' }, { status: 401 })

  const { id } = await params
  const offer = await prisma.promoOffer.findUnique({ where: { id } })
  if (!offer || !isOfferVisible(offer)) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 })
  }

  await prisma.promoOfferEvent.create({
    data: { offerId: offer.id, kind: 'CLICK', userId: session.sub },
  })

  const response = NextResponse.redirect(new URL(offer.targetUrl), 302)
  response.cookies.set('pft_offer', offer.id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  })
  return response
}
