export const CERTIFICATE_TYPES = ['PHASE_1', 'PHASE_2', 'FUNDED', 'PAYOUT', 'VERIFICATION'] as const
export type CertificateType = (typeof CERTIFICATE_TYPES)[number]

/** @deprecated Kept for legacy PATCH/preview validation; the UI no longer sends themes. */
export const THEMES = ['GOLD', 'SILVER', 'NEBULA'] as const
export type CertificateTheme = (typeof THEMES)[number]

export const NAME_MODES = ['PROFILE', 'KYC'] as const
export type NameMode = (typeof NAME_MODES)[number]

export const STATUSES = ['VERIFIED', 'REVOKED'] as const
export type CertificateStatus = (typeof STATUSES)[number]

/** @deprecated Kept for legacy PATCH/preview validation; symbols are no longer rendered. */
export const APPROVED_SYMBOLS = ['🪐', '🌙', '⭐', '🚀', '🌌', '☄️', '🛰️', '✨', '🌍', '🔥', '💫'] as const
export type PersonalSymbol = (typeof APPROVED_SYMBOLS)[number]

/** Large word rendered on the certificate artwork. */
export const TYPE_TITLES: Record<CertificateType, string> = {
  PHASE_1: 'PHASE 1',
  PHASE_2: 'PHASE 2',
  FUNDED: 'FUNDED',
  PAYOUT: 'PAYOUT',
  VERIFICATION: 'VERIFICATION',
}

/** Human-readable name used by dashboard cards. */
export const TYPE_LABELS: Record<CertificateType, string> = {
  PHASE_1: 'Phase 1 completed',
  PHASE_2: 'Phase 2 completed',
  FUNDED: 'Funded trader',
  PAYOUT: 'Payout received',
  VERIFICATION: 'Verification passed',
}

/** Fallback body copy; PAYOUT renders the amount instead when it is available. */
export const TYPE_BODY: Record<CertificateType, string> = {
  PHASE_1: 'for successfully completing the 1st phase of the PFT Challenge',
  PHASE_2: 'for successfully completing the 2nd phase of the PFT Challenge',
  FUNDED: 'for achieving the Funded status in the PFT Challenge',
  PAYOUT: 'for receiving a payout from PFT',
  VERIFICATION: 'for successfully passing the verification process',
}

export function isCertificateType(value: unknown): value is CertificateType {
  return typeof value === 'string' && (CERTIFICATE_TYPES as readonly string[]).includes(value)
}

/** @deprecated Kept for legacy PATCH/preview validation. */
export function isTheme(value: unknown): value is CertificateTheme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

export function isNameMode(value: unknown): value is NameMode {
  return typeof value === 'string' && (NAME_MODES as readonly string[]).includes(value)
}

/** @deprecated Kept for legacy PATCH/preview validation. */
export function isApprovedSymbol(value: unknown): value is PersonalSymbol | null {
  if (value === null || value === '') return true
  return typeof value === 'string' && (APPROVED_SYMBOLS as readonly string[]).includes(value)
}
