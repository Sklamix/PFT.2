export const ADMIN_COOKIE = 'pft_admin_session'

/**
 * Hardened session cookie name (RFC 6265bis `__Host-` prefix).
 *
 * The prefix is enforced by the browser: the cookie is only accepted when it is
 * Secure, has `Path=/` and carries no `Domain` attribute. That makes it
 * impossible for a compromised sibling subdomain to plant or overwrite the
 * staff session — something a plain `pft_admin_session` cookie allows.
 *
 * Used only in production, because `__Host-` requires HTTPS and the browser
 * would silently drop it on `http://localhost`.
 */
export const ADMIN_COOKIE_HOST = `__Host-${ADMIN_COOKIE}`

/**
 * Password-verified but NOT yet second-factor-verified. Kept in its own cookie
 * so a half-authenticated visitor never owns a real staff session: `proxy.ts`
 * only sees `ADMIN_COOKIE`, and `requireStaff()` never has to know about it.
 */
export const ADMIN_PENDING_COOKIE = 'pft_admin_pending'
export const ADMIN_PENDING_COOKIE_HOST = `__Host-${ADMIN_PENDING_COOKIE}`

/**
 * Cookie names the server must read, most specific first. The legacy plain name
 * stays readable so sessions issued before the hardening deploy keep working
 * until they expire on their own.
 */
export function adminCookieNames(): string[] {
  return [ADMIN_COOKIE_HOST, ADMIN_COOKIE]
}

/** Cookie name to WRITE for a verified staff session. */
export function adminCookieName(): string {
  return process.env.NODE_ENV === 'production' ? ADMIN_COOKIE_HOST : ADMIN_COOKIE
}

/** Cookie names to read for the pending (pre-2FA) state. */
export function pendingCookieNames(): string[] {
  return [ADMIN_PENDING_COOKIE_HOST, ADMIN_PENDING_COOKIE]
}

/** Cookie name to WRITE for the pending (pre-2FA) state. */
export function pendingCookieName(): string {
  return process.env.NODE_ENV === 'production' ? ADMIN_PENDING_COOKIE_HOST : ADMIN_PENDING_COOKIE
}
