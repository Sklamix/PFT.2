import { Prisma, WalletNetwork } from '@prisma/client'
import { NextResponse } from 'next/server'
import { recomputeMetrics } from '@/lib/admin/risk'
import { checkPayoutEligibility, type PayoutEligibilityCode } from '@/lib/payouts/eligibility'
import { payoutAvailableBalance } from '@/lib/payouts/available'
import { ledgerEntriesAfterBaselineWhere } from '@/lib/finance/baseline'
import { payoutCreationBlockedByClosure } from '@/lib/accounts/inactivity-closure'
import { prisma } from '@/lib/prisma'
import { requireTrader } from '@/lib/trader/auth'
import { recordActivity } from '@/lib/admin/activity'
import { idempotencyKeyFromRequest, scopedIdempotencyKey } from '@/lib/finance/idempotency'
import { PAYOUT_EXECUTION_POLICIES } from '@/lib/admin/payout-execution'

const ELIGIBILITY_STATUS: Record<PayoutEligibilityCode, number> = {
  ACCOUNT_NOT_FOUND: 404,
  DEMO_ACCOUNT: 403,
  KYC_REQUIRED: 403,
  NO_TRADES: 400,
  PAYOUT_TOO_EARLY: 400,
  OPEN_POSITIONS: 409,
  PENDING_ORDERS: 409,
  PAYOUT_ALREADY_PENDING: 409,
  NEWS_REVIEW_HOLD: 409,
  PAYOUT_REVIEW_HOLD: 409,
  RISK_REVIEW_HOLD: 409,
  ABUSE_HOLD: 403,
  NOT_ENOUGH_PROFITABLE_DAYS: 400,
  NO_PROFIT: 400,
  CONSISTENCY_FAILED: 400,
  AMOUNT_TOO_SMALL: 400,
}

export const dynamic = 'force-dynamic'

function parseAmount(value: unknown): Prisma.Decimal | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const amount = String(value)
  if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(amount)) return null
  const parsed = new Prisma.Decimal(amount)
  return parsed.greaterThan(0) ? parsed : null
}

function validWalletAddress(network: WalletNetwork, address: string) {
  if (network === 'USDT_TRC20') return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)
  return /^0x[a-fA-F0-9]{40}$/.test(address)
}

const PAYOUT_SELECT = {
  id: true,
  amount: true,
  network: true,
  status: true,
  requestedAt: true,
} as const

export async function POST(request: Request) {
  const { session, error } = await requireTrader()
  if (error) return error

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object.' }, { status: 400 })
  }

  const input = body as Record<string, unknown>
  const accountId = typeof input.accountId === 'string' ? input.accountId.trim() : ''
  const walletAddress = typeof input.walletAddress === 'string' ? input.walletAddress.trim() : ''
  const amount = parseAmount(input.amount)
  const network =
    input.network === 'USDT_TRC20' || input.network === 'USDT_ERC20'
      ? input.network
      : undefined

  if (!accountId) return NextResponse.json({ error: 'accountId is required.' }, { status: 400 })
  if (!amount) {
    return NextResponse.json({ error: 'amount must be a positive number with at most two decimals.' }, { status: 400 })
  }
  if (!network) {
    return NextResponse.json({ error: 'network must be USDT_TRC20 or USDT_ERC20.' }, { status: 400 })
  }
  if (!validWalletAddress(network, walletAddress)) {
    return NextResponse.json({ error: 'walletAddress is invalid for the selected network.' }, { status: 400 })
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Payout requests require a configured database.' }, { status: 503 })
  }

  const rawRequestKey = idempotencyKeyFromRequest(request)
  if (request.headers.get('Idempotency-Key') != null && rawRequestKey == null) {
    return NextResponse.json({ error: 'Idempotency-Key is invalid.' }, { status: 400 })
  }
  const requestKey = rawRequestKey ? scopedIdempotencyKey('PAYOUT', session.sub, rawRequestKey) : null

  try {
    const payout = await prisma.$transaction(async (tx) => {
      if (requestKey) {
        const existing = await tx.payout.findFirst({
          where: { userId: session.sub, requestKey },
          select: PAYOUT_SELECT,
        })
        if (existing) return { payout: existing, duplicate: true }
      }

      // Serialize payout eligibility/reservation with the trading engine and other payouts.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "TradingAccount"
        WHERE "id" = ${accountId} AND "userId" = ${session.sub}
        FOR UPDATE
      `
      if (locked.length === 0) return { error: 'FUNDED_ACCOUNT_NOT_FOUND' as const }

      // Re-check the idempotency key after the lock: a concurrent request may have
      // committed while this transaction was waiting.
      if (requestKey) {
        const existing = await tx.payout.findFirst({
          where: { userId: session.sub, requestKey },
          select: PAYOUT_SELECT,
        })
        if (existing) return { payout: existing, duplicate: true }
      }

      const account = await tx.tradingAccount.findFirst({
        where: { id: accountId, userId: session.sub, status: 'FUNDED', archivedAt: null },
        select: {
          id: true,
          userId: true,
          status: true,
          archivedAt: true,
          isDemo: true,
          riskReviewAt: true,
          initialBalance: true,
          startingBalance: true,
          dailyStartingEquity: true,
          currentBalance: true,
          currentEquity: true,
          balance: true,
          equity: true,
          peakEquity: true,
          profitSplitPct: true,
          reservedPayoutAmount: true,
          inactivityClosureClaimedAt: true,
        },
      })
      if (!account) return { error: 'FUNDED_ACCOUNT_NOT_FOUND' as const }
      if (account.archivedAt != null) return { error: 'FUNDED_ACCOUNT_NOT_FOUND' as const }
      // Demo money is simulated: it can never leave the platform.
      if (account.isDemo) return { error: 'DEMO_ACCOUNT' as const }

      // D8: ANY inactivity-closure claim — live or stale — blocks new payouts. A stale
      // claim is resolved only by the closure worker (takeover/finalize/release) or the
      // next Cron pass, so a payout can never be created after closure obtained priority.
      const closureGate = payoutCreationBlockedByClosure({
        claimClaimedAt: account.inactivityClosureClaimedAt,
        now: new Date(),
      })
      if (closureGate.blocked) return { error: 'ACCOUNT_CLOSING' as const }
      if (account.riskReviewAt != null) {
        return { error: 'PAYOUT_RECONCILIATION_REQUIRED' as const, code: 'RISK_REVIEW', difference: '0.00' }
      }

      // No payout while financial reconciliation is incomplete.
      const [unresolvedFx, baseline] = await Promise.all([
        tx.fxReconciliation.count({ where: { accountId, status: 'UNRESOLVED' } }),
        tx.accountLedgerBaseline.findFirst({ where: { accountId }, orderBy: { version: 'desc' } }),
      ])
      const [ledger, ledgerEntries] = await Promise.all([
        tx.accountLedgerEntry.aggregate({
          where: ledgerEntriesAfterBaselineWhere(accountId, baseline),
          _sum: { amount: true },
        }),
        tx.accountLedgerEntry.count({ where: { accountId } }),
      ])
      if (unresolvedFx > 0) {
        return { error: 'PAYOUT_RECONCILIATION_REQUIRED' as const, code: 'UNRESOLVED_FX', unresolvedFx }
      }
      const reconstructionBase = baseline?.amount ?? account.initialBalance
      const expectedBalance = reconstructionBase.plus(ledger._sum.amount ?? new Prisma.Decimal(0))
      const difference = account.currentBalance.minus(expectedBalance)
      if (ledgerEntries > 0 && !difference.isZero()) {
        return {
          error: 'PAYOUT_RECONCILIATION_REQUIRED' as const,
          code: 'LEDGER_DISCREPANCY',
          difference: difference.toFixed(2),
        }
      }
      if (ledgerEntries === 0 && !baseline) {
        return { error: 'PAYOUT_RECONCILIATION_REQUIRED' as const, code: 'BASELINE_REQUIRED', difference: '0.00' }
      }

      const eligibility = await checkPayoutEligibility(tx, {
        accountId,
        userId: session.sub,
        amount,
      })
      if (!eligibility.ok) {
        return {
          error: 'PAYOUT_INELIGIBLE' as const,
          code: eligibility.code,
          message: eligibility.message,
        }
      }

      const startingBalanceDecimal = new Prisma.Decimal(account.startingBalance)
      const cycleProfit = account.currentBalance.minus(startingBalanceDecimal)
      const abnormal = amount.gte(10_000) || cycleProfit.gte(startingBalanceDecimal.mul(0.5))
      if (abnormal) {
        await tx.auditLog.create({
          data: {
            actorId: session.sub,
            accountId: account.id,
            action: 'PAYOUT_ABNORMAL_PROFIT',
            reason: 'Payout amount or cycle profit exceeds review threshold',
            metadata: {
              amount: amount.toFixed(2),
              cycleProfit: cycleProfit.toFixed(2),
              startingBalance: account.startingBalance,
            },
          },
        })
      }

      const [reserved, paid] = await Promise.all([
        tx.payout.aggregate({
          where: { accountId, status: { in: ['PENDING', 'APPROVED'] } },
          _sum: { amount: true },
        }),
        tx.payout.aggregate({
          where: { accountId, status: { in: ['DISBURSED', 'MANUALLY_PAID'] } },
          _sum: { amount: true },
        }),
      ])
      const previouslyDebited = await tx.payout.aggregate({
        where: { accountId, status: { in: ['PENDING', 'APPROVED'] }, balanceReserved: true },
        _sum: { amount: true },
      })
      const reservedAmount = reserved._sum.amount ?? new Prisma.Decimal(0)
      const paidAmount = paid._sum.amount ?? new Prisma.Decimal(0)
      const debitedAmount = previouslyDebited._sum.amount ?? new Prisma.Decimal(0)
      const available = payoutAvailableBalance({
        currentBalance: account.currentBalance,
        initialBalance: account.initialBalance,
        paidAmount,
        reservedAmount,
        debitedAmount,
        profitSplitPct: account.profitSplitPct,
      })
      if (amount.greaterThan(available)) {
        return {
          error: 'INSUFFICIENT_PAYOUT_BALANCE' as const,
          available: available.greaterThan(0) ? available.toFixed(2) : '0.00',
        }
      }

      const reservedBalance = await tx.tradingAccount.updateMany({
        where: {
          id: account.id,
          userId: session.sub,
          status: 'FUNDED',
          isDemo: false,
          reservedPayoutAmount: account.reservedPayoutAmount,
          currentBalance: account.currentBalance,
          currentEquity: account.currentEquity,
          balance: account.balance,
          equity: account.equity,
          dailyStartingEquity: account.dailyStartingEquity,
          peakEquity: account.peakEquity,
        },
        data: {
          reservedPayoutAmount: reservedAmount.plus(amount),
          currentBalance: { decrement: amount },
          currentEquity: { decrement: amount },
          balance: { decrement: amount.toNumber() },
          equity: { decrement: amount.toNumber() },
          dailyStartingBalance: { decrement: amount },
          dailyStartingEquity: { decrement: amount },
          ...recomputeMetrics({
            initialBalance: Number(account.initialBalance),
            dailyStartingEquity: Number(account.dailyStartingEquity.minus(amount)),
            currentEquity: Number(account.currentEquity.minus(amount)),
          }),
        },
      })
      if (reservedBalance.count !== 1) return { error: 'PAYOUT_BALANCE_CHANGED' as const }

      const row = await tx.payout.create({
        data: {
          userId: account.userId,
          accountId: account.id,
          amount,
          profitSplitPct: account.profitSplitPct,
          walletAddress,
          network,
          status: 'PENDING',
          balanceReserved: true,
          requestKey,
          // PFT never transfers funds for a new payout: the owner pays off-platform
          // and confirms it through the owner-only manual flow.
          executionPolicy: PAYOUT_EXECUTION_POLICIES.MANUAL_V1,
        },
        select: PAYOUT_SELECT,
      })
      await tx.auditLog.create({
        data: {
          actorId: session.sub,
          accountId: account.id,
          action: 'PAYOUT_REQUESTED',
          metadata: { payoutId: row.id, amount: amount.toFixed(2), network },
        },
      })
      await tx.accountLedgerEntry.create({
        data: {
          accountId: account.id,
          type: 'PAYOUT_RESERVE',
          amount: amount.negated(),
          currency: 'USD',
          balanceAfter: account.currentBalance.minus(amount),
          refType: 'PAYOUT',
          refId: row.id,
          idempotencyKey: `payout-reserve:${row.id}`,
          metadata: { network, amount: amount.toFixed(2) },
        },
      })
      return { payout: row }
    })

    if ('error' in payout) {
      if (payout.error === 'ACCOUNT_CLOSING') {
        return NextResponse.json(
          { error: 'This account is being closed for inactivity. Payout requests are unavailable.' },
          { status: 409 },
        )
      }
      if (payout.error === 'DEMO_ACCOUNT') {
        return NextResponse.json(
          { error: 'Demo accounts use simulated funds and cannot request payouts.', code: 'DEMO_ACCOUNT' },
          { status: 403 },
        )
      }
      if (payout.error === 'FUNDED_ACCOUNT_NOT_FOUND') {
        return NextResponse.json({ error: 'Funded account not found.' }, { status: 404 })
      }
      if (payout.error === 'INSUFFICIENT_PAYOUT_BALANCE') {
        return NextResponse.json(
          { error: 'Requested amount exceeds your available payout balance.', available: payout.available },
          { status: 400 },
        )
      }
      if (payout.error === 'PAYOUT_INELIGIBLE') {
        return NextResponse.json(
          { error: payout.message, code: payout.code },
          { status: ELIGIBILITY_STATUS[payout.code] },
        )
      }
      if (payout.error === 'PAYOUT_RECONCILIATION_REQUIRED') {
        const message =
          payout.code === 'UNRESOLVED_FX'
            ? 'A closed trade still has an unresolved FX conversion. Payouts resume after reconciliation.'
            : payout.code === 'RISK_REVIEW'
              ? 'The account is under a conservative risk review. Payouts resume after the position valuation is resolved.'
              : payout.code === 'BASELINE_REQUIRED'
                ? 'This legacy account needs a financial baseline before a payout can be calculated.'
                : 'The account ledger does not reconcile to its current balance. Payouts are paused for review.'
        return NextResponse.json(
          { error: message, code: payout.code, difference: 'difference' in payout ? payout.difference : undefined },
          { status: 409 },
        )
      }
      if (payout.error === 'PAYOUT_BALANCE_CHANGED' && requestKey) {
        const existing = await prisma.payout.findFirst({
          where: { userId: session.sub, requestKey },
          select: PAYOUT_SELECT,
        })
        if (existing) return NextResponse.json({ payout: existing }, { status: 201 })
      }
      return NextResponse.json(
        { error: 'Your payout balance changed. Refresh your account and try again.' },
        { status: 409 },
      )
    }

    if (!('duplicate' in payout) || !payout.duplicate) {
      void recordActivity({
        actorId: session.sub,
        action: 'TRADER_PAYOUT_REQUESTED',
        request,
        metadata: {
          payoutId: payout.payout.id,
          amount: Number(payout.payout.amount),
          network: payout.payout.network,
        },
      })
    }
    return NextResponse.json({ payout: payout.payout }, { status: 201 })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') {
      return NextResponse.json(
        { error: 'Your payout balance changed. Refresh your account and try again.' },
        { status: 409 },
      )
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002' && requestKey) {
      const existing = await prisma.payout.findFirst({
        where: { userId: session.sub, requestKey },
        select: PAYOUT_SELECT,
      })
      if (existing) return NextResponse.json({ payout: existing }, { status: 201 })
    }
    console.error('[pft payouts] Request creation failed', err)
    return NextResponse.json({ error: 'Unable to create payout request.' }, { status: 500 })
  }
}
