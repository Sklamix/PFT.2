import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin/auth'
import { detectOfferImage, MAX_OFFER_IMAGE_BYTES, readOfferImageDimensions } from '@/lib/offers/image'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Context) {
  const { error } = await requireAdmin()
  if (error) return error
  const { id } = await params
  const offer = await prisma.promoOffer.findUnique({ where: { id }, select: { id: true } })
  if (!offer) return NextResponse.json({ error: 'Offer not found' }, { status: 404 })

  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Choose an image file.' }, { status: 400 })
  if (file.size > MAX_OFFER_IMAGE_BYTES) {
    return NextResponse.json({ error: 'Image must be 2 MB or smaller.' }, { status: 413 })
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const mime = detectOfferImage(bytes)
  if (!mime) return NextResponse.json({ error: 'Only PNG, JPEG and WebP images are allowed.' }, { status: 415 })
  const dims = readOfferImageDimensions(bytes, mime)
  const imageUpdatedAt = new Date()

  const updated = await prisma.promoOffer.update({
    where: { id },
    data: {
      imageBytes: bytes,
      imageMimeType: mime,
      imageWidth: dims?.width ?? null,
      imageHeight: dims?.height ?? null,
      imageUpdatedAt,
    },
    select: { imageWidth: true, imageHeight: true, imageUpdatedAt: true },
  })
  return NextResponse.json({
    ok: true,
    width: updated.imageWidth,
    height: updated.imageHeight,
    bytes: file.size,
    updatedAt: updated.imageUpdatedAt?.toISOString() ?? null,
  })
}

export async function DELETE(_request: Request, { params }: Context) {
  const { error } = await requireAdmin()
  if (error) return error
  const { id } = await params
  await prisma.promoOffer.update({
    where: { id },
    data: { imageBytes: null, imageMimeType: null, imageWidth: null, imageHeight: null, imageUpdatedAt: null },
  })
  return NextResponse.json({ ok: true })
}
