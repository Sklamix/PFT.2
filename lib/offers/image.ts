/** Banner upload validation: magic bytes first, dimensions best-effort. */

export const MAX_OFFER_IMAGE_BYTES = 2 * 1024 * 1024
export const OFFER_IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type OfferImageMime = (typeof OFFER_IMAGE_MIMES)[number]

export function detectOfferImage(bytes: Uint8Array): OfferImageMime | null {
  const b = bytes
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) return 'image/webp'
  return null
}

function u16be(bytes: Uint8Array, at: number) {
  return (bytes[at] << 8) | bytes[at + 1]
}
function u32be(bytes: Uint8Array, at: number) {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0
}
function u32le(bytes: Uint8Array, at: number) {
  return bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)
}

export function readOfferImageDimensions(bytes: Uint8Array, mime: OfferImageMime | null): { width: number; height: number } | null {
  if (!mime) return null
  try {
    if (mime === 'image/png' && bytes.length >= 24) {
      return { width: u32be(bytes, 16), height: u32be(bytes, 20) }
    }
    if (mime === 'image/jpeg') {
      let at = 2
      while (at + 9 < bytes.length) {
        if (bytes[at] !== 0xff) { at += 1; continue }
        const marker = bytes[at + 1]
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue }
        const size = u16be(bytes, at + 2)
        if (
          (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)
        ) {
          return { width: u16be(bytes, at + 7), height: u16be(bytes, at + 5) }
        }
        if (size < 2) break
        at += 2 + size
      }
      return null
    }
    if (mime === 'image/webp' && bytes.length >= 30) {
      const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15])
      if (chunk === 'VP8X') {
        return { width: (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)) + 1, height: (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) + 1 }
      }
      if (chunk === 'VP8L' && bytes[21] === 0x2f) {
        const bits = u32le(bytes, 21)
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
      }
      if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        return { width: u16be(bytes, 26) & 0x3fff, height: u16be(bytes, 28) & 0x3fff }
      }
    }
  } catch {
    return null
  }
  return null
}

/** True when the uploaded image needs a crop warning in the admin form. */
export function needsAspectWarning(width: number | null, height: number | null): boolean {
  if (!width || !height) return false
  return Math.abs(width / height - 2) / 2 > 0.05
}
