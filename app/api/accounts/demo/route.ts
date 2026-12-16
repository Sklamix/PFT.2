import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'
import { buildDemoPlan, demoPlansPayload, parseDemoAccountRequest } from '@/lib/accounts/demo'
import { AccountLimitError, getActiveDemoAccountCount } from '@/lib/accounts/limits'
import { prisma } from '@/lib/prisma'
import {
  AccountProvisioningUserError,
  provisionChallengeAccounts,
} from '@/lib/provisioning/challenge-account'
import { requireTrader } from '@/lib/trader/auth'

export const dynamic = 'force-dynamic'

/**
 * Free demo challenges. A demo account is a full Challenge row provisioned on the
 * trading server (`mt5Server`), so it appears in the dashboard, the terminal and
 * the native app like any other account — but it runs on simulated funds, never
 * consumes paid allocation limits and can never request a payout.
 */

export async function GET() {
  const { session, error } = await requireTrader()
  if (error) return error
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Demo accounts require a configured database.' }, { status: 503 })
  }
  try {
    const active = await getActiveDemoAccountCount(prisma, session.sub)
    return NextResponse.json(demoPlansPayload(active))
  } catch (err) {
    console.error('[pft demo-accounts] Failed to load demo plans', err)
    return NextResponse.json({ error: 'Unable to load demo account options.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const { session, error } = await requireTrader()
  if (error) return error
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Demo accounts require a configured database.' }, { status: 503 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }
  const parsed = parseDemoAccountRequest(body)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const trader = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { abuseFlaggedAt: true },
    })
    if (trader?.abuseFlaggedAt) {
      return NextResponse.json(
        { error: 'Account creation is paused while an abuse review is open.' },
        { status: 403 },
      )
    }

    const plan = buildDemoPlan(parsed.input)
    const result = await prisma.$transaction((tx) =>
      provisionChallengeAccounts(tx, {
        userId: session.sub,
        orderId: `demo-${randomUUID()}`,
        providerOrderId: `demo-${randomUUID()}`,
        plan,
        isDemo: true,
      }),
    )

    return NextResponse.json(
      {
        account: {
          id: result.primary.id,
          displayId: result.primary.displayId,
          mt5Login: result.primary.mt5Login,
          mt5Server: result.primary.mt5Server,
          status: result.primary.status,
          planSize: plan.planSize,
          challengeType: parsed.input.challengeType,
          drawdownMode: plan.drawdownMode,
          phase: 'PHASE_1',
          leverage: '1:100',
          isDemo: true,
        },
      },
      { status: 201 },
    )
  } catch (err) {
    if (err instanceof AccountLimitError) {
      return NextResponse.json({ error: err.message }, { status: 409 })
    }
    if (err instanceof AccountProvisioningUserError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.code === 'user_not_found' ? 404 : 409 },
      )
    }
    console.error('[pft demo-accounts] Failed to create demo account', err)
    return NextResponse.json({ error: 'Unable to create the demo account.' }, { status: 500 })
  }
}
