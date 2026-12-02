import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireTrader } from '@/lib/trader/auth'
import { countryByValue } from '@/lib/countries'

export const dynamic = 'force-dynamic'

/** Checkout defaults remembered on the trader account. Guest checkout returns 401. */
export async function GET() {
  const { session, error } = await requireTrader()
  if (error) return error
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { country: true, preferFrozenBackup: true, checkoutTermsAcceptedAt: true, preferredPayCurrency: true },
  })
  return NextResponse.json({
    preferences: {
      country: user?.country ?? '',
      hasFrozenBackup: user?.preferFrozenBackup ?? false,
      termsAccepted: Boolean(user?.checkoutTermsAcceptedAt),
      payCurrency: user?.preferredPayCurrency ?? '',
    },
  })
}

export async function PATCH(request: Request) {
  const { session, error } = await requireTrader()
  if (error) return error
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  const residence = countryByValue(typeof body.country === 'string' ? body.country : '')
  const country = residence?.code ?? ''
  const hasFrozenBackup = body.hasFrozenBackup === true
  const termsAccepted = body.termsAccepted === true
  const payCurrency = typeof body.payCurrency === 'string' && /^[a-z0-9]{3,20}$/.test(body.payCurrency.trim())
    ? body.payCurrency.trim().toLowerCase()
    : ''

  await prisma.user.update({
    where: { id: session.sub },
    data: {
      ...(country ? { country } : {}),
      preferFrozenBackup: hasFrozenBackup,
      ...(termsAccepted ? { checkoutTermsAcceptedAt: new Date() } : {}),
      preferredPayCurrency: payCurrency || null,
    },
  })
  return NextResponse.json({ ok: true })
}
