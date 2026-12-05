import { prisma } from '@/lib/prisma'
import { ensureCertificatesForUser } from './issue'
import { isApprovedSymbol, isNameMode, isTheme, TYPE_LABELS, TYPE_TITLES } from './types'

type Decimal = import('@prisma/client').Prisma.Decimal
const ACHIEVEMENT_ACTIONS = ['PHASE_PASSED', 'ACCOUNT_AUTO_FUNDED']

type CertificateWithRelations = {
  id: string
  userId: string
  publicId: string
  type: string
  status: string
  theme: string
  symbol: string | null
  displayNameMode: string
  showAmount: boolean
  /** Manual PAYOUT certificates only; linked certificates use the Payout row. */
  amount: Decimal | null
  issuedAt: Date
  revokedAt: Date | null
  revokeReason: string | null
  accountId: string | null
  account: { planSize: number; challengeType: string; displayId: string } | null
  payout: { amount: Decimal; paidAmount: Decimal | null; network: string; requestedAt: Date; approvedAt: Date | null; paidAt: Date | null } | null
  user: { name: string; legalName: string | null; certificateNameConsentAt: Date | null; kycVerifiedAt: Date | null }
}

export function resolveDisplayName(cert: CertificateWithRelations): string {
  if (cert.displayNameMode === 'KYC' && cert.user.legalName && cert.user.certificateNameConsentAt) {
    return cert.user.legalName
  }
  return cert.user.name
}

export function accountLabel(account: { planSize: number; challengeType: string } | null): string | null {
  if (!account) return null
  const challenge =
    account.challengeType === 'ONE_STEP' ? '1-Step' : account.challengeType === 'TWO_STEP' ? '2-Step' : account.challengeType
  return `$${account.planSize.toLocaleString('en-US')} · ${challenge}`
}

export function payoutAmountValue(payout: { amount: Decimal; paidAmount: Decimal | null } | null): string | null {
  if (!payout) return null
  const value = Number(payout.paidAmount ?? payout.amount)
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * The amount shown on a PAYOUT certificate.
 *
 * A linked Payout row always wins: it is the authoritative financial record.
 * Manual certificates have no payout, so the amount captured at issuance is
 * used instead. `null` means "do not print a number" — never `$0.00`.
 */
export function certificateAmountValue(cert: {
  amount: Decimal | null
  payout: { amount: Decimal; paidAmount: Decimal | null } | null
}): string | null {
  const fromPayout = payoutAmountValue(cert.payout)
  if (fromPayout) return fromPayout
  if (cert.amount == null) return null
  const value = Number(cert.amount)
  if (!Number.isFinite(value) || value <= 0) return null
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * Legacy PAYOUT certificates were issued with `payoutId = NULL`. When the trader
 * has exactly one DISBURSED/PAID payout, we can safely link the amount; with
 * several payouts we refuse to guess and return null (no $0.00, no wrong number).
 */
export async function latestPayoutFor(userId: string): Promise<{ amount: Decimal; paidAmount: Decimal | null; network: string; requestedAt: Date; approvedAt: Date | null; paidAt: Date | null } | null> {
  const payouts = await prisma.payout.findMany({
    where: { userId, status: { in: ['DISBURSED', 'MANUALLY_PAID'] } },
    select: { amount: true, paidAmount: true, network: true, requestedAt: true, approvedAt: true, paidAt: true },
    orderBy: { requestedAt: 'desc' },
  })
  if (payouts.length !== 1) return null
  return payouts[0]
}

/** Achievement date from the authoritative record, never the lazy issue timestamp. */
export async function resolveAchievementDate(
  cert: Pick<CertificateWithRelations, 'type' | 'issuedAt' | 'accountId' | 'payout' | 'user'>,
  auditDates?: Map<string, Date>,
): Promise<Date> {
  if (cert.type === 'PAYOUT') {
    return cert.payout?.paidAt ?? cert.payout?.approvedAt ?? cert.payout?.requestedAt ?? cert.issuedAt
  }
  if (cert.type === 'VERIFICATION') return cert.user.kycVerifiedAt ?? cert.issuedAt
  if (!cert.accountId) return cert.issuedAt
  if (auditDates) return auditDates.get(cert.accountId) ?? cert.issuedAt

  const row = await prisma.auditLog.findFirst({
    where: { accountId: cert.accountId, action: { in: ACHIEVEMENT_ACTIONS } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  })
  return row?.createdAt ?? cert.issuedAt
}

async function loadAchievementDates(accountIds: string[]): Promise<Map<string, Date>> {
  if (accountIds.length === 0) return new Map()
  const rows = await prisma.auditLog.findMany({
    where: { accountId: { in: accountIds }, action: { in: ACHIEVEMENT_ACTIONS } },
    orderBy: { createdAt: 'desc' },
    select: { accountId: true, createdAt: true },
  })
  const dates = new Map<string, Date>()
  for (const row of rows) {
    if (row.accountId && !dates.has(row.accountId)) dates.set(row.accountId, row.createdAt)
  }
  return dates
}

export function formatIssueDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date)
}

const OWNER_SELECT = {
  id: true,
  userId: true,
  publicId: true,
  type: true,
  status: true,
  theme: true,
  symbol: true,
  displayNameMode: true,
  showAmount: true,
  amount: true,
  issuedAt: true,
  revokedAt: true,
  revokeReason: true,
  accountId: true,
  account: { select: { planSize: true, challengeType: true, displayId: true } },
  payout: { select: { amount: true, paidAmount: true, network: true, requestedAt: true, approvedAt: true, paidAt: true } },
} as const

export async function getOwnerCertificates(userId: string) {
  await ensureCertificatesForUser(userId)
  const certs = await prisma.certificate.findMany({
    where: { userId },
    orderBy: { issuedAt: 'desc' },
    select: OWNER_SELECT,
  })
  const [user, auditDates] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, legalName: true, certificateNameConsentAt: true, kycVerifiedAt: true },
    }),
    loadAchievementDates(certs.map((cert) => cert.accountId).filter((id): id is string => Boolean(id))),
  ])
  return Promise.all(certs.map((cert) => serializeOwner(cert, user, auditDates)))
}

async function serializeOwner(
  cert: Omit<CertificateWithRelations, 'user'>,
  user: { name: string; legalName: string | null; certificateNameConsentAt: Date | null; kycVerifiedAt: Date | null },
  auditDates: Map<string, Date>,
) {
  const withUser = { ...cert, user }
  const showAmount = cert.type === 'PAYOUT' ? cert.showAmount : false
  const achievedAt = await resolveAchievementDate(withUser, auditDates)
  const payout = cert.payout ?? (showAmount ? await latestPayoutFor(cert.userId) : null)
  return {
    publicId: cert.publicId,
    type: cert.type,
    title: TYPE_TITLES[cert.type as keyof typeof TYPE_TITLES] ?? cert.type,
    label: TYPE_LABELS[cert.type as keyof typeof TYPE_LABELS] ?? cert.type,
    status: cert.status,
    theme: cert.theme,
    symbol: cert.symbol,
    displayNameMode: cert.displayNameMode,
    hasKycName: Boolean(user.legalName),
    kycConsentGiven: Boolean(user.certificateNameConsentAt),
    showAmount,
    displayName: resolveDisplayName(withUser),
    accountLabel: accountLabel(cert.account),
    amountLabel: showAmount ? certificateAmountValue({ amount: cert.amount, payout }) : null,
    issuedAt: achievedAt.toISOString(),
    achievedAt: achievedAt.toISOString(),
  }
}

export async function getPublicCertificate(publicId: string) {
  const cert = await prisma.certificate.findUnique({
    where: { publicId },
    select: {
      ...OWNER_SELECT,
      user: { select: { name: true, legalName: true, certificateNameConsentAt: true, kycVerifiedAt: true } },
    },
  })
  if (!cert) return null
  const showAmount = cert.type === 'PAYOUT' && cert.showAmount && cert.status === 'VERIFIED'
  const achievedAt = await resolveAchievementDate(cert)
  const payout = cert.payout ?? (showAmount ? await latestPayoutFor(cert.userId) : null)
  return {
    publicId: cert.publicId,
    type: cert.type,
    title: TYPE_TITLES[cert.type as keyof typeof TYPE_TITLES] ?? cert.type,
    label: TYPE_LABELS[cert.type as keyof typeof TYPE_LABELS] ?? cert.type,
    status: cert.status,
    theme: cert.theme,
    symbol: cert.symbol,
    displayName: resolveDisplayName(cert),
    accountLabel: accountLabel(cert.account),
    amountLabel: showAmount ? certificateAmountValue({ amount: cert.amount, payout }) : null,
    issuedAt: achievedAt.toISOString(),
    achievedAt: achievedAt.toISOString(),
    revokeReason: cert.revokeReason,
  }
}

export type DesignInput = {
  theme?: unknown
  symbol?: unknown
  displayNameMode?: unknown
  showAmount?: unknown
  kycConsent?: unknown
}

export async function saveCertificateDesign(userId: string, publicId: string, input: DesignInput) {
  const cert = await prisma.certificate.findUnique({
    where: { publicId },
    select: { id: true, userId: true, type: true },
  })
  if (!cert || cert.userId !== userId) return { error: 'Certificate not found' as const }

  const data: Record<string, unknown> = {}

  if (input.theme !== undefined) {
    if (!isTheme(input.theme)) return { error: 'Unsupported theme' as const }
    data.theme = input.theme
  }
  if (input.symbol !== undefined) {
    if (!isApprovedSymbol(input.symbol)) return { error: 'Unsupported symbol' as const }
    data.symbol = input.symbol === null || (input.symbol as string) === '' ? null : (input.symbol as string)
  }
  if (input.showAmount !== undefined) {
    if (typeof input.showAmount !== 'boolean') return { error: 'Invalid showAmount' as const }
    data.showAmount = input.showAmount
  }
  if (input.displayNameMode !== undefined) {
    if (!isNameMode(input.displayNameMode)) return { error: 'Unsupported name mode' as const }
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { legalName: true, certificateNameConsentAt: true } })
    if (input.displayNameMode === 'KYC') {
      if (!user.legalName) return { error: 'No verified legal name is available from KYC.' as const }
      // Explicit consent is required once; an already-recorded consent stays valid
      // so the trader can keep editing the design without re-consenting each save.
      if (!user.certificateNameConsentAt && input.kycConsent !== true) return { error: 'Consent to public display is required.' as const }
      if (!user.certificateNameConsentAt) await prisma.user.update({ where: { id: userId }, data: { certificateNameConsentAt: new Date() } })
    }
    data.displayNameMode = input.displayNameMode
  }

  await prisma.certificate.update({ where: { id: cert.id }, data })
  return { ok: true as const }
}

export async function grantKycNameConsent(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { legalName: true } })
  if (!user.legalName) return { legalName: null as string | null, granted: false }
  await prisma.user.update({ where: { id: userId }, data: { certificateNameConsentAt: new Date() } })
  return { legalName: user.legalName, granted: true }
}
