import { NextResponse } from 'next/server'
import { enforceRequestRateLimit } from '@/lib/security/request-rate-limit'
import { requireTrader } from '@/lib/trader/auth'
import { getQuoteSnapshots } from '@/lib/trading/market-quotes'

export const dynamic = 'force-dynamic'

// The terminal polls every 2s (30/min). Leave headroom for retries and tab
// switches, but cap a runaway client before it burns the Fluid CPU budget.
const QUOTES_LIMIT = 45
const QUOTES_WINDOW_MS = 60_000

export async function GET() {
  const { session, error } = await requireTrader()
  if (error) return error

  const limited = await enforceRequestRateLimit({
    key: `trading:quotes:${session.sub}`,
    limit: QUOTES_LIMIT,
    windowMs: QUOTES_WINDOW_MS,
  })
  if (limited) return limited

  try {
    const quotes = await getQuoteSnapshots()
    return NextResponse.json(
      {
        quotes: quotes.map((quote) => ({
          symbol: quote.symbol,
          mid: quote.mid,
          bid: quote.bid,
          ask: quote.ask,
          source: quote.source,
          providerTime: new Date(quote.providerTime).toISOString(),
          updatedAt: new Date(quote.updatedAt).toISOString(),
        })),
        asOf: Date.now(),
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    )
  } catch (error) {
    console.error('[pft market quotes] Failed to load live quotes', error)
    if (error instanceof Error && error.message === 'No fresh market quotes available') {
      // A closed or stalled market is a normal state for the terminal, not an HTTP failure.
      return NextResponse.json(
        { quotes: [], asOf: Date.now() },
        { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
      )
    }
    return NextResponse.json({ error: 'Live market quotes are unavailable' }, { status: 503 })
  }
}
