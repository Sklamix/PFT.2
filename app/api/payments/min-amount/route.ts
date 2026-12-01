import { NextResponse } from 'next/server'
import { getMinPayAmount, isSupportedPayCurrency, PAY_CURRENCY } from '@/lib/payments/nowpayments-invoice'

export const dynamic = 'force-dynamic'

/** Server-side read of the provider's dynamic minimum, used by checkout preflight. */
export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get('currency')?.trim().toLowerCase() || PAY_CURRENCY
  if (!isSupportedPayCurrency(requested)) {
    return NextResponse.json({ error: 'Unsupported payment currency.' }, { status: 400 })
  }
  const minAmountUsd = await getMinPayAmount(requested)
  return NextResponse.json(
    { currency: requested, minAmountUsd },
    { headers: { 'Cache-Control': 'public, max-age=300' } },
  )
}
