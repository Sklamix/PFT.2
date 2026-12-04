import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { safeError } from '@/lib/admin/http'
import { clampWindowDays, collectFunnel } from '@/lib/ops/funnel'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { error } = await requireAdmin()
  if (error) return error
  try {
    const days = clampWindowDays(new URL(request.url).searchParams.get('days'))
    return NextResponse.json(await collectFunnel(days))
  } catch (error) {
    return safeError(error)
  }
}
