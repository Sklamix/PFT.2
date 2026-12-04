import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireTrader } from '@/lib/trader/auth'
import { countryByValue, residenceRestrictionError } from '@/lib/countries'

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

  // The modal PATCHes this endpoint while the buyer is still filling the form, so
  // an empty country is normal and must not be rejected. A *present* country is
  // validated: an unresolvable value is refused, and a restricted jurisdiction is
  // refused before it can be remembered as the default for the next purchase.
  const rawCountry = typeof body.country === 'string' ? body.country.trim() : ''
  const residence = rawCountry ? countryByValue(rawCountry) : null
  if (rawCountry && !residence) {
    return NextResponse.json({ error: 'Select a valid country of residence.' }, { status: 400 })
  }
  const residenceBlock = residenceRestrictionError(residence?.code)
  if (residenceBlock) {
    return NextResponse.json({ error: residenceBlock }, { status: 403 })
  }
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
