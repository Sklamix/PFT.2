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

/**
 * Whole domains that never belong to a customer. `test` is an RFC 2606 reserved
 * TLD, so `payment-probe@pft.test` is ours by construction, not a buyer.
 */
export const INTERNAL_DOMAINS: readonly string[] = [
  'pft.local',
  'test',
  'example.com',
  'example.org',
  'test.com',
]

/**
 * Synthetic addresses created to exercise checkout end to end
 * (`pftprobe3927@gmail.com`). They are not customers, and left alone they would
 * sit in the external column forever, inflating every external count by one.
 */
const PROBE_LOCAL_PART = /^pftprobe\d*$/

/**
 * Whole addresses confirmed as bots rather than customers. Exact match, `+tag`
 * included: `lucasbrenner717+788641@gmail.com` is a fabricated address — Google
 * sign-in reports that no such account exists — so the unpaid $64.50 checkout
 * was never real demand. A plain `lucasbrenner717@gmail.com` stays external.
 */
export const INTERNAL_EXACT_ADDRESSES: readonly string[] = [
  'lucasbrenner717+788641@gmail.com',
]

/**
 * Operator/CI address? Deliberately exact on the local part: a real buyer whose
 * address merely contains an owner's name must never disappear from the funnel.
 * `+tag` variants are the same mailbox, so they are stripped before comparison,
 * and so is trailing punctuation — `andripigij!@gmail.com` is a typo in the same
 * inbox, not a second person.
 */
export function isInternalEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const normalised = email.trim().toLowerCase()
  const at = normalised.indexOf('@')
  // No local part, no domain, or multiple @ signs are not an address we own.
  if (at <= 0 || at !== normalised.lastIndexOf('@') || at === normalised.length - 1) return false
  if (INTERNAL_EXACT_ADDRESSES.includes(normalised)) return true

  // Trailing non-alphanumerics only: `andripigij.fan` keeps its dot and stays
  // external, because a dot can be a real distinction and punctuation cannot.
  const local = normalised.slice(0, at).split('+')[0].replace(/[^a-z0-9]+$/, '')
  const domain = normalised.slice(at + 1)
  if (INTERNAL_LOCAL_PARTS.includes(local) || PROBE_LOCAL_PART.test(local)) return true
  return INTERNAL_DOMAINS.some(
    (internal) => domain === internal || domain.endsWith(`.${internal}`),
  )
}
