import { Prisma } from '@prisma/client'
import {
  exceedsConsistencyLimit,
  groupPnl,
  isProfitableDay,
  MIN_PROFITABLE_DAYS,
  PROFITABLE_DAY_LABEL,
} from './eligibility'

/**
 * Trader-facing progress toward the first payout. This is a projection of the server-side
 * gate in eligibility.ts, not a second set of rules: it imports the same day grouping,
 * the same profitable-day test and the same consistency limit. A step marked "done" here
 * means the gate will accept that condition, not merely that it looks close enough.
 */

export type StepState = 'done' | 'current' | 'locked' | 'blocked'

export type ProgressStep = {
  id: string
  label: string
  state: StepState
  detail: string
  value?: string
  ratio?: number
}

export type PayoutProgress = {
  accountId: string
  displayId: string
  label: string
  statusLabel: string
  stage: 'evaluation' | 'funded' | 'ready' | 'blocked'
  title: string
  subtitle: string
  completed: number
  total: number
  ratio: number
  eligibleAt: number | null
  firstPayout: boolean
  available: number
  steps: ProgressStep[]
}

type ProgressTrade = {
  pnl: number
  netPnl: Prisma.Decimal | null
  openedAt: Date
  closedAt: Date
}

export type ProgressInput = {
  account: {
    id: string
    displayId: string
    customName: string | null
    status: string
    phase: string
    challengeType: string
    initialBalance: Prisma.Decimal
    currentBalance: Prisma.Decimal
    profitTarget: number
    tradingDaysCount: number
  }
  now: Date
  kycApproved: boolean
  riskOrAbuseFlag: boolean
  cycleStart: Date | null
  hasPriorPayout: boolean
  trades: ProgressTrade[]
  openPositions: number
  pendingOrders: number
  pendingPayouts: number
  holdReason: string | null
  newsHold: boolean
  available: number
  minimum: number
}

const PAYOUT_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000
const toDecimal = (value: Prisma.Decimal | number) =>
  value instanceof Prisma.Decimal ? value : new Prisma.Decimal(value)

const money = (value: number) =>
  `$${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const daysBetween = (from: Date, to: Date) => Math.max(0, Math.ceil((from.getTime() - to.getTime()) / 86_400_000))

function step(
  id: string,
  label: string,
  done: boolean,
  detail: string,
  options: { value?: string; ratio?: number; locked?: boolean } = {},
): ProgressStep {
  return {
    id,
    label,
    state: options.locked ? 'locked' : done ? 'done' : 'current',
    detail,
    ...(options.value ? { value: options.value } : {}),
    ...(options.ratio != null ? { ratio: Math.max(0, Math.min(1, options.ratio)) } : {}),
  }
}

function summarize(steps: ProgressStep[]) {
  const completed = steps.filter((item) => item.state === 'done').length
  const total = steps.length
  const next = steps.find((item) => item.state === 'current')
  return {
    completed,
    total,
    ratio: total === 0 ? 0 : completed / total,
    next,
  }
}

function evaluationProgress(input: ProgressInput, base: PayoutProgress): PayoutProgress {
  const { account, kycApproved } = input
  const twoStep = account.challengeType === 'TWO_STEP'
  const minDays = twoStep ? 4 : 3
  const targetAmount = Number(account.initialBalance) * account.profitTarget
  const profit = Number(account.currentBalance) - Number(account.initialBalance)
  const targetDone = account.status.startsWith('PASSED') || account.status === 'FUNDED' || profit >= targetAmount
  const phase1Done = account.status.startsWith('PASSED') || account.status === 'FUNDED' || targetDone
  const phase2Done = account.status === 'PASSED' || account.status === 'PASSED_PHASE_2' || account.status === 'FUNDED'
  const daysDone = account.tradingDaysCount >= minDays

  const steps: ProgressStep[] = [
    step(
      'phase-1',
      twoStep ? 'Pass phase 1' : 'Pass the challenge',
      phase1Done,
      twoStep ? 'Reach the phase 1 profit target without breaching a loss rule.' : 'Reach the profit target without breaching a loss rule.',
      {
        value: `${money(Math.max(0, Math.min(profit, targetAmount)))} / ${money(targetAmount)}`,
        ratio: targetAmount > 0 ? profit / targetAmount : 0,
      },
    ),
  ]
  if (twoStep) {
    steps.push(
      step('phase-2', 'Pass phase 2', phase2Done, 'A second, lower target unlocks funding.', {
        locked: !phase1Done,
        value: phase2Done ? 'Passed' : phase1Done ? 'In progress' : 'Locked',
      }),
    )
  }
  steps.push(
    step('min-days', 'Minimum trading days', daysDone, 'A day counts once a position is opened in it.', {
      value: `${Math.min(account.tradingDaysCount, minDays)}/${minDays} days`,
      ratio: account.tradingDaysCount / minDays,
    }),
    step('kyc', 'KYC approval', kycApproved, 'Identity verification is required before an account becomes funded.', {
      locked: !phase1Done || (twoStep && !phase2Done),
      value: kycApproved ? 'Approved' : 'Not submitted',
    }),
    step('first-payout', 'Your first payout', false, 'Withdrawals unlock once the account is funded.', {
      locked: true,
      value: 'After funding',
    }),
  )

  const { completed, total, next } = summarize(steps)
  return {
    ...base,
    stage: 'evaluation',
    title: `${completed} of ${total} steps to your first payout`,
    subtitle: next ? `Next: ${next.label.toLowerCase()}.` : 'Evaluation complete.',
    completed,
    total,
    ratio: completed / total,
    steps,
  }
}

function fundedProgress(input: ProgressInput, base: PayoutProgress): PayoutProgress {
  const { now, cycleStart, trades, kycApproved, riskOrAbuseFlag, holdReason, newsHold } = input
  const initialBalance = toDecimal(input.account.initialBalance)
  const pnlOf = (trade: ProgressTrade) => trade.netPnl ?? toDecimal(trade.pnl)
  // Same calendar as the server gate: the day the trade was entered. Partial exits of one
  // position carry the same openedAt and therefore stay on one day — they cannot be spread
  // into several small "best days" to get under the limit.
  const cycleTrades = trades.map((trade) => ({ pnl: pnlOf(trade), date: trade.openedAt }))
  const cycleDays = groupPnl(cycleTrades)
  const profitableDays = [...cycleDays.values()].filter((pnl) => isProfitableDay(pnl, initialBalance)).length
  const totalProfit = cycleTrades.reduce((sum, trade) => sum.plus(trade.pnl), toDecimal(0))
  const bestDay = [...cycleDays.values()].reduce(
    (best, value) => (value.greaterThan(best) ? value : best),
    toDecimal(0),
  )
  const consistencyPct = totalProfit.greaterThan(0)
    ? Number(bestDay.dividedBy(totalProfit).times(100).toFixed(1))
    : 0

  const eligibleAt = cycleStart ? cycleStart.getTime() + PAYOUT_INTERVAL_MS : null
  const windowDone = eligibleAt != null && now.getTime() >= eligibleAt
  const daysDone = profitableDays >= MIN_PROFITABLE_DAYS
  // No profit yet is not a passed condition, even though the limit function returns false
  // for an empty cycle — saying "done" there would make the checklist look friendlier than
  // the gate, which rejects the request with NO_PROFIT.
  const consistencyDone = totalProfit.greaterThan(0) && !exceedsConsistencyLimit(bestDay, totalProfit)
  const openDone = input.openPositions === 0 && input.pendingOrders === 0
  const pendingDone = input.pendingPayouts === 0
  const reviewDone = !holdReason && !newsHold && !riskOrAbuseFlag
  const amountDone = input.available >= input.minimum && totalProfit.greaterThan(0)

  const steps: ProgressStep[] = [
    step('funded', 'Account funded', true, 'Your simulated funded account is live.'),
    step('kyc', 'KYC approved', kycApproved, 'Identity verification stays active for every payout.', {
      value: kycApproved ? 'Approved' : 'Required',
    }),
    step('window', '7-day payout window', windowDone, eligibleAt ? 'Measured from the first funded trade or the last payout.' : 'Starts at your first funded trade.', {
      value: eligibleAt == null ? 'Waiting for a trade' : windowDone ? 'Open' : `${daysBetween(new Date(eligibleAt), now)} days left`,
      ratio: eligibleAt == null ? 0 : windowDone ? 1 : Math.min(1, 1 - daysBetween(new Date(eligibleAt), now) / 7),
    }),
    step('profitable-days', `${MIN_PROFITABLE_DAYS} profitable days at ${PROFITABLE_DAY_LABEL}`, daysDone, 'Net closed profit on each day must reach 0.1% of the starting balance.', {
      value: `${Math.min(profitableDays, MIN_PROFITABLE_DAYS)}/${MIN_PROFITABLE_DAYS} days`,
      ratio: profitableDays / MIN_PROFITABLE_DAYS,
    }),
    step('consistency', 'Best day ≤50% of profit', consistencyDone, 'No single entry day may contribute more than 50% of the cycle profit. Partial exits stay on their entry day.', {
      value: totalProfit.greaterThan(0) ? `${consistencyPct}%` : 'No profit yet',
      ratio: consistencyDone ? 1 : Math.min(1, 50 / Math.max(consistencyPct, 1)),
    }),
    step('positions', 'No open positions or pending orders', openDone, 'Close everything before requesting.', {
      value: `${input.openPositions + input.pendingOrders} open`,
    }),
    step('pending', 'No other pending payout', pendingDone, 'One payout request at a time per account.', {
      value: pendingDone ? 'Clear' : 'One pending',
    }),
    step('review', 'No payout hold or review flag', reviewDone, holdReason ?? (newsHold ? 'News-window review is open.' : riskOrAbuseFlag ? 'Account under review.' : 'Clear'), {
      value: reviewDone ? 'Clear' : 'On hold',
    }),
    step('amount', 'Minimum payout amount', amountDone, 'At least $25 or 1% of the balance, whichever is higher.', {
      value: `${money(input.available)} / ${money(input.minimum)}`,
      ratio: input.minimum > 0 ? input.available / input.minimum : 0,
    }),
  ]

  const { completed, total, next } = summarize(steps)
  const allDone = completed === total
  return {
    ...base,
    stage: allDone ? 'ready' : 'funded',
    title: allDone ? 'Ready to request a payout' : `${completed} of ${total} conditions met`,
    subtitle: next ? `Next: ${next.label.toLowerCase()}.` : 'Every condition is met — submit a request.',
    completed,
    total,
    ratio: completed / total,
    steps,
  }
}

export function buildPayoutProgress(input: ProgressInput): PayoutProgress {
  const { account } = input
  const label = account.customName?.trim() || account.displayId
  const statusLabel =
    account.status.startsWith('BREACHED') || account.status === 'EXPIRED'
      ? 'Closed'
      : account.status === 'FROZEN_STANDBY'
        ? 'Standby'
        : account.phase === 'FUNDED' || account.status === 'FUNDED'
          ? 'Funded'
          : account.status.startsWith('PASSED')
            ? 'Passed'
            : account.phase === 'PHASE_2'
              ? 'Phase 2'
              : 'Phase 1'

  const base: PayoutProgress = {
    accountId: account.id,
    displayId: account.displayId,
    label,
    statusLabel,
    stage: 'funded',
    title: '',
    subtitle: '',
    completed: 0,
    total: 0,
    ratio: 0,
    eligibleAt: input.cycleStart ? input.cycleStart.getTime() + PAYOUT_INTERVAL_MS : null,
    firstPayout: !input.hasPriorPayout,
    available: input.available,
    steps: [],
  }

  if (account.status.startsWith('BREACHED') || account.status === 'EXPIRED' || account.status === 'FROZEN_STANDBY') {
    const steps: ProgressStep[] = [
      {
        id: 'closed',
        label: account.status === 'FROZEN_STANDBY' ? 'Standby until the primary account breaches' : 'Account closed',
        state: 'blocked',
        detail: account.status === 'FROZEN_STANDBY' ? 'This backup account activates automatically when the primary breaches.' : 'No payouts can be requested from this account.',
      },
    ]
    return {
      ...base,
      stage: 'blocked',
      title: account.status === 'FROZEN_STANDBY' ? 'Frozen backup account' : 'This account is closed',
      subtitle: account.status === 'FROZEN_STANDBY' ? 'It is not part of the payout path until activated.' : 'Choose another account to track.',
      steps,
      total: 1,
    }
  }

  const isFunded = account.phase === 'FUNDED' || account.status === 'FUNDED'
  return isFunded ? fundedProgress(input, base) : evaluationProgress(input, base)
}
