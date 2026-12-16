import { prisma } from '@/lib/prisma'
import { FUNDING_ACTIONS } from '@/lib/payouts/eligibility'
import { cycleWindowContaining, payoutEligibleAt } from '@/lib/payouts/cycle'
import { getActivePayoutHold } from '@/lib/payouts/holds'
import { buildPayoutProgress, type PayoutProgress } from '@/lib/payouts/progress'

/**
 * Aggregated read model for the minimalist "Payouts & Certificates" page.
 * Payouts come from the `Payout` model; certificates are derived from
 * successfully completed challenges (`PASSED_*` / `FUNDED` accounts).
 */

export type PayoutRow = {
  id: string
  accountId: string
  accountDisplayId: string
  amount: number
  profitSplitPct: number
  network: string
  status: 'PENDING' | 'APPROVED' | 'DISBURSED' | 'REJECTED' | 'MANUALLY_PAID'
  txHash: string | null
  rejectReason: string | null
  requestedAt: number
  reviewedAt: number | null
}

export type FundedAccountSummary = {
  id: string
  displayId: string
  customName: string | null
  primaryLabel: string
  profitSplitPct: number
  available: number
  eligibleAt: number | null
  cycleReferenceAt: number | null
}

export type AccountOption = {
  id: string
  displayId: string
  customName: string | null
  primaryLabel: string
  status: string
  phase: string
  statusLabel: string
  equity: number
}

export type CertificateCard = {
  id: string
  displayId: string
  kind: 'FUNDED' | 'PASSED_PHASE_1' | 'PASSED_PHASE_2'
  title: string
  planSize: number
  issuedAt: number
  statusLabel: string
}

export type PayoutsData = {
  payouts: PayoutRow[]
  totals: { withdrawn: number; pending: number }
  fundedAccounts: FundedAccountSummary[]
  allAccounts: AccountOption[]
  certificates: CertificateCard[]
  /** One entry per account the trader owns, in the same order as allAccounts. */
  progress: PayoutProgress[]
}

const round2 = (value: number) => Math.round(value * 100) / 100

function networkLabel(network: string): string {
  if (network === 'USDT_TRC20') return 'USDT · TRC-20'
  if (network === 'USDT_ERC20') return 'USDT · ERC-20'
  return network
}

function certificateMeta(kind: CertificateCard['kind']) {
  switch (kind) {
    case 'FUNDED':
      return { title: 'Funded Trader Certificate', statusLabel: 'Funded' }
    case 'PASSED_PHASE_2':
      return { title: 'Phase 2 Evaluation Passed', statusLabel: 'Phase 2 passed' }
    default:
      return { title: 'Phase 1 Evaluation Passed', statusLabel: 'Phase 1 passed' }
  }
}

export async function getPayoutsData(userId: string): Promise<PayoutsData> {
  const accounts = await prisma.tradingAccount.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      displayId: true,
      customName: true,
      planSize: true,
      status: true,
      phase: true,
      isDemo: true,
      equity: true,
      currentEquity: true,
      initialBalance: true,
      currentBalance: true,
      profitSplitPct: true,
      challengeType: true,
      profitTarget: true,
      tradingDaysCount: true,
      updatedAt: true,
    },
  })

  const payouts = await prisma.payout.findMany({
    where: { userId },
    orderBy: { requestedAt: 'desc' },
    take: 50,
  })

  // Demo accounts run on simulated funds: they have no payout path and never
  // appear in payout eligibility, progress or certificate projections.
  const payoutAccounts = accounts.filter((account) => !account.isDemo)
  const accountIds = payoutAccounts.map((account) => account.id)
  // Funding resets the account row in place. The first trade on that row can belong to
  // the evaluation, so the payout window starts at the funding audit marker instead.
  const fundingMarkers = await prisma.auditLog.findMany({
    where: { accountId: { in: accountIds }, action: { in: [...FUNDING_ACTIONS] } },
    orderBy: { createdAt: 'desc' },
    select: { accountId: true, createdAt: true },
  })
  const fundingTimeByAccount = new Map<string, Date>()
  for (const marker of fundingMarkers) {
    if (marker.accountId && !fundingTimeByAccount.has(marker.accountId)) {
      fundingTimeByAccount.set(marker.accountId, marker.createdAt)
    }
  }

  const payoutRows: PayoutRow[] = payouts.map((payout) => {
    const account = accounts.find((item) => item.id === payout.accountId)
    return {
      id: payout.id,
      accountId: payout.accountId,
      accountDisplayId: account?.displayId ?? payout.accountId,
      amount: round2(Number(payout.amount)),
      profitSplitPct: payout.profitSplitPct,
      network: networkLabel(payout.network),
      status: payout.status,
      txHash: payout.txHash,
      rejectReason: payout.rejectReason,
      requestedAt: payout.requestedAt.getTime(),
      reviewedAt: payout.reviewedAt ? payout.reviewedAt.getTime() : null,
    }
  })

  const withdrawn = round2(
    payouts.filter((payout) => payout.status === 'DISBURSED' || payout.status === 'MANUALLY_PAID').reduce((sum, payout) => sum + Number(payout.amount), 0),
  )
  const pending = round2(
    payouts
      .filter((payout) => payout.status === 'PENDING' || payout.status === 'APPROVED')
      .reduce((sum, payout) => sum + Number(payout.amount), 0),
  )

  // Per funded account: available payout balance (mirrors the POST /api/payouts
  // formula) and the eligibility timer (7-calendar-day blocks).
  const now = new Date()
  const fundedAccounts: FundedAccountSummary[] = []
  for (const account of payoutAccounts.filter((item) => item.status === 'FUNDED')) {
    const own = payouts.filter((payout) => payout.accountId === account.id)
    const paid = own
      .filter((payout) => payout.status === 'DISBURSED' || payout.status === 'MANUALLY_PAID')
      .reduce((sum, payout) => sum + Number(payout.amount), 0)
    const reserved = own
      .filter((payout) => payout.status === 'PENDING' || payout.status === 'APPROVED')
      .reduce((sum, payout) => sum + Number(payout.amount), 0)
    const debited = own
      .filter((payout) => (payout.status === 'PENDING' || payout.status === 'APPROVED') && payout.balanceReserved)
      .reduce((sum, payout) => sum + Number(payout.amount), 0)

    const accumulatedProfit = Number(account.currentBalance) - Number(account.initialBalance) + paid + debited
    const profitShare = accumulatedProfit > 0 ? (accumulatedProfit * account.profitSplitPct) / 100 : 0
    const available = round2(Math.max(0, profitShare - paid - reserved))

    const lastDisbursed = own
      .filter((payout) => payout.status === 'DISBURSED' || payout.status === 'MANUALLY_PAID')
      .sort((a, b) => {
        const aTime = a.reviewedAt ? a.reviewedAt.getTime() : a.requestedAt.getTime()
        const bTime = b.reviewedAt ? b.reviewedAt.getTime() : b.requestedAt.getTime()
        return bTime - aTime
      })[0]
    const lastPayoutAt = lastDisbursed
      ? (lastDisbursed.reviewedAt ?? lastDisbursed.requestedAt)
      : null
    const cycleReference = lastPayoutAt
      ? lastPayoutAt.getTime()
      : (fundingTimeByAccount.get(account.id)?.getTime() ?? null)

    fundedAccounts.push({
      id: account.id,
      displayId: account.displayId,
      customName: account.customName,
      primaryLabel: account.customName?.trim() || account.displayId,
      profitSplitPct: account.profitSplitPct,
      available,
      eligibleAt: cycleReference
        ? payoutEligibleAt({
            reference: new Date(cycleReference),
            now,
            lastPayoutAt,
          }).getTime()
        : null,
      cycleReferenceAt: cycleReference,
    })
  }

  // Path-to-first-payout projection, one card per purchased account. Everything here is
  // read-only; the server-side gate in eligibility.ts remains the only authorisation.
  const trader = await prisma.user.findUnique({
    where: { id: userId },
    select: { kycStatus: true, riskFlaggedAt: true, abuseFlaggedAt: true },
  })
  const fundedIds = payoutAccounts.filter((item) => item.status === 'FUNDED').map((item) => item.id)
  const earliestFunding = fundedIds
    .map((id) => fundingTimeByAccount.get(id))
    .filter((value): value is Date => Boolean(value))
    .sort((a, b) => a.getTime() - b.getTime())[0] ?? null

  const [fundedTrades, openPositionGroups, pendingOrderGroups] = await Promise.all([
    fundedIds.length === 0
      ? Promise.resolve([])
      : prisma.tradeHistory.findMany({
          where: {
            tradingAccountId: { in: fundedIds },
            ...(earliestFunding ? { openedAt: { gte: earliestFunding } } : {}),
          },
          select: { tradingAccountId: true, pnl: true, netPnl: true, openedAt: true, closedAt: true },
        }),
    prisma.position.groupBy({
      by: ['tradingAccountId'],
      where: { tradingAccountId: { in: accountIds }, status: 'OPEN' },
      _count: { _all: true },
    }),
    prisma.pendingTradeOrder.groupBy({
      by: ['tradingAccountId'],
      where: { tradingAccountId: { in: accountIds }, status: 'PENDING' },
      _count: { _all: true },
    }),
  ])
  const openByAccount = new Map(openPositionGroups.map((row) => [row.tradingAccountId, row._count._all]))
  const pendingByAccount = new Map(pendingOrderGroups.map((row) => [row.tradingAccountId, row._count._all]))

  const holdsByAccount = new Map<string, { reason: string | null; news: boolean }>()
  for (const accountId of fundedIds) {
    const [hold, news] = await Promise.all([
      getActivePayoutHold(prisma, accountId),
      prisma.auditLog.findFirst({
        where: {
          accountId,
          action: 'NEWS_WINDOW_EXPOSURE',
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
        select: { id: true },
      }),
    ])
    holdsByAccount.set(accountId, { reason: hold.active ? hold.reason : null, news: Boolean(news) })
  }

  const progress: PayoutProgress[] = payoutAccounts.map((account) => {
    const own = payouts.filter((payout) => payout.accountId === account.id)
    const funded = fundedAccounts.find((item) => item.id === account.id) ?? null
    const holds = holdsByAccount.get(account.id) ?? { reason: null, news: false }
    const anchor = funded?.cycleReferenceAt ? new Date(funded.cycleReferenceAt) : null
    const window = anchor ? cycleWindowContaining(anchor, now) : null
    const lastPayout = own
      .filter((payout) => payout.status === 'DISBURSED' || payout.status === 'MANUALLY_PAID')
      .sort((a, b) => {
        const aTime = a.reviewedAt ? a.reviewedAt.getTime() : a.requestedAt.getTime()
        const bTime = b.reviewedAt ? b.reviewedAt.getTime() : b.requestedAt.getTime()
        return bTime - aTime
      })[0]
    const lastPayoutAt = lastPayout ? (lastPayout.reviewedAt ?? lastPayout.requestedAt) : null
    const eligibleAt = anchor
      ? payoutEligibleAt({ reference: anchor, now, lastPayoutAt }).getTime()
      : null
    // Fixed 7-day window: only trades opened inside the current block feed either counter.
    const windowTrades = window
      ? fundedTrades.filter(
          (trade) =>
            trade.tradingAccountId === account.id &&
            trade.openedAt.getTime() >= window.start.getTime() &&
            trade.openedAt.getTime() < window.end.getTime(),
        )
      : []
    return buildPayoutProgress({
      account: {
        id: account.id,
        displayId: account.displayId,
        customName: account.customName,
        status: account.status,
        phase: account.phase,
        challengeType: account.challengeType,
        initialBalance: account.initialBalance,
        currentBalance: account.currentBalance,
        profitTarget: account.profitTarget,
        tradingDaysCount: account.tradingDaysCount,
      },
      now,
      kycApproved: trader?.kycStatus === 'APPROVED',
      riskOrAbuseFlag: Boolean(trader?.riskFlaggedAt || trader?.abuseFlaggedAt),
      payoutEligibleAt: eligibleAt,
      hasPriorPayout: own.some(
        (payout) => payout.status === 'DISBURSED' || payout.status === 'MANUALLY_PAID',
      ),
      trades: windowTrades,
      openPositions: openByAccount.get(account.id) ?? 0,
      pendingOrders: pendingByAccount.get(account.id) ?? 0,
      pendingPayouts: own.filter(
        (payout) => payout.status === 'PENDING' || payout.status === 'APPROVED',
      ).length,
      holdReason: holds.reason,
      newsHold: holds.news,
      available: funded?.available ?? 0,
      minimum: round2(Math.max(25, Number(account.currentBalance) * 0.01)),
    })
  })

  const allAccounts: AccountOption[] = payoutAccounts.map((account) => {
    const equity = Number(account.equity) || Number(account.currentEquity) || Number(account.currentBalance)
    return {
      id: account.id,
      displayId: account.displayId,
      customName: account.customName,
      primaryLabel: account.customName?.trim() || account.displayId,
      status: account.status,
      phase: account.phase,
      statusLabel:
        account.status.startsWith('BREACHED') || account.status === 'EXPIRED'
          ? 'Breached'
          : account.phase === 'FUNDED' || account.status === 'FUNDED'
            ? 'Funded'
            : account.phase === 'PHASE_2'
              ? 'Phase 2'
              : 'Phase 1',
      equity: Math.round(equity * 100) / 100,
    }
  })

  const certificates: CertificateCard[] = payoutAccounts
    .filter((account) => account.status === 'FUNDED' || account.status.startsWith('PASSED'))
    .map((account) => {
      const kind: CertificateCard['kind'] =
        account.status === 'FUNDED'
          ? 'FUNDED'
          : account.status === 'PASSED_PHASE_2'
            ? 'PASSED_PHASE_2'
            : 'PASSED_PHASE_1'
      const meta = certificateMeta(kind)
      return {
        id: account.id,
        displayId: account.displayId,
        kind,
        title: meta.title,
        planSize: account.planSize,
        issuedAt: account.updatedAt.getTime(),
        statusLabel: meta.statusLabel,
      }
    })

  return {
    payouts: payoutRows,
    totals: { withdrawn, pending },
    fundedAccounts,
    allAccounts,
    certificates,
    progress,
  }
}
