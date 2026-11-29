import { NextResponse } from 'next/server'

import { recordActivity } from '@/lib/admin/activity'
import { clientIp } from '@/lib/security/client-ip'
import { authenticateTrader } from '@/lib/trader/accounts'
import { applyTraderCookie, issueTraderSession, type TraderSession } from '@/lib/trader/auth'
import { issueStepUpEmailCode } from '@/lib/trader/email-codes'
import { resolveAccountByLogin } from '@/lib/trader/login-by-account'
import {
  getLoginRiskContext,
  isLoginRisky,
  recordFailedLogin,
  recordSuccessfulLogin,
} from '@/lib/trader/login-risk'
import { isRateLimited, resetRateLimit } from '@/lib/trader/rate-limit'
import { verifyTerminalCredential } from '@/lib/trader/terminal-password-repo'
import { prisma } from '@/lib/prisma'

const INVALID = { error: 'Invalid login, server or password.' }
const TOO_MANY = { error: 'Too many attempts. Try again in a few minutes.' }
const WINDOW_MS = 15 * 60_000

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      login?: unknown
      server?: unknown
      password?: unknown
    } | null
    const login = typeof body?.login === 'string' ? body.login.trim() : ''
    const server = typeof body?.server === 'string' ? body.server.trim() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!login || !server || !password || login.length > 32 || server.length > 64) {
      return NextResponse.json({ error: 'Login, server and password are required.' }, { status: 400 })
    }

    // Rate limiting happens before any account resolution, so an unknown login
    // cannot be probed through timing or through the response body.
    const loginKey = `terminal-login:${login}`
    const ipKey = `terminal-login-ip:${clientIp(request)}`
    const [loginLimited, ipLimited] = await Promise.all([
      isRateLimited(loginKey, 10, WINDOW_MS),
      isRateLimited(ipKey, 100, WINDOW_MS),
    ])
    if (loginLimited || ipLimited) return NextResponse.json(TOO_MANY, { status: 429 })

    const account = await resolveAccountByLogin(login, server)
    if (!account) {
      if (process.env.DATABASE_URL) await recordFailedLogin(login)
      return NextResponse.json(INVALID, { status: 401 })
    }

    // The challenge trading password is the primary secret. The PFT account
    // password is only accepted for legacy accounts that never got one.
    const credentialCheck = await verifyTerminalCredential(account.accountId, password)
    let session: TraderSession | null = null
    if (credentialCheck === 'locked') {
      return NextResponse.json(TOO_MANY, { status: 429 })
    } else if (credentialCheck === 'ok') {
      const owner = await prisma.user.findUnique({
        where: { id: account.userId },
        select: { name: true, tokenVersion: true },
      })
      if (owner) {
        session = {
          sub: account.userId,
          email: account.email,
          name: owner.name,
          tokenVersion: owner.tokenVersion,
        }
      }
    } else if (credentialCheck === 'missing') {
      const legacy = await authenticateTrader(account.email, password)
      if (legacy && legacy.sub === account.userId) session = legacy
    }

    if (!session) {
      if (process.env.DATABASE_URL) await recordFailedLogin(login)
      return NextResponse.json(INVALID, { status: 401 })
    }

    if (process.env.DATABASE_URL) {
      const risk = await getLoginRiskContext(account.email)
      if (risk && isLoginRisky(risk, clientIp(request))) {
        const issued = await issueStepUpEmailCode(account.email)
        if (!issued.ok) {
          return NextResponse.json({ error: 'Unable to send a verification code right now.' }, { status: 503 })
        }
        // The existing step-up endpoints need the email; the account id keeps the
        // mobile shell on the same trading account after verification.
        return NextResponse.json({ stepUp: true, email: account.email, accountId: account.accountId })
      }
    }

    const issued = await issueTraderSession(session, request)
    if (process.env.DATABASE_URL) {
      await recordSuccessfulLogin(issued.sub, request)
      // Same mechanism as /api/terminal/active-account: the mobile shell opens
      // straight into the account that was used to sign in.
      await prisma.user.update({
        where: { id: issued.sub },
        data: { lastActiveAccountId: account.accountId },
        select: { id: true },
      })
    }
    await Promise.all([resetRateLimit(loginKey), resetRateLimit(ipKey)])
    void recordActivity({
      actorId: issued.sub,
      action: 'TRADER_LOGIN',
      request,
      metadata: { method: 'terminal-credentials' },
    })
    return applyTraderCookie(NextResponse.json({ trader: issued, accountId: account.accountId }), issued)
  } catch (error) {
    console.error('[pft terminal] Terminal login failed', error)
    return NextResponse.json({ error: 'Unable to sign in right now' }, { status: 503 })
  }
}
