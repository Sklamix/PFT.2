import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

import { isPublicAdminHost } from '@/lib/admin/host-gate'
import { publicHost } from '@/lib/app-url'

/**
 * Defense in depth for the operations surface.
 *
 * `proxy.ts` already hides `/api/admin/*` on the public host when `OPS_HOST` is
 * configured. That gate is env-dependent, though: with `OPS_HOST` unset it is
 * deliberately inert ("rollout mode"), which leaves the routes behind only the
 * session check. This guard does not depend on that variable. In production it
 * denies the canonical public host (and `www.`) unconditionally.
 *
 * `ops.professionalfundedtrader.com`, Vercel preview hosts and localhost are
 * unaffected.
 */
export async function publicOriginBlock(): Promise<NextResponse | null> {
  if (process.env.NODE_ENV !== 'production' && process.env.VERCEL_ENV !== 'production') return null

  let headerList: Headers
  try {
    headerList = await headers()
  } catch {
    // No request context (build-time evaluation, bare script) — nothing to guard.
    return null
  }

  // On Vercel the custom domain can arrive in `x-forwarded-host` while `host`
  // holds the deployment name, so both must be checked.
  const hosts = [headerList.get('x-forwarded-host'), headerList.get('host')]
  if (hosts.some((host) => isPublicAdminHost(host, publicHost()))) {
    return new NextResponse(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
      },
    })
  }
  return null
}
