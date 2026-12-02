import { NextResponse } from 'next/server'
import { getAvailablePayCurrencies, getProviderCurrencies } from '@/lib/payments/nowpayments-invoice'

export const dynamic = 'force-dynamic'

/** Public list of crypto currencies we can actually receive at checkout. */
export async function GET() {
  const currencies = await getAvailablePayCurrencies()
  const providerCurrencies = await getProviderCurrencies()
  return NextResponse.json(
    { currencies, providerCurrencies },
    { headers: { 'Cache-Control': 'public, max-age=600' } },
  )
}
