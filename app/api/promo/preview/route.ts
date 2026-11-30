import { NextResponse } from 'next/server'
import { FROZEN_BACKUP_RATE, STATIC_DRAWDOWN_PREMIUM, getCheckoutTotal } from '@/lib/challenges'
import { prisma } from '@/lib/prisma'
import { priceFromPricingRow } from '@/lib/pricing/preview-price'
import { PROMO_REASON_MESSAGE, validatePromo } from '@/lib/promo/validate'
import { clientIp } from '@/lib/security/client-ip'
import { reserveRateLimit } from '@/lib/security/rate-limit-store'

export const dynamic = 'force-dynamic'

const WINDOW_MS = 60_000
const PREVIEWS_PER_WINDOW = 20

export async function POST(request: Request) {
  try {
    const { count } = await reserveRateLimit(`promo-preview:${clientIp(request)}`, PREVIEWS_PER_WINDOW, WINDOW_MS)
    if (count > PREVIEWS_PER_WINDOW) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 })
  } catch {
    // Rate limiting is best-effort; the validator itself stays fail-closed.
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  const code = typeof body.code === 'string' ? body.code : ''
  const accountSize = body.accountSize
  const challengeType = body.challengeType === '1-STEP' ? '1-STEP' : body.challengeType === '2-STEP' ? '2-STEP' : null
  const dailyLossType = body.dailyLossType === 3 || body.dailyLossType === 4 || body.dailyLossType === 5
    ? body.dailyLossType
    : null
  if (!challengeType || !dailyLossType || typeof accountSize !== 'number') {
    return NextResponse.json({ error: 'Select a valid plan.' }, { status: 400 })
  }

  const row = await prisma.challengePricing.findUnique({
    where: {
      accountSize_challengeType_dailyLossType: { accountSize, challengeType, dailyLossType },
    },
    select: { price: true },
  })
  const base = priceFromPricingRow(row ? Number(row.price) : null)
  if (base == null) return NextResponse.json({ error: 'Dynamic challenge pricing is temporarily unavailable.' }, { status: 503 })
  const fee = Math.round(base * (body.drawdownMode === 'static' ? 1 + STATIC_DRAWDOWN_PREMIUM : 1))
  const hasFrozenBackup = body.hasFrozenBackup === true
  const frozenBackupPrice = hasFrozenBackup ? Math.round(fee * FROZEN_BACKUP_RATE * 100) / 100 : 0
  const total = getCheckoutTotal(fee, hasFrozenBackup)

  const result = await validatePromo(code, { accountSize, challengeType, dailyLossType, backupAmount: frozenBackupPrice }, total)
  if (!result.ok) {
    return NextResponse.json(
      {
        reason: result.reason,
        error: PROMO_REASON_MESSAGE[result.reason],
        scope: result.scope,
        endsAt: result.endsAt?.toISOString() ?? null,
        redeemedCount: result.redeemedCount,
        maxRedemptions: result.maxRedemptions,
      },
      { status: 400 },
    )
  }
  return NextResponse.json({
    amountOff: result.amountOff,
    totalAfter: result.totalAfter,
    appliesToBackup: result.appliesToBackup,
  })
}
