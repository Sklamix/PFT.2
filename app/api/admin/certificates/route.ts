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
  const trader = new URL(request.url).searchParams.get('trader')?.trim() ?? ''
  if (!trader) return NextResponse.json({ error: 'trader is required.' }, { status: 400 })
  const user = await findTrader(trader)
  if (!user) return NextResponse.json({ error: 'Trader not found.' }, { status: 404 })

  const certificates = await prisma.certificate.findMany({
    where: { userId: user.id },
    orderBy: { issuedAt: 'desc' },
    select: { publicId: true, type: true, status: true, issuedAt: true, eventKey: true },
  })
  return NextResponse.json({
    certificates: certificates.map((cert) => ({
      publicId: cert.publicId,
      type: cert.type,
      status: cert.status,
      issuedAt: cert.issuedAt.toISOString(),
      manual: isManualCertificate(cert.eventKey),
      renderUrl: `/api/certificates/${cert.publicId}/render`,
    })),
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
