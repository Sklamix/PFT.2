/**
 * Jurisdictions PFT cannot serve.
 *
 * This is the single source of truth for the residence dropdown, the profile and
 * checkout guards, and the wording of the legal documents. Nothing else in the
 * codebase may hardcode a country block: a second list would drift, and the
 * documents promise a list that is actually enforced.
 *
 * Two different reasons live here and they must not be conflated:
 *
 * - `sanctions`  — embargoed or comprehensively sanctioned. There is no commercial
 *                  discretion: accepting a payment or opening an account is itself
 *                  the breach, so these are filtered from the UI and rejected by
 *                  the API without a case-by-case decision.
 * - `regulatory` — lawful only under a licence we do not hold. The United States
 *                  is here because offering off-exchange retail forex, metals and
 *                  index products to US residents requires registration with the
 *                  CFTC as a retail foreign exchange dealer, and because US retail
 *                  leverage is capped at 50:1 on majors and 20:1 on minors while
 *                  our rulebook allows 1:100 on forex and 1:30 on metals.
 *
 * The temporarily occupied territories of Ukraine have no ISO 3166-1 code of their
 * own, so they cannot be filtered by country selection. They are covered by the
 * sanctions screening described in the AML / KYC Policy and named in the Terms.
 *
 * This module is intentionally dependency-free so it can be imported from server
 * routes, client components and tests without pulling in Prisma or libphonenumber.
 */

export type RestrictionReason = 'sanctions' | 'regulatory'

export type RestrictedJurisdiction = {
  /** ISO 3166-1 alpha-2 code. */
  code: string
  name: string
  reason: RestrictionReason
}

/**
 * Ordered by reason, then alphabetically. Adding an entry here is the whole change:
 * the residence dropdown, both API guards and the Terms §2 / AML §4 wording all
 * read from this list.
 */
export const RESTRICTED_JURISDICTIONS: readonly RestrictedJurisdiction[] = [
  // Regulatory: lawful only under a licence we do not hold.
  { code: 'US', name: 'United States', reason: 'regulatory' },

  // Sanctions and embargoes.
  { code: 'AF', name: 'Afghanistan', reason: 'sanctions' },
  { code: 'BY', name: 'Belarus', reason: 'sanctions' },
  { code: 'CU', name: 'Cuba', reason: 'sanctions' },
  { code: 'CD', name: 'Democratic Republic of the Congo', reason: 'sanctions' },
  { code: 'HT', name: 'Haiti', reason: 'sanctions' },
  { code: 'IR', name: 'Iran', reason: 'sanctions' },
  { code: 'KP', name: 'North Korea', reason: 'sanctions' },
  { code: 'LY', name: 'Libya', reason: 'sanctions' },
  { code: 'MM', name: 'Myanmar', reason: 'sanctions' },
  { code: 'NI', name: 'Nicaragua', reason: 'sanctions' },
  { code: 'RU', name: 'Russia', reason: 'sanctions' },
  { code: 'SO', name: 'Somalia', reason: 'sanctions' },
  { code: 'SD', name: 'Sudan', reason: 'sanctions' },
  { code: 'SY', name: 'Syria', reason: 'sanctions' },
  { code: 'VE', name: 'Venezuela', reason: 'sanctions' },
  { code: 'YE', name: 'Yemen', reason: 'sanctions' },
] as const

const byCode = new Map(RESTRICTED_JURISDICTIONS.map((entry) => [entry.code, entry]))

/** ISO codes only, for O(1) filtering of country option lists. */
export const RESTRICTED_CODES: ReadonlySet<string> = new Set(RESTRICTED_JURISDICTIONS.map((entry) => entry.code))

/** Human-readable lists used by the legal documents and the FAQ copy. */
export function restrictedNamesByReason(reason: RestrictionReason): string[] {
  return RESTRICTED_JURISDICTIONS.filter((entry) => entry.reason === reason).map((entry) => entry.name)
}

/**
 * Looks up a restriction by ISO code. Accepts any casing; returns `null` for an
 * unknown or unrestricted code so callers can treat "not found" as "allowed".
 */
export function restrictionFor(code: string | null | undefined): RestrictedJurisdiction | null {
  const normalized = code?.trim().toUpperCase()
  if (!normalized) return null
  return byCode.get(normalized) ?? null
}

export function isRestrictedJurisdiction(code: string | null | undefined): boolean {
  return restrictionFor(code) !== null
}

/**
 * Buyer-facing refusal. Deliberately specific: a vague "not available in your
 * region" invites the buyer to try another value, while naming the reason lets an
 * honest resident stop before paying.
 */
export function restrictedJurisdictionMessage(reason: RestrictionReason): string {
  return reason === 'regulatory'
    ? 'PFT does not offer evaluations to residents of the United States. We cannot accept this purchase.'
    : 'PFT cannot serve residents of sanctioned jurisdictions. We cannot accept this purchase.'
}

/** Convenience wrapper: the refusal message for a code, or `null` when allowed. */
export function restrictedJurisdictionError(code: string | null | undefined): string | null {
  const restriction = restrictionFor(code)
  return restriction ? restrictedJurisdictionMessage(restriction.reason) : null
}
