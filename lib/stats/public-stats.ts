import { Prisma } from '@prisma/client'
import { formatCurrency } from '@/lib/challenges'
import { TYPE_LABELS } from '@/lib/certificates/types'
import { certificateAmountValue } from '@/lib/certificates/service'
import { prisma } from '@/lib/prisma'
import { DEFAULT_PLATFORM_STATS } from './defaults'
import type {
  PayoutProofInput,
  PublicCertificate,
  PublicPayout,
  PublicPlatformStats,
  PublicStatsPayload,
} from './types'

const STATS_ID = 'global'
const PUBLIC_CERTIFICATE_LIMIT = 6

function toNumber(value: Prisma.Decimal | number | string) {
  return Number(value)
}

function serializeStats(row: {
  totalRewardsPaid: Prisma.Decimal
  fundedTradersCount: number
  avgPayoutTimeHours: number
  countriesServedCount: number
  lastUpdatedAt: Date
}): PublicPlatformStats {
  return {
    totalRewardsPaid: toNumber(row.totalRewardsPaid),
    fundedTradersCount: row.fundedTradersCount,
    avgPayoutTimeHours: row.avgPayoutTimeHours,
    countriesServedCount: row.countriesServedCount,
    lastUpdatedAt: row.lastUpdatedAt.toISOString(),
  }
}

function serializePayout(
  row: {
    id: string
    traderName: string
    countryCode: string
    accountSize: Prisma.Decimal
    payoutAmount: Prisma.Decimal
    payoutMethod: string
    createdAt: Date
  },
  certificateId: string | null = null,
): PublicPayout {
  return {
    id: row.id,
    traderName: row.traderName,
    countryCode: row.countryCode,
    accountSize: toNumber(row.accountSize),
    payoutAmount: toNumber(row.payoutAmount),
    payoutMethod: row.payoutMethod,
    createdAt: row.createdAt.toISOString(),
    certificateId,
  }
}

/**
 * Maps `Payout.id` → public certificate id for the proofs that actually came from
 * a disbursed payout. Only VERIFIED PAYOUT certificates are returned, so a revoked
 * certificate silently removes the "Verify" affordance instead of dead-linking.
 */
async function resolveCertificateIds(
  rows: Array<{ sourcePayoutId: string | null }>,
): Promise<Map<string, string>> {
  const payoutIds = rows
    .map((row) => row.sourcePayoutId)
    .filter((id): id is string => typeof id === 'string' && id.length > 0)

  if (payoutIds.length === 0) return new Map()

  const certificates = await prisma.certificate.findMany({
    where: { payoutId: { in: payoutIds }, type: 'PAYOUT', status: 'VERIFIED' },
    select: { publicId: true, payoutId: true },
    orderBy: { issuedAt: 'desc' },
  })

  const byPayout = new Map<string, string>()
  for (const certificate of certificates) {
    if (!certificate.payoutId || byPayout.has(certificate.payoutId)) continue
    byPayout.set(certificate.payoutId, certificate.publicId)
  }
  return byPayout
}

async function ensureStatsRow() {
  return prisma.platformStats.upsert({
    where: { id: STATS_ID },
    create: {
      id: STATS_ID,
      totalRewardsPaid: new Prisma.Decimal(DEFAULT_PLATFORM_STATS.totalRewardsPaid),
      fundedTradersCount: DEFAULT_PLATFORM_STATS.fundedTradersCount,
      avgPayoutTimeHours: DEFAULT_PLATFORM_STATS.avgPayoutTimeHours,
      countriesServedCount: DEFAULT_PLATFORM_STATS.countriesServedCount,
      lastUpdatedAt: new Date(),
    },
    update: {},
  })
}

/**
 * Verified achievements are real, publicly verifiable records at /verify/<id>.
 * Only the fields already rendered on that page are projected here; no amount or
 * private user data leaves the database.
 */
async function listPublicCertificates(): Promise<PublicCertificate[]> {
  const rows = await prisma.certificate.findMany({
    where: {
      status: 'VERIFIED',
      OR: [{ accountId: null }, { account: { isDemo: false } }],
    },
    orderBy: { issuedAt: 'desc' },
    take: PUBLIC_CERTIFICATE_LIMIT,
    select: {
      publicId: true,
      type: true,
      issuedAt: true,
      displayNameMode: true,
      showAmount: true,
      amount: true,
      account: { select: { planSize: true, challengeType: true } },
      payout: { select: { amount: true, paidAmount: true } },
      user: { select: { name: true, legalName: true, certificateNameConsentAt: true } },
    },
  })

  return rows.map((row) => {
    const kycName =
      row.displayNameMode === 'KYC' && row.user.legalName && row.user.certificateNameConsentAt
        ? row.user.legalName
        : null
    const challenge =
      row.account?.challengeType === 'ONE_STEP'
        ? '1-Step'
        : row.account?.challengeType === 'TWO_STEP'
          ? '2-Step'
          : null

    return {
      publicId: row.publicId,
      label: TYPE_LABELS[row.type as keyof typeof TYPE_LABELS] ?? row.type,
      displayName: kycName ?? row.user.name,
      accountLabel: row.account
        ? `${formatCurrency(row.account.planSize)}${challenge ? ` · ${challenge}` : ''}`
        : null,
      // A payout card without its amount is the one thing visitors check first.
      amountLabel:
        row.type === 'PAYOUT' && row.showAmount
          ? certificateAmountValue({ amount: row.amount, payout: row.payout })
          : null,
      achievedAt: row.issuedAt.toISOString(),
    }
  })
}

export async function getPublicStats(limit = 16): Promise<PublicStatsPayload> {
  const [statsRow, proofRows, totals, certificates] = await Promise.all([
    prisma.platformStats.findUnique({ where: { id: STATS_ID } }),
    prisma.payoutProof.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    prisma.payoutProof.aggregate({
      _count: { _all: true },
      _sum: { payoutAmount: true },
    }),
    listPublicCertificates(),
  ])

  const certificateIds = await resolveCertificateIds(proofRows)

  return {
    stats: statsRow ? serializeStats(statsRow) : DEFAULT_PLATFORM_STATS,
    payouts: proofRows.map((row) =>
      serializePayout(row, row.sourcePayoutId ? certificateIds.get(row.sourcePayoutId) ?? null : null),
    ),
    proofs: {
      count: totals._count._all,
      total: toNumber(totals._sum.payoutAmount ?? 0),
    },
    certificates,
    source: statsRow || proofRows.length || certificates.length ? 'database' : 'fallback',
  }
}

export async function listPayoutProofs(limit = 50) {
  const rows = await prisma.payoutProof.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  const certificateIds = await resolveCertificateIds(rows)
  return rows.map((row) =>
    serializePayout(row, row.sourcePayoutId ? certificateIds.get(row.sourcePayoutId) ?? null : null),
  )
}

export async function createPayoutProof(input: PayoutProofInput) {
  const createdAt = input.createdAt ? new Date(input.createdAt) : new Date()

  return prisma.$transaction(async (tx) => {
    const proof = await tx.payoutProof.create({
      data: {
        traderName: input.traderName,
        countryCode: input.countryCode,
        accountSize: new Prisma.Decimal(input.accountSize),
        payoutAmount: new Prisma.Decimal(input.payoutAmount),
        payoutMethod: input.payoutMethod,
        createdAt,
      },
    })

    await tx.platformStats.upsert({
      where: { id: STATS_ID },
      create: {
        id: STATS_ID,
        totalRewardsPaid: new Prisma.Decimal(DEFAULT_PLATFORM_STATS.totalRewardsPaid + input.payoutAmount),
        fundedTradersCount: DEFAULT_PLATFORM_STATS.fundedTradersCount,
        avgPayoutTimeHours: DEFAULT_PLATFORM_STATS.avgPayoutTimeHours,
        countriesServedCount: DEFAULT_PLATFORM_STATS.countriesServedCount,
        lastUpdatedAt: new Date(),
      },
      update: {
        totalRewardsPaid: { increment: new Prisma.Decimal(input.payoutAmount) },
        lastUpdatedAt: new Date(),
      },
    })

    return serializePayout(proof)
  })
}

function publicTraderName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length < 2) return parts[0] || 'Verified trader'
  return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase() || ''}.`
}

/**
 * Best-effort projection of a real disbursed trader payout into the public feed.
 * Called after the payout transaction commits, so stats failures can never block
 * a trader payout. The unique sourcePayoutId keeps retries idempotent.
 */
export async function recordDisbursedPayoutProof(payoutId: string) {
  return prisma.$transaction(async (tx) => {
    const payout = await tx.payout.findUnique({
      where: { id: payoutId },
      include: { user: true, account: true },
    })
    if (!payout || (payout.status !== 'DISBURSED' && payout.status !== 'MANUALLY_PAID')) return null

    const existing = await tx.payoutProof.findUnique({ where: { sourcePayoutId: payout.id } })
    if (existing) return serializePayout(existing)

    const amount = toNumber(payout.amount)
    const country = payout.user.country?.trim().toUpperCase() || ''
    const countryCode = /^[A-Z]{2}$/.test(country) ? country : 'UN'
    const proof = await tx.payoutProof.create({
      data: {
        traderName: publicTraderName(payout.user.name),
        countryCode,
        accountSize: new Prisma.Decimal(payout.account.planSize),
        payoutAmount: new Prisma.Decimal(amount),
        payoutMethod: payout.network.startsWith('USDT') ? 'USDT' : payout.network,
        sourcePayoutId: payout.id,
        createdAt: payout.reviewedAt ?? new Date(),
      },
    })

    await tx.platformStats.upsert({
      where: { id: STATS_ID },
      create: {
        id: STATS_ID,
        totalRewardsPaid: new Prisma.Decimal(DEFAULT_PLATFORM_STATS.totalRewardsPaid + amount),
        fundedTradersCount: DEFAULT_PLATFORM_STATS.fundedTradersCount,
        avgPayoutTimeHours: DEFAULT_PLATFORM_STATS.avgPayoutTimeHours,
        countriesServedCount: DEFAULT_PLATFORM_STATS.countriesServedCount,
        lastUpdatedAt: new Date(),
      },
      update: {
        totalRewardsPaid: { increment: new Prisma.Decimal(amount) },
        lastUpdatedAt: new Date(),
      },
    })

    return serializePayout(proof)
  })
}

export async function deletePayoutProof(id: string) {
  return prisma.$transaction(async (tx) => {
    const proof = await tx.payoutProof.findUnique({ where: { id } })
    if (!proof) return null

    await tx.payoutProof.delete({ where: { id } })
    const stats = await tx.platformStats.findUnique({ where: { id: STATS_ID } })
    if (stats) {
      const nextTotal = Math.max(0, toNumber(stats.totalRewardsPaid) - toNumber(proof.payoutAmount))
      await tx.platformStats.update({
        where: { id: STATS_ID },
        data: {
          totalRewardsPaid: new Prisma.Decimal(nextTotal),
          lastUpdatedAt: new Date(),
        },
      })
    }

    return serializePayout(proof)
  })
}

/**
 * Adds payouts created since the previous update to the public total and refreshes
 * derived counters. Admin-created rows already increment the total, so they are
 * never counted twice: their write also advances `lastUpdatedAt`.
 */
export async function recalculatePlatformStats() {
  const stats = await ensureStatsRow()
  const since = stats.lastUpdatedAt

  const [unprocessed, countryGroups, fundedAccounts] = await Promise.all([
    prisma.payoutProof.aggregate({
      where: { createdAt: { gt: since } },
      _sum: { payoutAmount: true },
    }),
    prisma.payoutProof.groupBy({ by: ['countryCode'] }),
    prisma.tradingAccount.count({
      where: { isDemo: false, OR: [{ phase: 'FUNDED' }, { status: 'FUNDED' }] },
    }),
  ])

  const nextTotal = toNumber(stats.totalRewardsPaid) + toNumber(unprocessed._sum.payoutAmount ?? 0)
  const updated = await prisma.platformStats.update({
    where: { id: STATS_ID },
    data: {
      totalRewardsPaid: new Prisma.Decimal(nextTotal),
      fundedTradersCount: Math.max(stats.fundedTradersCount, fundedAccounts),
      countriesServedCount: Math.max(stats.countriesServedCount, countryGroups.length),
      lastUpdatedAt: new Date(),
    },
  })

  return {
    stats: serializeStats(updated),
    addedRewards: toNumber(unprocessed._sum.payoutAmount ?? 0),
    source: 'database' as const,
  }
}
