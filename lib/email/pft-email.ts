/**
 * Shared email card shell. Every transactional message renders through this so
 * all 28 cards use the same dark brand language. Inline styles and nested
 * presentation tables only — Gmail strips <style> blocks, flexbox and SVG.
 */
import { appUrl } from '@/lib/app-url'

export type PFTEmailTone = 'success' | 'pending' | 'error' | 'info' | 'muted' | 'neutral'

const ACCENT: Record<PFTEmailTone, string> = {
  info: '#38bdf8',
  success: '#34d399',
  pending: '#f5b942',
  error: '#f87171',
  muted: '#a78bfa',
  neutral: '#94a3b8',
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function rgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const red = Number.parseInt(value.slice(0, 2), 16)
  const green = Number.parseInt(value.slice(2, 4), 16)
  const blue = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${red},${green},${blue},${alpha})`
}

/**
 * Email clients strip <script> and navigator.clipboard, so the chip links to a
 * same-app page that copies the value server-side-free. The value lives in the
 * URL fragment (#), which is never sent to the server or to access logs.
 * Passwords must never be passed here.
 */
export function copyChip(value: string, accent = '#38bdf8'): string {
  return `<a href="${appUrl()}/copy#c=${encodeURIComponent(value)}" style="display:inline-block;margin-left:10px;padding:6px 12px;border:1px solid ${rgba(accent, 0.45)};border-radius:999px;color:${accent};text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:1px;vertical-align:middle;">COPY</a>`
}

/** Two-column key/value table for account/order details. */
export function emailRows(
  rows: [string, string][],
  options: { copyable?: string[]; accent?: string } = {},
): string {
  if (rows.length === 0) return ''
  const copyable = new Set(options.copyable ?? [])
  const accent = options.accent ?? '#38bdf8'
  const body = rows
    .map(([label, value]) => {
      const chip = copyable.has(label) ? copyChip(value, accent) : ''
      return `<tr><td style="padding:10px 0;color:#94a3b8;border-bottom:1px solid #1f2937;">${escapeHtml(label)}</td><td style="padding:10px 0;text-align:right;color:#f1f5f9;border-bottom:1px solid #1f2937;font-family:Menlo,Consolas,monospace;font-size:13px;white-space:nowrap;">${escapeHtml(value)}${chip}</td></tr>`
    })
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:14px;border-top:1px solid #1f2937;margin-top:20px;">${body}</table>`
}

/** Visible one-time code as a single contiguous sentence for Gmail OTP detection. */
export function emailCodePlainText(code: string, label = 'Your PFT verification code'): string {
  return `${label} is ${code}.`
}

export function iconUrl(icon: string): string {
  return `${appUrl()}/email/icons/${encodeURIComponent(icon)}-icon.png`
}

type ShellOptions = {
  tone?: PFTEmailTone
  icon: string
  title: string
  /** Inner body HTML (paragraphs, code block, headings) — already built by the caller. */
  body: string
  cta?: { label: string; url: string }
  /** Existing data table, rendered under the CTA. */
  rows?: [string, string][]
  /** Multiple labelled tables (credentials email: access, objectives, standby). */
  rowSections?: { heading?: string; rows: [string, string][] }[]
  /** Legal paragraphs. Rendered above the mono footer line. */
  legal?: string
  /** The single mono line at the bottom of the card. */
  meta: string
  /** Optional six-digit code block instead of a CTA. */
  code?: string
  /** Labels whose values get a COPY chip. Never include passwords. */
  copyable?: string[]
}

export function pftEmailShell({
  tone = 'info',
  icon,
  title,
  body,
  cta,
  rows,
  rowSections,
  legal,
  meta,
  code,
  copyable,
}: ShellOptions): string {
  const accent = ACCENT[tone]
  const rowOptions = { copyable, accent }
  const legalHtml = legal
    ? legal
        .split(/\n\n+/)
        .filter(Boolean)
        .map(
          (paragraph) =>
            `<p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#64748b;">${escapeHtml(paragraph)}</p>`,
        )
        .join('')
    : ''
  const ctaHtml = cta
    ? `<p style="margin:22px 0 0;"><a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:12px 26px;border:1px solid ${accent};border-radius:10px;color:${accent};text-decoration:none;font-size:13px;font-weight:600;">${escapeHtml(cta.label)}</a></p>`
    : ''
  const codeHtml = code
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:22px 0 0;border:1px solid ${rgba(accent, 0.45)};border-radius:12px;"><tr><td style="padding:16px 6px 16px 24px;font-family:Menlo,Consolas,monospace;font-size:32px;letter-spacing:8px;color:${accent};text-align:center;vertical-align:middle;">${escapeHtml(code)}</td><td style="padding:16px 24px 16px 6px;text-align:right;vertical-align:middle;">${copyChip(code, accent)}</td></tr></table><p style="margin:14px 0 0;font-size:14px;line-height:1.5;color:#94a3b8;">${escapeHtml(emailCodePlainText(code))}</p>`
    : ''

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head>
<body style="margin:0;padding:28px 16px;background:#05070d;font-family:Arial,Helvetica,sans-serif;color:#e5e7eb;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#05070d;"><tr><td align="center" style="padding:0;">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:${rgba(accent, 0.05)};border-radius:20px;">
      <tr><td style="padding:1px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0a0e17;border:1px solid ${rgba(accent, 0.22)};border-radius:20px;">
          <tr><td style="padding:28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="font-size:15px;font-weight:600;letter-spacing:6px;color:#f8fafc;white-space:nowrap;">PFT</td>
              <td align="right" style="font-size:9px;text-transform:uppercase;letter-spacing:3px;color:${rgba(accent, 0.45)};">Professional Funded Trader</td>
            </tr></table>
            <img src="${iconUrl(icon)}" width="96" height="96" alt="" style="display:block;border-radius:50%;margin:22px 0 18px;">
            <h1 style="margin:0;font-size:22px;line-height:1.32;font-weight:600;color:#f8fafc;">${escapeHtml(title)}</h1>
            <div style="margin-top:10px;font-size:14px;line-height:1.6;color:#94a3b8;">${body}</div>
            ${codeHtml}
            ${ctaHtml}
            ${rowSections && rowSections.length > 0
              ? rowSections
                  .map(
                    (section) =>
                      `${section.heading ? `<p style="margin:20px 0 4px;font-size:15px;color:#ffffff;">${escapeHtml(section.heading)}</p>` : ''}${emailRows(section.rows, rowOptions)}`,
                  )
                  .join('')
              : rows
                ? emailRows(rows, rowOptions)
                : ''}
            ${legalHtml ? `<div style="margin-top:20px;padding-top:20px;border-top:1px solid #1f2937;">${legalHtml}</div>` : ''}
            <p style="margin:20px 0 0;font-family:Menlo,Consolas,monospace;font-size:10px;letter-spacing:0.6px;color:#475569;">${escapeHtml(meta)}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr></table>
</body>
</html>`
}
