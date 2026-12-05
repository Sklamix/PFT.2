import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { safeError } from '@/lib/admin/http'
import { clampDays, collectPipeline } from '@/lib/admin/pipeline'

export const dynamic = 'force-dynamic'

/** Per-order pipeline cards for the Sales tab. */
export async function GET(request: Request) {
  const { error } = await requireAdmin()
  if (error) return error
  try {
    const days = clampDays(new URL(request.url).searchParams.get('days'))
    return NextResponse.json(await collectPipeline(days))
  } catch (error) {
    return safeError(error)
  }
}
