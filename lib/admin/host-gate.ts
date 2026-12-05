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
