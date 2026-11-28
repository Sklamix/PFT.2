import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireTrader } from '@/lib/trader/auth'
import { selectActiveOffer, toActiveOffer } from '@/lib/offers/active'

export const dynamic = 'force-dynamic'

/** One active offer or null — no placeholder card when nothing is configured. */
export async function GET() {
  const { error } = await requireTrader()
  if (error) return error

  const offers = await prisma.promoOffer.findMany({
    where: { active: true, archivedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 20,
  })
  const selected = selectActiveOffer(offers)
  return NextResponse.json({ offer: selected ? toActiveOffer(selected) : null }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
