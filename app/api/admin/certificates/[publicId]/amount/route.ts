import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin/auth'
import { jsonError, safeError } from '@/lib/admin/http'

export const dynamic = 'force-dynamic'

/**
 * Set or clear the confirmed amount on a manual PAYOUT certificate.
 *
 * Certificates linked to a real Payout row ignore this column entirely: the
 * financial record always wins. This exists for cards issued by hand, which
 * otherwise have no amount to show.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const { session, error } = await requireAdmin()
  if (error) return error
  if (session.role !== 'ADMIN') return jsonError('Only an admin can change a certificate amount.', 403)

  try {
    const { publicId } = await params
    const body = (await req.json().catch(() => ({}))) as { amount?: unknown }
    const raw = body.amount
    if (raw !== null && (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0 || raw > 10_000_000)) {
      return jsonError('amount must be a positive number below 10,000,000, or null.', 400)
    }

    const cert = await prisma.certificate.findUnique({
      where: { publicId },
      select: { id: true, type: true, payoutId: true },
    })
    if (!cert) return jsonError('Certificate not found.', 404)
    if (cert.type !== 'PAYOUT') return jsonError('Only PAYOUT certificates carry an amount.', 400)
    if (cert.payoutId) return jsonError('This certificate is linked to a payout; edit the payout instead.', 409)

    await prisma.certificate.update({
      where: { id: cert.id },
      data: { amount: raw === null ? null : new Prisma.Decimal(raw.toFixed(2)) },
    })

    await prisma.auditLog.create({
      data: {
        actorId: session.sub,
        action: 'CERTIFICATE_AMOUNT_UPDATED',
        metadata: { certificateId: publicId, amount: raw },
      },
    })

    return NextResponse.json({ ok: true, publicId, amount: raw })
  } catch (err) {
    return safeError(err)
  }
}
