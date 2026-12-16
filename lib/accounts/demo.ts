import { ACCOUNT_TIERS, CHALLENGES, UNAVAILABLE_TIER_MESSAGE, type ChallengeType, type DrawdownMode } from '@/lib/challenges'
import type { ChallengePlan } from '@/lib/provisioning/challenge-account'
import { MAX_ACTIVE_DEMO_ACCOUNTS } from './limits'

export type DemoChallengeType = '1-Step' | '2-Step'

export type DemoAccountInput = {
  planSize: number
  challengeType: DemoChallengeType
  drawdownMode: DrawdownMode
}

export type DemoPlansPayload = {
  sizes: { size: number; label: string }[]
  challengeTypes: {
    id: DemoChallengeType
    label: string
    profitTargetPct: number
    phase2TargetPct: number | null
    dailyDrawdownPct: number
    overallDrawdownPct: number
    minTradingDays: number
  }[]
  drawdownModes: { id: DrawdownMode; label: string }[]
  limit: number
  active: number
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function demoChallengeKey(type: DemoChallengeType): ChallengeType {
  return type === '1-Step' ? 'one-step' : 'two-step'
}

/** Sizes a trader may pick for a free demo challenge: the same tiers on sale today. */
export function availableDemoSizes(): number[] {
  return ACCOUNT_TIERS.filter((tier) => tier.isAvailable).map((tier) => tier.size)
}

/** Server-authored catalogue for the demo account picker (site + native app). */
export function demoPlansPayload(active: number): DemoPlansPayload {
  const challengeTypes: DemoPlansPayload['challengeTypes'] = (['1-Step', '2-Step'] as const).map((id) => {
    const rules = CHALLENGES[demoChallengeKey(id)]
    return {
      id,
      label: rules.label,
      profitTargetPct: rules.phase1Target,
      phase2TargetPct: rules.phase2Target,
      dailyDrawdownPct: rules.dailyDrawdown,
      overallDrawdownPct: rules.overallDrawdown,
      minTradingDays: rules.minTradingDays,
    }
  })
  return {
    sizes: ACCOUNT_TIERS.filter((tier) => tier.isAvailable).map((tier) => ({
      size: tier.size,
      label: usd.format(tier.size),
    })),
    challengeTypes,
    drawdownModes: [
      { id: 'trailing', label: 'Trailing drawdown' },
      { id: 'static', label: 'Static drawdown' },
    ],
    limit: MAX_ACTIVE_DEMO_ACCOUNTS,
    active,
  }
}

export type DemoRequestResult =
  | { ok: true; input: DemoAccountInput }
  | { ok: false; error: string }

/** Validates a create-demo request against the server's own tier registry. */
export function parseDemoAccountRequest(body: unknown): DemoRequestResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' }
  }
  const data = body as Record<string, unknown>

  const planSize = Number(data.planSize)
  const sizes = availableDemoSizes()
  const tier = ACCOUNT_TIERS.find((item) => item.size === planSize)
  if (!Number.isInteger(planSize) || !tier) {
    return { ok: false, error: `planSize must be one of: ${sizes.join(', ')}.` }
  }
  if (!tier.isAvailable) {
    return { ok: false, error: UNAVAILABLE_TIER_MESSAGE }
  }

  const rawType = data.challengeType
  const challengeType: DemoChallengeType | null =
    rawType === '1-Step' || rawType === 'one-step'
      ? '1-Step'
      : rawType === '2-Step' || rawType === 'two-step'
        ? '2-Step'
        : null
  if (!challengeType) {
    return { ok: false, error: 'challengeType must be 1-Step or 2-Step.' }
  }

  const rawMode = data.drawdownMode
  let drawdownMode: DrawdownMode = 'trailing'
  if (rawMode !== undefined && rawMode !== null && rawMode !== '') {
    if (rawMode !== 'trailing' && rawMode !== 'static') {
      return { ok: false, error: 'drawdownMode must be trailing or static.' }
    }
    drawdownMode = rawMode
  }

  return { ok: true, input: { planSize, challengeType, drawdownMode } }
}

/** Builds the provisioning plan for a validated demo request (no backup add-on). */
export function buildDemoPlan(input: DemoAccountInput): ChallengePlan {
  const challengeType = demoChallengeKey(input.challengeType)
  return {
    planSize: input.planSize,
    challengeType,
    drawdownMode: input.drawdownMode,
    dailyLossType: CHALLENGES[challengeType].dailyDrawdown,
    hasFrozenBackup: false,
  }
}
