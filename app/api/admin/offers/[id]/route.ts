import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin/auth'
import { DELETION_HINT, deletionBlocked } from '@/lib/offers/delete-guard'

export const dynamic = 'force-dynamic'

type PatchInput = Partial<{
  title: string
  body: string | null
  ctaLabel: string
  targetUrl: string
  tone: string
  startsAt: string | null
  endsAt: string | null
  active: boolean
  sortOrder: number
  archive: boolean
}>

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin()
  if (error) return error

  const { id } = await params
  const existing = await prisma.promoOffer.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Offer not found' }, { status: 404 })

  const body = (await request.json().catch(() => null)) as PatchInput | null
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Request body must be an object.' }, { status: 400 })
  }

  const data: {
    title?: string
    body?: string | null
    ctaLabel?: string
    targetUrl?: string
    tone?: string
    startsAt?: Date | null
    endsAt?: Date | null
    active?: boolean
    sortOrder?: number
    archivedAt?: Date | null
  } = {}

  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 })
    }
    data.title = body.title.trim()
  }
  if (body.body !== undefined) data.body = typeof body.body === 'string' ? body.body.trim() || null : null
  if (body.ctaLabel !== undefined) {
    if (typeof body.ctaLabel !== 'string' || !body.ctaLabel.trim()) {
      return NextResponse.json({ error: 'CTA label is required.' }, { status: 400 })
    }
    data.ctaLabel = body.ctaLabel.trim()
  }
  if (body.targetUrl !== undefined) {
    if (typeof body.targetUrl !== 'string' || !/^https:\/\//i.test(body.targetUrl.trim())) {
      return NextResponse.json({ error: 'Target URL must be an https:// address.' }, { status: 400 })
    }
    data.targetUrl = body.targetUrl.trim()
  }
  if (body.tone !== undefined) {
    if (typeof body.tone !== 'string' || !['blue', 'green', 'violet'].includes(body.tone)) {
      return NextResponse.json({ error: 'tone must be blue, green or violet.' }, { status: 400 })
    }
    data.tone = body.tone
  }
  const parseDate = (value: string | null | undefined): Date | null | undefined => {
    if (value === undefined) return undefined
    if (value === null || value === '') return null
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) throw new Error('Invalid date.')
    return date
  }
  try {
    const startsAt = parseDate(body.startsAt)
    const endsAt = parseDate(body.endsAt)
    if (startsAt !== undefined) data.startsAt = startsAt ?? null
    if (endsAt !== undefined) data.endsAt = endsAt ?? null
  } catch (cause) {
    return NextResponse.json({ error: cause instanceof Error ? cause.message : 'Invalid date.' }, { status: 400 })
  }
  if (body.active !== undefined) data.active = body.active === true
  if (body.sortOrder !== undefined) {
    if (typeof body.sortOrder !== 'number' || !Number.isFinite(body.sortOrder)) {
      return NextResponse.json({ error: 'sortOrder must be a number.' }, { status: 400 })
    }
    data.sortOrder = Math.trunc(body.sortOrder)
  }
  if (body.archive === true) data.archivedAt = new Date()

  const offer = await prisma.promoOffer.update({ where: { id }, data })
  return NextResponse.json({ ok: true, id: offer.id })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin()
  if (error) return error
  const { id } = await params
  const existing = await prisma.promoOffer.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: 'Offer not found' }, { status: 404 })

  const grouped = await prisma.promoOfferEvent.groupBy({
    by: ['kind'],
    where: { offerId: id },
    _count: { _all: true },
  })
  const clicks = grouped.find((row) => row.kind === 'CLICK')?._count._all ?? 0
  const purchases = grouped.find((row) => row.kind === 'PURCHASE')?._count._all ?? 0
  if (deletionBlocked(clicks, purchases)) {
    return NextResponse.json(
      { error: 'This offer has click or purchase history.', clicks, purchases, hint: DELETION_HINT },
      { status: 409 },
    )
  }

  await prisma.promoOffer.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
