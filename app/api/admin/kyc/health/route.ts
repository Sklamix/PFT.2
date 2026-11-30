import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { readDiditHealthConfig } from '@/lib/kyc/didit'

export const dynamic = 'force-dynamic'

/**
 * ADMIN-only Didit configuration check. Returns flags only — never API keys,
 * workflow ids or webhook secrets. Credits are observational: no paid session is
 * created just to probe them.
 */
export async function GET() {
  const { error } = await requireAdmin()
  if (error) return error

  return NextResponse.json(
    { ...readDiditHealthConfig(), checkedAt: new Date().toISOString() },
    { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
  )
}
