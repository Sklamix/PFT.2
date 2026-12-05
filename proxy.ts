import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { adminCookieNames } from '@/lib/admin/constants'
import { isOpsHost } from '@/lib/admin/host-gate'
import { TRADER_COOKIE } from '@/lib/trader/constants'

/**
 * Constant-time-ish string compare. Edge runtime has no `crypto.timingSafeEqual`,
 * and the length leak of this loop is irrelevant for a shared gate credential.
 */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return diff === 0
}

/**
 * Optional HTTP Basic Auth gate in front of the whole operations surface.
 *
 * This is the layer that keeps scanners and drive-by traffic out BEFORE any
 * application code runs. It is env-gated: set ADMIN_BASIC_AUTH_USER and
 * ADMIN_BASIC_AUTH_PASS to switch it on. Leave them unset and the gate is a
 * no-op (the TOTP login still applies).
 */
function basicAuthSatisfied(request: NextRequest): boolean {
  const user = process.env.ADMIN_BASIC_AUTH_USER
  const pass = process.env.ADMIN_BASIC_AUTH_PASS
  if (!user || !pass) return true

  const header = request.headers.get('authorization') ?? ''
  if (!header.toLowerCase().startsWith('basic ')) return false
  let decoded: string
  try {
    decoded = atob(header.slice(6).trim())
  } catch {
    return false
  }
  const separator = decoded.indexOf(':')
  if (separator < 0) return false
  return safeEqual(decoded.slice(0, separator), user) && safeEqual(decoded.slice(separator + 1), pass)
}

function basicAuthChallenge() {
  return new NextResponse('Authentication required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="PFT Operations", charset="UTF-8"',
      'Cache-Control': 'no-store',
    },
  })
}

/**
 * A 404 answers nothing; a redirect to a login confirms that something is here.
 * This runs before every other check, including the cookie redirect, so the
 * public origin behaves like a site with no admin surface at all.
 *
 * The proxy cannot render `app/not-found.tsx`, so it rewrites to a route that
 * calls `notFound()`. The browser keeps the original URL and Next renders our
 * own branded 404 page with a genuine 404 status.
 */
function surfaceNotFound(request: NextRequest) {
  return NextResponse.rewrite(new URL('/no-route', request.url), {
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  // Once OPS_HOST is configured, admin and staff paths exist only there. Until
  // then the gate is inert (rollout mode) so the desk keeps working.
  const onOpsHost = isOpsHost({
    host: request.headers.get('host'),
    configuredOpsHost: process.env.OPS_HOST,
    nodeEnv: process.env.NODE_ENV,
  })

  // The support desk (/staff) is a staff surface too: it must sit behind the
  // same outer gate, even though the page also checks the session itself.
  const isAdminSurface =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/api/admin/') ||
    pathname === '/staff' ||
    pathname.startsWith('/staff/')
  if (isAdminSurface && !onOpsHost) {
    return surfaceNotFound(request)
  }

  // Both hostnames point at the same deployment. On the operations host the
  // root is the desk, not a second copy of the public marketing site.
  if (onOpsHost && process.env.OPS_HOST && pathname === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/admin'
    return NextResponse.redirect(url)
  }

  if (isAdminSurface && !basicAuthSatisfied(request)) {
    return basicAuthChallenge()
  }

  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    const hasSession = adminCookieNames().some((name) => Boolean(request.cookies.get(name)?.value))
    if (!hasSession) {
      const url = request.nextUrl.clone()
      url.pathname = '/admin/login'
      return NextResponse.redirect(url)
    }
  }
  // Cookie presence gates the pages; the session itself is verified by every /api/trading/* and /api/auth/me call.
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/') || pathname.startsWith('/profile/')) {
    if (!request.cookies.get(TRADER_COOKIE)?.value) {
      const url = request.nextUrl.clone()
      url.pathname = '/auth/login'
      url.search = `?next=${encodeURIComponent(pathname + search)}`
      return NextResponse.redirect(url)
    }
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/',
    '/admin/:path*',
    '/admin',
    '/api/admin/:path*',
    '/staff',
    '/staff/:path*',
    '/dashboard',
    '/dashboard/:path*',
    '/profile/:path*',
  ],
}
