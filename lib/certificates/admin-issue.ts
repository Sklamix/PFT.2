import type { CertificateType } from './types'

/** Manual certificates get a fresh key so the same type can be issued repeatedly. */
export function manualEventKey(type: CertificateType, uuid: string): string {
  return `admin:${type}:${uuid}`
}

export function isManualCertificate(eventKey: string): boolean {
  return eventKey.startsWith('admin:')
}

export function manualDisplayMode(user: { legalName: string | null; certificateNameConsentAt: Date | null }): 'KYC' | 'PROFILE' {
  return user.legalName && user.certificateNameConsentAt ? 'KYC' : 'PROFILE'
}
