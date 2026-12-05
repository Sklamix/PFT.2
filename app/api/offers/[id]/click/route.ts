import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { requireTrader } from '@/lib/trader/auth'
import { isOfferVisible } from '@/lib/offers/active'
import { CONSENT_COOKIE, hasOptionalConsent } from '@/lib/consent'

export const dynamic = 'force-dynamic'

/**
 * Records the click and only then redirects to the stored URL.
 *
 * GET is the method the sidebar card actually uses (`<a href>`), so both verbs
 * share one handler: a click on a promo card must never land on a 405.
 */
async function recordClickAndRedirect(id: string) {
  const { session, error } = await requireTrader()
  if (error || !session) return error ?? NextResponse.json({ error: 'Sign in to continue' }, { status: 401 })

  const offer = await prisma.promoOffer.findUnique({ where: { id } })
  if (!offer || !isOfferVisible(offer)) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 })
  }

  await prisma.promoOfferEvent.create({
    data: { offerId: offer.id, kind: 'CLICK', userId: session.sub },
  })

  const response = NextResponse.redirect(new URL(offer.targetUrl), 302)
  // Attribution is non-essential; the redirect works identically without it.
  const consent = (await cookies()).get(CONSENT_COOKIE)?.value
  if (!hasOptionalConsent(consent)) return response
  response.cookies.set('pft_offer', offer.id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  })
  return response
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return recordClickAndRedirect(id)
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return recordClickAndRedirect(id)
}
