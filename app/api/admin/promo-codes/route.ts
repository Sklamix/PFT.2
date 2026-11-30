import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { prisma } from '@/lib/prisma'
import { PAID_ORDER_STATUS } from '@/lib/promo/stats'

export const dynamic = 'force-dynamic'

function normalizeCode(value: unknown): string {
  return typeof value === 'string' ? value.trim().toUpperCase() : ''
}

function parseArrays(body: Record<string, unknown>) {
  const ints = (key: string) =>
    Array.isArray(body[key]) ? (body[key] as unknown[]).filter((v): v is number => typeof v === 'number' && Number.isInteger(v)) : []
  const strings = (key: string) =>
    Array.isArray(body[key]) ? (body[key] as unknown[]).filter((v): v is string => typeof v === 'string') : []
  return {
    accountSizes: ints('accountSizes'),
    challengeTypes: strings('challengeTypes').filter((v) => v === '1-STEP' || v === '2-STEP'),
    dailyLossTypes: ints('dailyLossTypes').filter((v) => v === 3 || v === 5),
  }
}

function parsePromoInput(body: Record<string, unknown>) {
  const code = normalizeCode(body.code)
  const kind = body.kind === 'PERCENT' || body.kind === 'FIXED' ? body.kind : null
  const value = typeof body.value === 'number' ? body.value : Number(body.value)
  if (!code) return { error: 'Code is required.' as const }
  if (!kind) return { error: 'Kind must be PERCENT or FIXED.' as const }
  if (!Number.isFinite(value) || value <= 0 || (kind === 'PERCENT' && value > 100)) {
    return { error: 'Invalid discount value.' as const }
  }
  const maxRedemptions =
    body.maxRedemptions == null || body.maxRedemptions === ''
      ? null
      : Number.isInteger(Number(body.maxRedemptions)) && Number(body.maxRedemptions) > 0
        ? Number(body.maxRedemptions)
        : null
  const perUserLimit = Number.isInteger(Number(body.perUserLimit)) && Number(body.perUserLimit) > 0
    ? Number(body.perUserLimit)
    : 1
  const dateOrNull = (key: string) => {
    const raw = body[key]
    if (typeof raw !== 'string' || !raw.trim()) return null
    const date = new Date(raw)
    return Number.isNaN(date.getTime()) ? null : date
  }
  return {
    data: {
      code,
      kind,
      value,
      maxRedemptions,
      perUserLimit,
      appliesToBackup: body.appliesToBackup !== false,
      startsAt: dateOrNull('startsAt'),
      endsAt: dateOrNull('endsAt'),
      active: body.active !== false,
      ...parseArrays(body),
    },
  }
}

/** All codes, including archived ones, with redemption statistics. */
export async function GET() {
  const { error } = await requireAdmin()
  if (error) return error

  const codes = await prisma.promoCode.findMany({
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: { redemptions: { select: { amountOff: true } } },
  })
  const revenue = await prisma.order.findMany({
    where: { promoCodeId: { in: codes.map((code) => code.id) }, status: PAID_ORDER_STATUS },
    select: { promoCodeId: true, amount: true },
  })
  const revenueByCode = new Map<string, number>()
  for (const row of revenue) {
    if (row.promoCodeId) revenueByCode.set(row.promoCodeId, (revenueByCode.get(row.promoCodeId) ?? 0) + Number(row.amount))
  }

  return NextResponse.json({
    codes: codes.map((code) => ({
      id: code.id,
      code: code.code,
      kind: code.kind,
      value: Number(code.value),
      maxRedemptions: code.maxRedemptions,
      redeemedCount: code.redeemedCount,
      perUserLimit: code.perUserLimit,
      accountSizes: code.accountSizes,
      challengeTypes: code.challengeTypes,
      dailyLossTypes: code.dailyLossTypes,
      startsAt: code.startsAt,
      endsAt: code.endsAt,
      active: code.active,
      archivedAt: code.archivedAt,
      totalDiscount: code.redemptions.reduce((sum, row) => sum + Number(row.amountOff), 0),
      revenue: revenueByCode.get(code.id) ?? 0,
    })),
  })
}

export async function POST(request: Request) {
  const { session, error } = await requireAdmin()
  if (error || !session) return error ?? NextResponse.json({ error: 'Admin required' }, { status: 403 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Request body must be an object.' }, { status: 400 })
  const parsed = parsePromoInput(body)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  try {
    const created = await prisma.promoCode.create({
      data: { ...parsed.data, createdById: session.sub },
    })
    return NextResponse.json({ code: { ...created, value: Number(created.value) } }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'A code with that name already exists.' }, { status: 400 })
  }
}
