/**
 * Cookie consent state shared by the server (root layout, route handlers) and
 * the browser (banner, analytics, Plerdy). Kept dependency-free on purpose.
 *
 * The consent cookie itself is the one exception to the rule that optional
 * storage needs consent: it exists solely to remember the choice, which is
 * strictly necessary for the mechanism to work. It stores one of two words,
 * never an identifier.
 */

export const CONSENT_COOKIE = 'pft_consent'
export const CONSENT_EVENT = 'pft:consent'
export const CONSENT_MAX_AGE_SEC = 60 * 60 * 24 * 365

export type ConsentChoice = 'all' | 'necessary'

export function parseConsent(value: string | null | undefined): ConsentChoice | null {
  return value === 'all' || value === 'necessary' ? value : null
}

/** Analytics, session replay and preference cookies are allowed only with `all`. */
export function hasOptionalConsent(value: string | null | undefined): boolean {
  return parseConsent(value) === 'all'
}

export function readConsentCookie(): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(/(?:^|;\s*)pft_consent=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : null
}

/** Shared subscription so client components can use `useSyncExternalStore`. */
export function subscribeToConsent(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(CONSENT_EVENT, onChange)
  return () => window.removeEventListener(CONSENT_EVENT, onChange)
}

export function writeConsentCookie(choice: ConsentChoice): void {
  if (typeof document === 'undefined') return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  // Host-only: no Domain, so the choice is not shared with the ops host.
  document.cookie = `${CONSENT_COOKIE}=${choice}; max-age=${CONSENT_MAX_AGE_SEC}; path=/; SameSite=Lax${secure}`
}
