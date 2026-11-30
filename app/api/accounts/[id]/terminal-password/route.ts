import { NextResponse } from 'next/server'

import { sendTradingPasswordEmail } from '@/lib/email/account-credentials'
import { prisma } from '@/lib/prisma'
import { authorizeAccount } from '@/lib/trader/guard'
import { isRateLimited } from '@/lib/trader/rate-limit'
import { revealTerminalPassword, rotateTerminalCredential } from '@/lib/trader/terminal-password-repo'

export const dynamic = 'force-dynamic'

const MINUTE = 60_000

/** Reveals the sealed password once, on explicit user action only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { session, error } = await authorizeAccount(id)
  if (error) return error
  if (!session) return NextResponse.json({ error: 'Sign in to continue' }, { status: 401 })

  if (await isRateLimited(`tpwd-read:${id}`, 20, MINUTE)) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a minute.' }, { status: 429 })
  }

  const reveal = await revealTerminalPassword(id)
  return NextResponse.json(reveal, { headers: { 'Cache-Control': 'no-store' } })
}

/** Reissues the trading password for the trader's own account and emails it once. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { session, error } = await authorizeAccount(id)
  if (error) return error
  if (!session) return NextResponse.json({ error: 'Sign in to continue' }, { status: 401 })

  // Separate keys: one bucket cannot enforce both a short and a long window.
  const [shortLimited, longLimited] = await Promise.all([
    isRateLimited(`tpwd:${id}`, 1, 10 * MINUTE),
    isRateLimited(`tpwd-day:${id}`, 5, 24 * 60 * MINUTE),
  ])
  if (shortLimited || longLimited) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 })
  }

  const password = await rotateTerminalCredential(id, session.sub)
  const account = await prisma.tradingAccount.findUnique({
    where: { id },
    select: {
      displayId: true,
      mt5Login: true,
      mt5Server: true,
      user: { select: { email: true, name: true } },
    },
  })
  if (!account) return NextResponse.json({ error: 'Trading account not found' }, { status: 404 })

  const result = await sendTradingPasswordEmail({
    email: account.user.email,
    fullName: account.user.name,
    displayId: account.displayId,
    mt5Login: account.mt5Login,
    mt5Server: account.mt5Server,
    password,
  })
  // The password is already rotated even when delivery fails; the trader can
  // request another one after the cooldown. It is never returned in the JSON.
  if (result.status !== 'SENT') {
    return NextResponse.json({ error: 'Password changed but the email could not be sent.' }, { status: 502 })
  }
  return NextResponse.json({ emailed: true })
}
