import { NextResponse } from 'next/server'

import { reserveRateLimit } from '@/lib/security/rate-limit-store'

/**
 * Request-rate limiter for authenticated, high-frequency API routes.
 *
 * Uses the same durable, atomic bucket as the login limiters, so the decision
 * is consistent across serverless instances. Unlike login failures these
 * reservations are never released — every admitted request consumes budget.
 *
 * Fail-open by design: a missing/unreachable rate-limit store must never take
 * the trading terminal down. The event is logged so the outage is visible.
 */
export async function enforceRequestRateLimit(input: {
  key: string
  limit: number
  windowMs: number
}): Promise<NextResponse | null> {
  try {
    const state = await reserveRateLimit(input.key, input.limit, input.windowMs)
    if (state.count <= input.limit) return null

    const retryAfter = Math.max(1, Math.ceil((state.resetAt - Date.now()) / 1000))
    return NextResponse.json(
      { error: 'Too many requests. Slow down and try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    console.warn('[pft rate-limit] request limiter unavailable, allowing request', error)
    return null
  }
}
