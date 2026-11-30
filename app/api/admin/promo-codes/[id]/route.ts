import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, context: Context) {
  const { error } = await requireAdmin()
  if (error) return error

  const { id } = await context.params
  const existing = await prisma.promoCode.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Code not found.' }, { status: 404 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Request body must be an object.' }, { status: 400 })

  if (body.action === 'archive') {
    const updated = await prisma.promoCode.update({
      where: { id },
      data: { archivedAt: new Date(), active: false },
    })
    return NextResponse.json({ ok: true, archived: true, code: updated.code })
  }
  if (body.action === 'deactivate') {
    const updated = await prisma.promoCode.update({ where: { id }, data: { active: false } })
    return NextResponse.json({ ok: true, active: updated.active })
  }
  if (body.action === 'activate') {
    const updated = await prisma.promoCode.update({
      where: { id },
      data: { active: true, archivedAt: null },
    })
    return NextResponse.json({ ok: true, active: updated.active })
  }
  if (body.action === 'duplicate') {
    const suffix = Date.now().toString(36).slice(-4).toUpperCase()
    const copy = await prisma.promoCode.create({
      data: {
        code: `${existing.code}_${suffix}`,
        kind: existing.kind,
        value: existing.value,
        maxRedemptions: existing.maxRedemptions,
        perUserLimit: existing.perUserLimit,
        accountSizes: existing.accountSizes,
        challengeTypes: existing.challengeTypes,
        dailyLossTypes: existing.dailyLossTypes,
        startsAt: existing.startsAt,
        endsAt: existing.endsAt,
        active: false,
        redeemedCount: 0,
      },
    })
    return NextResponse.json({ ok: true, duplicatedId: copy.id, code: copy.code }, { status: 201 })
  }

  const data: Record<string, unknown> = {}
  if (typeof body.active === 'boolean') data.active = body.active
  if (body.maxRedemptions === null || body.maxRedemptions === '') data.maxRedemptions = null
  else if (body.maxRedemptions !== undefined) data.maxRedemptions = Number(body.maxRedemptions)
  if (body.perUserLimit !== undefined) data.perUserLimit = Number(body.perUserLimit)
  if (body.value !== undefined) data.value = Number(body.value)
  if (body.appliesToBackup !== undefined) data.appliesToBackup = Boolean(body.appliesToBackup)
  if (body.endsAt !== undefined) data.endsAt = body.endsAt ? new Date(String(body.endsAt)) : null

  const updated = await prisma.promoCode.update({ where: { id }, data })
  return NextResponse.json({ ok: true, active: updated.active })
}
