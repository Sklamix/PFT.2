import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin/auth'
import { jsonError, safeError } from '@/lib/admin/http'

export const dynamic = 'force-dynamic'

/**
 * Undo a mistaken revocation. Restoring puts the certificate back in the
 * public feed immediately, so it is ADMIN-only and always audited.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const { session, error } = await requireAdmin()
  if (error) return error
  if (session.role !== 'ADMIN') return jsonError('Only an admin can restore a certificate.', 403)

  try {
    const { publicId } = await params
    const restored = await prisma.certificate.updateMany({
      where: { publicId, status: 'REVOKED' },
      data: { status: 'VERIFIED', revokedAt: null, revokeReason: null, revokedById: null },
    })
    if (restored.count === 0) return jsonError('Certificate not found or already verified.', 409)

    await prisma.auditLog.create({
      data: {
        actorId: session.sub,
        action: 'CERTIFICATE_RESTORED',
        metadata: { certificateId: publicId },
      },
    })

    return NextResponse.json({ ok: true, publicId })
  } catch (err) {
    return safeError(err)
  }
}
