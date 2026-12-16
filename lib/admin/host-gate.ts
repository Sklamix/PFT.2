/**
 * Host gate for the operations surface.
 *
 * The desk no longer lives on the public domain. It is served only from the
 * dedicated operations hostname; every other host answers 404 for admin and
 * staff paths, so the public site neither exposes nor confirms the surface.
 */

/** `Host` may carry a port, a trailing dot or a proxy-added comma list. */
export function normaliseHost(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/\.$/, '')
}

/**
 * Is this the public marketing host? Exact match only: `ops.example.com` is a
 * different host and must never be caught by a suffix comparison.
 *
 * Pure and side-effect free so the deny rule can be tested without a request.
 */
export function isPublicAdminHost(host: string | null | undefined, publicHost: string): boolean {
  const actual = normaliseHost(host)
  const expected = normaliseHost(publicHost)
  if (!actual || !expected) return false
  return actual === expected || actual === `www.${expected}`
}

export type OpsHostInput = {
  host: string | null | undefined
  configuredOpsHost: string | null | undefined
  nodeEnv: string | null | undefined
}

/**
 * Is this request on the operations host?
 *
 * No `OPS_HOST` means rollout mode: the gate is inert until the hostname is
 * configured, so the existing desk keeps working during DNS/Vercel setup.
 * Development always bypasses. Production with a configured host is exact —
 * `evil.example.com` and `ops.example.com.evil.com` never match.
 */
export function isOpsHost(input: OpsHostInput): boolean {
  if (input.nodeEnv !== 'production') return true
  const expected = normaliseHost(input.configuredOpsHost)
  if (!expected) return true
  return normaliseHost(input.host) === expected
}
