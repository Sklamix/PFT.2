import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { assertSameOrigin } from '@/lib/security/csrf'
import { handleSupportError, readSupportJson } from '@/lib/support/http'
import { parseHistory } from '@/lib/ai/history'
import { parseIdempotencyKey } from '@/lib/support/types'
import {
  IdempotencyConflictError,
  IdempotencyInProgressError,
  type IdempotencyStore,
  type StoredIdempotencyRecord,
} from '@/lib/ai/request-idempotency'
import { HandoffFailedError, handleSupportChat } from '@/lib/ai/support-chat'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const MAX_MESSAGE = 1_000
const SESSION_LIMIT = 10
const IP_LIMIT = 60
const HOUR = 60 * 60_000
const TTL = 24 * HOUR
const NO_STORE = { 'Cache-Control': 'no-store' } as const

type GuestRecord = StoredIdempotencyRecord & { status: string }

/**
 * Module-local idempotency for anonymous visitors. A serverless deployment can
 * still answer duplicate requests from one instance; a durable store can be
 * swapped in later without touching the pipeline. No personal data is stored.
 */
const guestClaims = new Map<string, GuestRecord>()

const guestIdempotencyStore: IdempotencyStore = {
  async pruneExpired({ userId, keyHash, now }) {
    for (const [key, record] of guestClaims) {
      if (!key.startsWith(`${userId}:${keyHash}:`)) continue
      if (record.expiresAt && record.expiresAt <= now) guestClaims.delete(key)
    }
  },
  async claim({ userId, keyHash, requestHash }) {
    const key = `${userId}:${keyHash}:${requestHash}`
    if (guestClaims.has(`${userId}:${keyHash}:`)) {
      // A different key is still present: let runIdempotentRequest inspect it.
      const existing = [...guestClaims.entries()].find(([k]) => k.startsWith(`${userId}:${keyHash}:`))
      if (existing && existing[1].requestHash !== requestHash) return false
      if (existing) return true
    }
    guestClaims.set(key, { requestHash, status: 'IN_PROGRESS', result: null, expiresAt: null })
    return true
  },
  async find({ userId, keyHash }) {
    const existing = [...guestClaims.entries()].find(([k]) => k.startsWith(`${userId}:${keyHash}:`))
    return existing ? existing[1] : null
  },
  async complete({ userId, keyHash, requestHash, result, completedAt, expiresAt: _expiresAt }) {
    guestClaims.set(`${userId}:${keyHash}:${requestHash}`, {
      requestHash,
      status: 'COMPLETED',
      result,
      expiresAt: new Date(completedAt.getTime() + TTL),
    })
  },
}

function visitorId(request: Request, sessionToken: string) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  return createHash('sha256').update(`${sessionToken}:${forwarded}`).digest('hex').slice(0, 32)
}

function clientIp(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
}

/**
 * Anonymous traffic must not depend on the authenticated rate-limit table:
 * the landing page works without a database connection, and a visitor has no
 * user id. A shared durable store can replace this map in a multi-instance
 * deployment; the failure mode here is a slightly higher per-instance quota.
 */
const visitorBuckets = new Map<string, { count: number; resetAt: number }>()

function limitVisitor(key: string, limit: number, windowMs: number, message: string) {
  const now = Date.now()
  for (const [bucketKey, bucket] of visitorBuckets) {
    if (bucket.resetAt <= now) visitorBuckets.delete(bucketKey)
  }
  const current = visitorBuckets.get(key)
  if (!current || current.resetAt <= now) {
    visitorBuckets.set(key, { count: 1, resetAt: now + windowMs })
    return null
  }
  if (current.count >= limit) {
    return NextResponse.json({ error: message }, { status: 429, headers: NO_STORE })
  }
  current.count += 1
  return null
}

/** Public FAQ chat for the landing page. Never creates a ticket or stores PII. */
export async function POST(request: Request) {
  const originError = assertSameOrigin(request)
  if (originError) return originError

  const body = await readSupportJson(request).catch(() => null)
  if (!body) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400, headers: NO_STORE })
  }
  const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.slice(0, 200) : ''
  if (sessionToken.length < 16) {
    return NextResponse.json({ error: 'A visitor session is required.' }, { status: 400, headers: NO_STORE })
  }

  const limitedSession = limitVisitor(
    `support:visitor:${createHash('sha256').update(sessionToken).digest('hex').slice(0, 32)}`,
    SESSION_LIMIT,
    HOUR,
    'Too many questions. Please try again later.',
  )
  if (limitedSession) return limitedSession

  const limitedIp = limitVisitor(
    `support:visitor-ip:${createHash('sha256').update(clientIp(request)).digest('hex').slice(0, 32)}`,
    IP_LIMIT,
    HOUR,
    'Too many questions from this network. Please try again later.',
  )
  if (limitedIp) return limitedIp

  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (message.length < 2 || message.length > MAX_MESSAGE) {
    return NextResponse.json({ error: 'Message must be between 2 and 1000 characters.' }, { status: 400, headers: NO_STORE })
  }
  const history = parseHistory(body.history)
  if (!Array.isArray(history)) {
    return NextResponse.json({ error: history.error }, { status: 400, headers: NO_STORE })
  }
  const idempotencyKey = parseIdempotencyKey(body.idempotencyKey)
  if (!idempotencyKey) {
    return NextResponse.json({ error: 'idempotencyKey is required.' }, { status: 400, headers: NO_STORE })
  }

  try {
    const result = await handleSupportChat(
      {
        userId: visitorId(request, sessionToken),
        message,
        history,
        forceHandoff: false,
        idempotencyKey,
        request,
      },
      {
        idempotencyStore: guestIdempotencyStore,
        loadTraderContext: async () => null,
        findRecentHandoffTicket: async () => null,
        // A visitor cannot open a ticket: the UI offers a sign-in link instead.
        addTraderMessage: async () => { throw new HandoffFailedError() },
        createTicket: async () => { throw new HandoffFailedError() },
      },
    )
    const publicResult = { ...result }
    delete publicResult.reviewAnswer
    if (publicResult.handoff) publicResult.handoff = null
    return NextResponse.json(publicResult, { headers: NO_STORE })
  } catch (cause) {
    if (cause instanceof HandoffFailedError) {
      return NextResponse.json(
        { answer: null, suggestedHandoff: true, handoffReason: 'visitor_handoff_requires_signin' },
        { headers: NO_STORE },
      )
    }
    if (cause instanceof IdempotencyConflictError) {
      return NextResponse.json({ error: 'This request key was already used.' }, { status: 409, headers: NO_STORE })
    }
    if (cause instanceof IdempotencyInProgressError) {
      return NextResponse.json(
        { error: 'This request is still being processed.' },
        { status: 503, headers: { ...NO_STORE, 'Retry-After': '2' } },
      )
    }
    return handleSupportError(cause)
  }
}
