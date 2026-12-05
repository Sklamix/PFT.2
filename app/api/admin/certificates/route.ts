import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { prisma } from '@/lib/prisma'
import { newPublicId } from '@/lib/certificates/issue'
import { isManualCertificate, manualDisplayMode, manualEventKey } from '@/lib/certificates/admin-issue'
import { isCertificateType } from '@/lib/certificates/types'

export const dynamic = 'force-dynamic'

const findTrader = (trader: string) =>
  prisma.user.findFirst({
    where: {
      OR: [{ id: trader }, { email: { equals: trader, mode: 'insensitive' } }],
    },
    select: { id: true, legalName: true, certificateNameConsentAt: true },
  })

export async function GET(request: Request) {
  const { error } = await requireAdmin()
  if (error) return error

  const params = new URL(request.url).searchParams
  const trader = params.get('trader')?.trim() ?? ''
  const status = params.get('status')
  let where: { userId?: string; status?: string } = {}
  if (trader.length > 0) {
    const user = await findTrader(trader)
    if (!user) return NextResponse.json({ error: 'Trader not found.' }, { status: 404 })
    where = { userId: user.id }
  } else if (status === 'VERIFIED' || status === 'REVOKED') {
    where = { status }
  }

  // Without `trader` this is the homepage feed: bounded, newest first, so the
  // desk can show exactly what the marketing section draws from.
  const take = trader.length > 0 ? 100 : Math.min(100, Math.max(1, Number(params.get('limit')) || 50))
  const certificates = await prisma.certificate.findMany({
    where,
    orderBy: { issuedAt: 'desc' },
    take,
    select: {
      publicId: true,
      type: true,
      status: true,
      issuedAt: true,
      eventKey: true,
      displayNameMode: true,
      revokeReason: true,
      user: { select: { name: true, legalName: true, certificateNameConsentAt: true } },
      account: { select: { planSize: true, challengeType: true } },
    },
  })

  return NextResponse.json({
    certificates: certificates.map((cert) => {
      const kycName =
        cert.displayNameMode === 'KYC' && cert.user.legalName && cert.user.certificateNameConsentAt
          ? cert.user.legalName
          : null
      const challenge =
        cert.account?.challengeType === 'ONE_STEP'
          ? '1-Step'
          : cert.account?.challengeType === 'TWO_STEP'
            ? '2-Step'
            : null
      return {
        publicId: cert.publicId,
        type: cert.type,
        status: cert.status,
        issuedAt: cert.issuedAt.toISOString(),
        manual: isManualCertificate(cert.eventKey),
        displayName: kycName ?? cert.user.name,
        accountLabel: cert.account ? `${cert.account.planSize.toString()}${challenge ? ` · ${challenge}` : ''}` : null,
        revokeReason: cert.revokeReason,
        renderUrl: `/api/certificates/${cert.publicId}/render`,
        verifyUrl: `/verify/${cert.publicId}`,
      }
    }),
  })
}

type Body = {
  trader?: unknown
  type?: unknown
  accountId?: unknown
  amount?: unknown
  displayName?: unknown
}

export async function POST(request: Request) {
  const { session, error } = await requireAdmin()
  if (error) return error
  const body = (await request.json().catch(() => null)) as Body | null
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Request body must be an object.' }, { status: 400 })

  const trader = typeof body.trader === 'string' ? body.trader.trim() : ''
  if (!trader) return NextResponse.json({ error: 'trader is required.' }, { status: 400 })
  if (!isCertificateType(body.type)) return NextResponse.json({ error: 'Unsupported certificate type.' }, { status: 400 })
  if (body.amount !== undefined && (typeof body.amount !== 'number' || !Number.isFinite(body.amount))) {
    return NextResponse.json({ error: 'amount must be a number.' }, { status: 400 })
  }

  const user = await findTrader(trader)
  if (!user) return NextResponse.json({ error: 'Trader not found.' }, { status: 404 })

  const eventKey = manualEventKey(body.type, randomUUID())
  const cert = await prisma.certificate.create({
    data: {
      publicId: newPublicId(),
      userId: user.id,
      type: body.type,
      eventKey,
      accountId: typeof body.accountId === 'string' && body.accountId.trim() ? body.accountId.trim() : null,
      issuedAt: new Date(),
      displayNameMode: manualDisplayMode(user),
    },
    select: { publicId: true },
  })

  await prisma.auditLog.create({
    data: {
      actorId: session?.sub ?? null,
      action: 'CERTIFICATE_ISSUED_MANUALLY',
      metadata: { publicId: cert.publicId, type: body.type, trader: user.id },
    },
  })

  return NextResponse.json(
    { publicId: cert.publicId, renderUrl: `/api/certificates/${cert.publicId}/render` },
    { status: 201 },
  )
}
