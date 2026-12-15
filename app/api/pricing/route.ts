import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { PRICE_LIST } from '@/lib/pricing/price-list'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Pricing database is not configured.' }, { status: 503 })
  }

  const challengeType = new URL(request.url).searchParams.get('challengeType')
  if (challengeType && challengeType !== '1-STEP' && challengeType !== '2-STEP') {
    return NextResponse.json({ error: 'challengeType must be 1-STEP or 2-STEP.' }, { status: 400 })
  }

  try {
    const prices = await prisma.challengePricing.findMany({
      where: {
        ...(challengeType ? { challengeType } : { challengeType: { in: ['1-STEP', '2-STEP'] } }),
        dailyLossType: challengeType === '1-STEP' ? 4 : challengeType === '2-STEP' ? { in: [3, 5] } : { in: [3, 4, 5] },
      },
      select: { accountSize: true, challengeType: true, dailyLossType: true, price: true, updatedAt: true },
      orderBy: [{ challengeType: 'asc' }, { accountSize: 'asc' }, { dailyLossType: 'asc' }],
    })
    return NextResponse.json({ challengeType: challengeType ?? 'ALL', prices })
  } catch (error) {
    // A quota or network outage must not put a 500 in the browser console on
    // every public page. The bundled list is the same seed the DB is built from.
    console.warn('Challenge pricing DB unavailable; using bundled price list', error)
    const fallback = PRICE_LIST.filter(
      (row) =>
        (!challengeType || row.challengeType === challengeType) &&
        (challengeType === '1-STEP' ? row.dailyLossType === 4 : challengeType === '2-STEP' ? row.dailyLossType === 3 || row.dailyLossType === 5 : true),
    ).map((row) => ({ ...row, updatedAt: null }))
    return NextResponse.json({ challengeType: challengeType ?? 'ALL', prices: fallback, source: 'bundled' })
  }
}
