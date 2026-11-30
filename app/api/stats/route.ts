import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/admin/auth'
import { DEFAULT_PLATFORM_STATS, FALLBACK_PUBLIC_STATS } from '@/lib/stats/defaults'
import { getPublicStats } from '@/lib/stats/public-stats'

export const dynamic = 'force-dynamic'

/**
 * Public proof feed. `payouts`, `proofs` and `certificates` are aggregates of real
 * rows, so they are served to everyone.
 *
 * The `stats` counters are different: `PlatformStats` can carry a hand-entered
 * baseline that no individual payout backs up (the production row reports millions
 * while `proofs.total` is zero). Marketing surfaces deliberately never read it, and
 * a public endpoint must not hand out a total that contradicts the payout feed it
 * sits next to. Only an authenticated staff session sees the real counters — that
 * is what the admin payouts panel uses.
 */
export async function GET() {
  try {
    const payload = await getPublicStats(16)
    const staff = await getAdminSession()
    const body = staff ? payload : { ...payload, stats: DEFAULT_PLATFORM_STATS }

    return NextResponse.json(body, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('[pft stats] Falling back to bundled payout data', error)
    return NextResponse.json(FALLBACK_PUBLIC_STATS, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }
}
