import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin/auth'

export const dynamic = 'force-dynamic'

/** All offers, including archived ones, with SQL-side event statistics. */
export async function GET() {
  const { error } = await requireAdmin()
  if (error) return error

  const offers = await prisma.promoOffer.findMany({
    orderBy: [{ createdAt: 'desc' }],
    take: 200,
  })
  const grouped = await prisma.promoOfferEvent.groupBy({
    by: ['offerId', 'kind'],
    where: { offerId: { in: offers.map((offer) => offer.id) } },
    _count: { _all: true },
    _sum: { amount: true },
  })
  const stats = new Map(grouped.map((row) => [`${row.offerId}:${row.kind}`, row]))

  return NextResponse.json({
    offers: offers.map((offer) => {
      const clicks = stats.get(`${offer.id}:CLICK`) ?._count._all ?? 0
      const purchases = stats.get(`${offer.id}:PURCHASE`) ?._count._all ?? 0
      const revenue = Number(stats.get(`${offer.id}:PURCHASE`) ?._sum.amount ?? 0)
      return {
        id: offer.id,
        title: offer.title,
        body: offer.body,
        ctaLabel: offer.ctaLabel,
        targetUrl: offer.targetUrl,
        tone: offer.tone,
        startsAt: offer.startsAt,
        endsAt: offer.endsAt,
        active: offer.active,
        sortOrder: offer.sortOrder,
        archivedAt: offer.archivedAt,
        hasImage: Boolean(offer.imageBytes),
        imageWidth: offer.imageWidth,
        imageHeight: offer.imageHeight,
        imageUpdatedAt: offer.imageUpdatedAt?.toISOString() ?? null,
        createdAt: offer.createdAt,
        clicks,
        purchases,
        revenue,
        conversion: clicks > 0 ? Math.round((purchases / clicks) * 1000) / 10 : null,
      }
    }),
  })
}

type CreateInput = {
  title?: unknown
  body?: unknown
  ctaLabel?: unknown
  targetUrl?: unknown
  tone?: unknown
  startsAt?: unknown
  endsAt?: unknown
  active?: unknown
  sortOrder?: unknown
}

/** Creates an offer. An empty targetUrl is rejected — a card must have a destination. */
export async function POST(request: Request) {
  const { session, error } = await requireAdmin()
  if (error || !session) return error ?? NextResponse.json({ error: 'Admin required' }, { status: 403 })

  const body = (await request.json().catch(() => null)) as CreateInput | null
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Request body must be an object.' }, { status: 400 })
  }
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const targetUrl = typeof body.targetUrl === 'string' ? body.targetUrl.trim() : ''
  if (!title) return NextResponse.json({ error: 'Title is required.' }, { status: 400 })
  if (!targetUrl || !/^https:\/\//i.test(targetUrl)) {
    return NextResponse.json({ error: 'Target URL must be an https:// address.' }, { status: 400 })
  }
  const tone = typeof body.tone === 'string' ? body.tone : 'blue'
  if (!['blue', 'green', 'violet'].includes(tone)) {
    return NextResponse.json({ error: 'tone must be blue, green or violet.' }, { status: 400 })
  }
  const parseDate = (value: unknown) => {
    if (value == null || value === '') return null
    const date = new Date(String(value))
    return Number.isNaN(date.getTime()) ? null : date
  }
  const startsAt = parseDate(body.startsAt)
  const endsAt = parseDate(body.endsAt)
  if ((body.startsAt != null && body.startsAt !== '' && !startsAt) || (body.endsAt != null && body.endsAt !== '' && !endsAt)) {
    return NextResponse.json({ error: 'Invalid date.' }, { status: 400 })
  }

  const offer = await prisma.promoOffer.create({
    data: {
      title,
      body: typeof body.body === 'string' ? body.body.trim() || null : null,
      ctaLabel: typeof body.ctaLabel === 'string' && body.ctaLabel.trim() ? body.ctaLabel.trim() : 'Learn more',
      targetUrl,
      tone,
      startsAt,
      endsAt,
      active: body.active === true,
      sortOrder: typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder) ? Math.trunc(body.sortOrder) : 0,
      createdById: session.sub,
    },
  })
  return NextResponse.json({ offer: { id: offer.id } }, { status: 201 })
}
