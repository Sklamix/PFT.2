import { NextResponse } from 'next/server'

import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/** Public list of trading server names for the terminal login form. */
export async function GET() {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { servers: [] },
        { headers: { 'Cache-Control': 'public, max-age=600' } },
      )
    }
    const rows = await prisma.tradingAccount.findMany({
      where: { archivedAt: null },
      select: { mt5Server: true },
      distinct: ['mt5Server'],
    })
    const servers = rows
      .map((row) => row.mt5Server.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))
    return NextResponse.json({ servers }, { headers: { 'Cache-Control': 'public, max-age=600' } })
  } catch (error) {
    console.error('[pft terminal] Failed to list trading servers', error)
    return NextResponse.json({ servers: [] }, { headers: { 'Cache-Control': 'public, max-age=600' } })
  }
}
