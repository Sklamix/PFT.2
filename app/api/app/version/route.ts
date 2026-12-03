import { NextResponse } from 'next/server'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const dynamic = 'force-dynamic'

const MANIFEST_PATH = path.join(process.cwd(), 'public', 'downloads', 'terminal-release.json')

export type AppRelease = {
  versionName: string
  versionCode: number
  apkUrl: string
  sha256: string
  size: number
  changelog: string[]
  publishedAt: string
}

export async function GET() {
  try {
    const raw = await readFile(MANIFEST_PATH, 'utf8')
    const release = JSON.parse(raw) as AppRelease
    if (
      typeof release.versionName !== 'string' ||
      !Number.isInteger(release.versionCode) ||
      typeof release.apkUrl !== 'string' ||
      typeof release.sha256 !== 'string' ||
      !Number.isInteger(release.size)
    ) {
      throw new Error('Invalid release manifest')
    }
    return NextResponse.json(release, {
      headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' },
    })
  } catch {
    return NextResponse.json(
      { error: 'No release available' },
      { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } },
    )
  }
}
