/**
 * Classification of operator/test traffic.
 *
 * Production carries more test purchases than real ones, so every funnel number
 * is reported twice: once as recorded, once with internal rows removed. The list
 * lives here, in one place, because a second copy will drift.
 */

/** Local parts that belong to the owner or to CI, matched exactly after normalisation. */
export const INTERNAL_LOCAL_PARTS: readonly string[] = [
  'andripigij',
  'andripigijjk',
  'uatranslationformods',
]

/** Whole domains that never belong to a customer. */
export const INTERNAL_DOMAINS: readonly string[] = ['pft.local', 'example.com', 'example.org', 'test.com']

/**
 * Operator/CI address? Deliberately exact on the local part: a real buyer whose
 * address merely contains an owner's name must never disappear from the funnel.
 * `+tag` variants are the same mailbox, so they are stripped before comparison.
 */
export function isInternalEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const normalised = email.trim().toLowerCase()
  const at = normalised.indexOf('@')
  // No local part, no domain, or multiple @ signs are not an address we own.
  if (at <= 0 || at !== normalised.lastIndexOf('@') || at === normalised.length - 1) return false

  const local = normalised.slice(0, at).split('+')[0]
  const domain = normalised.slice(at + 1)
  if (INTERNAL_LOCAL_PARTS.includes(local)) return true
  return INTERNAL_DOMAINS.some(
    (internal) => domain === internal || domain.endsWith(`.${internal}`),
  )
}
