import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { OFFER_IMAGE_MIMES, type OfferImageMime } from '@/lib/offers/image'

export const dynamic = 'force-dynamic'

/** Public marketing banner: no auth, whitelisted content type, immutable bytes. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const offer = await prisma.promoOffer.findUnique({
    where: { id },
    select: { imageBytes: true, imageMimeType: true, archivedAt: true },
  })
  if (!offer?.imageBytes || !offer.imageMimeType || offer.archivedAt) {
    return NextResponse.json({ error: 'Image not found' }, { status: 404 })
  }
  const mime = OFFER_IMAGE_MIMES.includes(offer.imageMimeType as OfferImageMime) ? offer.imageMimeType : null
  if (!mime) return NextResponse.json({ error: 'Image not found' }, { status: 404 })

  return new NextResponse(new Uint8Array(offer.imageBytes), {
    headers: {
      'Content-Type': mime,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
