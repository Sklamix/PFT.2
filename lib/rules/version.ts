/**
 * Rules versioning (rulebook v1.11). Commercial terms are fixed at purchase and
 * risk/security changes apply immediately with a notice. No gap in enforcement,
 * no precedent and no earlier version creates a right to exploit a rule.
 */

export const RULES_VERSION = '1.11'
export const RULES_EFFECTIVE_DATE = '2026-12-11'

export const NO_ACQUIRED_RIGHT =
  'Trading does not grant any acquired right to exploit a rule, a technical gap or a delayed enforcement. ' +
  'Every trade and payout is assessed against the current rules. Where a change is required for risk, security ' +
  'or regulatory reasons, it applies immediately and is announced in the terminal; commercial terms are fixed at purchase.'

export type RuleChangeKind = 'risk' | 'commercial'

export type RuleChange = {
  version: string
  date: string
  kind: RuleChangeKind
  summary: string
}

/** Newest first. Keep one entry per released rules version. */
export const RULES_CHANGELOG: RuleChange[] = [
  {
    version: '1.11',
    date: '2026-12-11',
    kind: 'commercial',
    summary:
      'Overnight holding during the week is allowed: the daily cutoff, the close-only window and the overnight breach are removed. Open positions are closed automatically at the Friday market close (22:00 Europe/London) with no warning, no profit annulment and no effect on the account.',
  },
  {
    version: '1.10',
    date: '2026-12-11',
    kind: 'commercial',
    summary:
      'Profitable days and the 50% best-day share now live in fixed seven-calendar-day windows and reset at 00:00 CET/CEST on the seventh day, independently of whether a payout was made. Each window counts only its own trades.',
  },
  {
    version: '1.9',
    date: '2026-12-11',
    kind: 'commercial',
    summary:
      'Payout windows now open at 00:00 CET/CEST on the 7th calendar day after the first funded trade or the previous payout. Counting calendar dates instead of 7 x 24 hours removes the one-hour drift at daylight-saving transitions.',
  },
  {
    version: '1.8',
    date: '2026-12-09',
    kind: 'commercial',
    summary:
      'The best-day consistency limit rises from 20% to 50%, in line with common market practice. Profitable days and consistency now share one calendar: the day a trade was opened, with partial closes aggregated to the original trade. Section 11 explains the rule with worked examples.',
  },
  {
    version: '1.7',
    date: '2026-12-09',
    kind: 'commercial',
    summary:
      'A profitable day now needs 0.1% of the starting balance instead of 0.5%. The day-count calendar was revised in v1.8 and is superseded by that entry.',
  },
  {
    version: '1.6',
    date: '2026-10-27',
    kind: 'risk',
    summary:
      'News-window exposure is a violation even though orders are technically accepted; the first violation annuls that trade only, the second closes that account.',
  },
  {
    version: '1.6',
    date: '2026-10-27',
    kind: 'risk',
    summary:
      'Deterministic breach matrix, reset rules, payout holds, frozen-backup lifecycle and user-level risk review are now enforced automatically.',
  },
  {
    version: '1.6',
    date: '2026-10-27',
    kind: 'commercial',
    summary: '80/20 profit split, weekly payouts and a non-refundable evaluation fee.',
  },
]

function versionRank(version: string) {
  return version
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0)
    .reduce((rank, part) => rank * 1000 + part, 0)
}

export function isKnownRuleVersion(value: string | null | undefined) {
  if (!value) return false
  return RULES_CHANGELOG.some((change) => change.version === value) || value === RULES_VERSION
}

/** Changes a user has not seen yet, newest first. An unknown/null version returns the full log. */
export function ruleChangesSince(version: string | null | undefined): RuleChange[] {
  if (!version) return RULES_CHANGELOG
  const rank = versionRank(version)
  return RULES_CHANGELOG.filter((change) => versionRank(change.version) > rank)
}
