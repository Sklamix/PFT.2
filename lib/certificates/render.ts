import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import QRCode from 'qrcode'
import { TYPE_TITLES, type CertificateType } from './types'
import { appUrl } from '@/lib/app-url'

export { appUrl }

export function verifyUrl(publicId: string) {
  return `${appUrl()}/verify/${encodeURIComponent(publicId)}`
}

const ASSET_DIR = join(process.cwd(), 'assets', 'certificates')
const assetCache = new Map<string, string>()

function assetBase64(fileName: string): string {
  const cached = assetCache.get(fileName)
  if (cached) return cached
  let data: string
  try {
    data = readFileSync(join(ASSET_DIR, fileName)).toString('base64')
  } catch {
    throw new Error(`Certificate asset missing: ${fileName}`)
  }
  assetCache.set(fileName, data)
  return data
}

function fontFace(fileName: string, unicodeRange: string): string {
  return `@font-face{font-family:'PFT Cert';font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${assetBase64(join('fonts', fileName))}) format('woff2');unicode-range:${unicodeRange};}`
}

const LATIN_RANGE =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const CYRILLIC_RANGE = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'

function signatureImage(): { href: string; height: number } {
  const fileName = 'signature.png'
  const png = readFileSync(join(ASSET_DIR, fileName))
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  if (!width || !height) throw new Error(`Certificate asset missing: ${fileName}`)
  const href = `data:image/png;base64,${assetBase64(fileName)}`
  return { href, height: Math.round((240 * height) / width) }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Fixed, hand-wrapped body lines — SVG text does not do font-aware wrapping. */
const BODY_LINES: Record<CertificateType, [string, string]> = {
  PHASE_1: ['for successfully completing the 1st phase', 'of the PFT Challenge'],
  PHASE_2: ['for successfully completing the 2nd phase', 'of the PFT Challenge'],
  FUNDED: ['for achieving the Funded status', 'in the PFT Challenge'],
  PAYOUT: ['for receiving a payout', 'from PFT'],
  VERIFICATION: ['for successfully passing', 'the verification process'],
}

const STARS: [number, number, number, number][] = [
  [48, 62, 1.2, 0.4], [96, 148, 1.0, 0.3], [188, 58, 1.4, 0.45], [270, 122, 0.9, 0.25],
  [352, 44, 1.1, 0.35], [438, 96, 1.3, 0.4], [524, 40, 0.8, 0.25], [610, 118, 1.2, 0.35],
  [694, 62, 1.0, 0.3], [772, 140, 1.5, 0.5], [856, 84, 0.9, 0.25], [934, 46, 1.2, 0.4],
  [1012, 122, 1.0, 0.3], [1088, 68, 1.4, 0.45], [1164, 152, 0.8, 0.2], [1244, 88, 1.1, 0.35],
  [1312, 172, 1.3, 0.4], [1392, 62, 0.9, 0.25], [1464, 128, 1.2, 0.35], [72, 268, 1.0, 0.3],
  [236, 222, 1.2, 0.35], [412, 286, 0.8, 0.2], [588, 244, 1.1, 0.3], [744, 292, 0.9, 0.25],
  [1480, 296, 1.2, 0.4], [1456, 372, 0.8, 0.2],
]

function nameFontSize(name: string): number {
  if (name.length <= 18) return 66
  if (name.length <= 26) return 56
  if (name.length <= 34) return 46
  return 40
}

export type CertificateRenderInput = {
  publicId: string
  type: CertificateType
  displayName: string
  accountLabel: string | null
  amountLabel: string | null
  achievedAt: string
  status: 'VERIFIED' | 'REVOKED'
}

export async function renderCertificateSvg(input: CertificateRenderInput): Promise<string> {
  const title = TYPE_TITLES[input.type]
  const name = escapeXml(input.displayName)
  const fontSize = nameFontSize(input.displayName)
  const nameClamp = input.displayName.length > 26 ? ' textLength="760" lengthAdjust="spacingAndGlyphs"' : ''

  const qrDataUrl = await QRCode.toDataURL(verifyUrl(input.publicId), {
    width: 708,
    margin: 0,
    errorCorrectionLevel: 'Q',
    color: { dark: '#0B1122', light: '#FFFFFF' },
  })
  const signature = signatureImage()

  const achievement = input.type === 'PAYOUT' && input.amountLabel
    ? `<text x="124" y="686" font-size="62" font-weight="600" fill="#EDF0F7" style="font-variant-numeric:tabular-nums">${escapeXml(input.amountLabel)}</text>`
    : BODY_LINES[input.type]
        .map((line, index) => `<text x="124" y="${668 + index * 42}" font-size="26" font-weight="400" fill="#A7B3C6">${escapeXml(line)}</text>`)
        .join('\n    ')

  const revoked = input.status === 'REVOKED'
    ? `<rect x="124" y="404" width="176" height="36" rx="18" fill="#7F1D1D"/><text x="212" y="434" text-anchor="middle" font-size="15" font-weight="600" letter-spacing="0.2em" fill="#FECACA">REVOKED</text>`
    : ''

  const corners = [
    'M924 450 L924 420 L954 420',
    'M1376 420 L1406 420 L1406 450',
    'M1406 840 L1406 870 L1376 870',
    'M954 870 L924 870 L924 840',
  ]
    .map((path) => `<path d="${path}" fill="none" stroke="#C08A46" stroke-width="3" stroke-linecap="square"/>`)
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="1000" viewBox="0 0 1500 1000" font-family="'PFT Cert', ui-sans-serif, system-ui, sans-serif">
  <style>${fontFace('inter-latin-var.woff2', LATIN_RANGE)}${fontFace('inter-cyrillic-var.woff2', CYRILLIC_RANGE)}</style>
  <defs>
    <linearGradient id="certBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#050A15"/>
      <stop offset="100%" stop-color="#02060E"/>
    </linearGradient>
    <radialGradient id="planetFill" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#0B1A33"/>
      <stop offset="100%" stop-color="#050C1A"/>
    </radialGradient>
    <filter id="planetGlow"><feGaussianBlur stdDeviation="26"/></filter>
  </defs>

  <rect width="1500" height="1000" fill="url(#certBg)"/>

  <!-- Atmosphere: stars, prism, planet -->
  ${STARS.map(([x, y, r, opacity]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#E7EDFF" opacity="${opacity}"/>`).join('')}
  <path d="M1180 0 L1500 0 L1500 150 L1240 150 Z" fill="#0C1830" opacity="0.85"/>
  <path d="M1180 0 L1500 0 L1500 34 L1216 34 Z" fill="#3E6FB8" opacity="0.18"/>
  <circle cx="1400" cy="800" r="640" fill="#3E6FB8" opacity="0.35" filter="url(#planetGlow)"/>
  <circle cx="1400" cy="800" r="620" fill="url(#planetFill)" stroke="#3E6FB8" stroke-width="2" stroke-opacity="0.9"/>

  <!-- Brand -->
  <g transform="translate(124,84)" fill="none" stroke="#EDF0F7" stroke-width="2">
    <ellipse cx="23" cy="16" rx="23" ry="9" transform="rotate(-18 23 16)"/>
    <circle cx="23" cy="16" r="7"/>
  </g>
  <circle cx="147" cy="93" r="2.5" fill="#EDF0F7"/>
  <text x="190" y="112" font-size="30" font-weight="600" letter-spacing="0.34em" fill="#EDF0F7">PFT</text>

  <!-- Achievement title -->
  <text x="124" y="322" font-size="132" font-weight="700" letter-spacing="-0.01em" fill="#EDF0F7">${escapeXml(title)}</text>
  <text x="126" y="392" font-size="36" font-weight="600" letter-spacing="0.44em" fill="#E9B471">CERTIFICATE</text>

  ${revoked}

  <text x="124" y="494" font-size="27" font-weight="400" fill="#A7B3C6">Proudly presented to</text>
  <text x="124" y="584" font-size="${fontSize}" font-weight="700" fill="#E9B471"${nameClamp}>${name}</text>

  ${achievement}
  ${input.accountLabel ? `<text x="124" y="750" font-size="20" font-weight="400" letter-spacing="0.02em" fill="#6C7A90"${input.accountLabel.length > 24 ? ' textLength="330" lengthAdjust="spacingAndGlyphs"' : ''}>${escapeXml(input.accountLabel)}</text>` : ''}

  <!-- Date -->
  <text x="240" y="872" text-anchor="middle" font-size="26" font-weight="600" fill="#EDF0F7">${escapeXml(input.achievedAt)}</text>
  <line x1="124" y1="892" x2="356" y2="892" stroke="#C08A46" stroke-width="1" opacity="0.55"/>
  <text x="240" y="924" text-anchor="middle" font-size="16" font-weight="400" letter-spacing="0.18em" fill="#6C7A90">DATE</text>

  <!-- CEO signature -->
  <image href="${signature.href}" x="470" y="${880 - signature.height}" width="240" height="${signature.height}"/>
  <line x1="440" y1="896" x2="740" y2="896" stroke="#C08A46" stroke-width="1" opacity="0.55"/>
  <text x="590" y="928" text-anchor="middle" font-size="22" font-weight="600" fill="#EDF0F7">Andry Pihii</text>
  <text x="590" y="954" text-anchor="middle" font-size="16" font-weight="400" letter-spacing="0.14em" fill="#6C7A90">CEO</text>

  <!-- QR: brackets first, then the white quiet-zone tile -->
  ${corners}
  <rect x="940" y="420" width="450" height="450" rx="20" fill="#FFFFFF"/>
  <image href="${qrDataUrl}" x="988" y="468" width="354" height="354"/>
  <text x="1165" y="918" text-anchor="middle" font-size="15" font-weight="400" letter-spacing="0.14em" fill="#6C7A90">${escapeXml(input.publicId)}</text>
</svg>`
}
