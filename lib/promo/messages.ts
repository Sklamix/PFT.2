/**
 * Pure, testable copy for promo-code outcomes.
 *
 * The rulebook lives in `validate.ts`; this module only turns the returned
 * reason/scope into an honest sentence. Never hard-code "1-Step" or "3%" here —
 * the code may be restricted to the opposite plan, and saying the wrong thing
 * is worse than saying nothing.
 */

export type PromoScope = {
  accountSizes: number[]
  challengeTypes: string[]
  dailyLossTypes: number[]
}

export type PromoRejectionState = {
  reason?: string
  message: string
  scope?: PromoScope
  endsAt?: string | null
  redeemedCount?: number
  maxRedemptions?: number | null
}

export type PromoCheckoutContext = {
  accountSize: number
  challengeType: '1-STEP' | '2-STEP'
  dailyLossType: number
}

export const BACKUP_EXCLUSION_NOTE =
  'This code covers the challenge fee only — the Frozen Backup add-on is not discounted.'

const formatSize = (size: number) => `$${size / 1000}k`

const formatChallengeType = (type: string) =>
  type === '1-STEP' ? '1-Step' : type === '2-STEP' ? '2-Step' : type

function joinList(values: string[]): string {
  if (values.length === 0) return ''
  if (values.length === 1) return values[0]
  if (values.length === 2) return `${values[0]} and ${values[1]}`
  return `${values.slice(0, -1).join(', ')}, and ${values[values.length - 1]}`
}

export function promoRejectionMessage(state: PromoRejectionState, context: PromoCheckoutContext): string {
  if (state.reason === 'SCOPE' && state.scope) {
    const { accountSizes, challengeTypes, dailyLossTypes } = state.scope

    if (accountSizes.length > 0 && !accountSizes.includes(context.accountSize)) {
      return `Valid only for ${joinList(accountSizes.map(formatSize))} accounts — your plan is ${formatSize(context.accountSize)}.`
    }
    if (challengeTypes.length > 0 && !challengeTypes.includes(context.challengeType)) {
      return `Valid for ${joinList(challengeTypes.map(formatChallengeType))} evaluations only.`
    }
    if (dailyLossTypes.length > 0 && !dailyLossTypes.includes(context.dailyLossType)) {
      return `Valid only for the ${joinList(dailyLossTypes.map((value) => `${value}%`))} daily-loss plan.`
    }
  }

  if (state.reason === 'EXPIRED' && state.endsAt) {
    const date = new Date(state.endsAt)
    if (!Number.isNaN(date.getTime())) {
      return `This code expired on ${date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}.`
    }
  }
  if (state.reason === 'EXHAUSTED') {
    const used =
      state.maxRedemptions != null ? ` (${state.redeemedCount ?? 0}/${state.maxRedemptions})` : ''
    return `This code has reached its limit${used}.`
  }
  if (state.reason === 'PER_USER') return 'You have already used this code.'
  if (state.reason === 'MIN_TOTAL') return 'This code cannot reduce the total below $1.'

  return state.message || 'This code is not valid for this plan.'
}

/** True only for an accepted code that deliberately excludes the add-on. */
export function promoAppliedNote(appliesToBackup: boolean, hasFrozenBackup: boolean): string | null {
  return !appliesToBackup && hasFrozenBackup ? BACKUP_EXCLUSION_NOTE : null
}
