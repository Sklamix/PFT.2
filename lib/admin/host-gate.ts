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
 * Self-contained 404 document. The gate runs in the Edge proxy, which cannot
 * render `app/not-found.tsx`, so the markup has to travel with the response —
 * no external assets, no scripts, and no wording that confirms anything existed.
 */
export const NOT_FOUND_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>404 — Page not found | PFT</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{background:#0b0d12;color:#e7ecf3;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;display:grid;place-items:center;padding:24px}
main{max-width:520px;text-align:center}
.brand{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#8b98ab}
.code{font-size:clamp(64px,14vw,112px);line-height:1;font-weight:700;letter-spacing:-.04em;color:#22d3ee;margin:24px 0 8px}
h1{font-size:20px;margin:0 0 8px}
p{color:#8b98ab;line-height:1.6;margin:0 0 28px}
a{display:inline-block;padding:10px 18px;border:1px solid #253043;border-radius:8px;color:#e7ecf3;text-decoration:none;font-size:14px}
a:hover{border-color:#22d3ee;color:#22d3ee}
</style></head>
<body><main>
<div class="brand">Professional Funded Trader</div>
<div class="code" aria-hidden="true">404</div>
<h1>Page not found</h1>
<p>This address does not exist.</p>
<a href="/">Back to home</a>
</main></body></html>`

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
