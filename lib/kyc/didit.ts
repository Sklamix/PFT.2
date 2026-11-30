import { createHmac, timingSafeEqual } from 'crypto'

const DIDIT_API_BASE = 'https://verification.didit.me/v3'
const WORKFLOW_CACHE_MS = 5 * 60_000
const CREDITS_OBSERVATION_MS = 60 * 60_000

export type DiditFailureCode = 'DIDIT_NO_CREDITS' | 'DIDIT_API_KEY' | 'DIDIT_NETWORK' | 'DIDIT_HTTP_ERROR'

/**
 * Provider failure with the raw status/body kept for server logs and admin activity.
 * Only `code` and a human message are ever mapped to an API response.
 */
export class DiditApiError extends Error {
  readonly code: DiditFailureCode
  readonly status: number | null
  readonly body: unknown

  constructor(input: {
    code: DiditFailureCode
    status: number | null
    body?: unknown
    message?: string
    cause?: unknown
  }) {
    super(input.message ?? `Didit ${input.status}: ${JSON.stringify(input.body ?? null).slice(0, 800)}`, {
      cause: input.cause,
    })
    this.name = 'DiditApiError'
    this.code = input.code
    this.status = input.status
    this.body = input.body ?? null
  }
}

type CreditsObservation = { status: 'ok' | 'insufficient'; expires: number }
let creditsObservation: CreditsObservation | null = null

function observeCredits(status: 'ok' | 'insufficient') {
  creditsObservation = { status, expires: Date.now() + CREDITS_OBSERVATION_MS }
}

/** Derived from real session attempts only; never probed with a paid test session. */
export function diditCreditsStatus(): 'ok' | 'insufficient' | 'unknown' {
  if (!creditsObservation || creditsObservation.expires <= Date.now()) return 'unknown'
  return creditsObservation.status
}

export type DiditHealth = {
  apiKey: 'configured' | 'missing'
  workflowId: 'configured' | 'resolved' | 'missing'
  webhookSecret: 'configured' | 'missing'
  credits: 'ok' | 'insufficient' | 'unknown'
}

/** Flags only — env values and secrets are never returned. */
export function readDiditHealthConfig(env: Record<string, string | undefined> = process.env): DiditHealth {
  const workflowConfigured = Boolean(env.DIDIT_WORKFLOW_ID?.trim())
  const workflowResolved =
    !workflowConfigured && Boolean(workflowCache && workflowCache.expires > Date.now())
  return {
    apiKey: env.DIDIT_API_KEY?.trim() ? 'configured' : 'missing',
    workflowId: workflowConfigured ? 'configured' : workflowResolved ? 'resolved' : 'missing',
    webhookSecret: env.DIDIT_WEBHOOK_SECRET?.trim() ? 'configured' : 'missing',
    credits: diditCreditsStatus(),
  }
}

export type DiditFailure = {
  httpStatus: number
  code: string
  userMessage: string
  diditStatus: number | null
  body: unknown
}

/** Maps a provider failure to a public response; raw details stay in logs/metadata. */
export function describeDiditFailure(error: unknown): DiditFailure {
  const unavailable = {
    httpStatus: 503,
    userMessage: 'Identity verification is temporarily unavailable. Our team has been notified — please try again later.',
  }
  if (error instanceof DiditApiError) {
    if (error.code === 'DIDIT_NO_CREDITS' || error.code === 'DIDIT_API_KEY') {
      return { ...unavailable, code: error.code, diditStatus: error.status, body: error.body }
    }
    if (error.code === 'DIDIT_NETWORK') {
      return {
        httpStatus: 504,
        code: error.code,
        userMessage: 'Verification provider did not respond. Please try again in a minute.',
        diditStatus: error.status,
        body: error.body,
      }
    }
    return {
      httpStatus: 502,
      code: error.code,
      userMessage: 'Unable to start Didit verification right now.',
      diditStatus: error.status,
      body: error.body,
    }
  }
  return {
    httpStatus: 502,
    code: 'UNKNOWN',
    userMessage: 'Unable to start Didit verification right now.',
    diditStatus: null,
    body: null,
  }
}

export type DiditSession = {
  session_id: string
  url: string
  status: string
}

type DiditWorkflow = {
  workflow_id: string
  workflow_type: string
  status: string
  is_default?: boolean
}

let workflowCache: { id: string; expires: number } | null = null

function apiKey() {
  const key = process.env.DIDIT_API_KEY?.trim()
  if (!key) {
    throw new DiditApiError({ code: 'DIDIT_API_KEY', status: null, message: 'DIDIT_API_KEY is not configured' })
  }
  return key
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function hasNoCredits(body: unknown) {
  if (!isRecord(body) || typeof body.detail !== 'string') return false
  return /(?:not|don'?t|do not)\s+(?:have\s+)?enough\s+credits/i.test(body.detail)
}

async function diditFetch(path: string, init?: RequestInit) {
  let response: Response
  try {
    response = await fetch(`${DIDIT_API_BASE}${path}`, {
      ...init,
      headers: {
        'x-api-key': apiKey(),
        Accept: 'application/json',
        ...init?.headers,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
  } catch (error) {
    if (error instanceof DiditApiError) throw error
    throw new DiditApiError({
      code: 'DIDIT_NETWORK',
      status: null,
      message: error instanceof Error ? error.message : 'Didit request failed',
      cause: error,
    })
  }
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    let body: unknown = text
    try {
      body = JSON.parse(text)
    } catch {
      // Non-JSON error body: keep the raw text for logging.
    }
    const code: DiditFailureCode =
      response.status === 401 || response.status === 403
        ? 'DIDIT_API_KEY'
        : response.status === 400 && hasNoCredits(body)
          ? 'DIDIT_NO_CREDITS'
          : 'DIDIT_HTTP_ERROR'
    if (code === 'DIDIT_NO_CREDITS') observeCredits('insufficient')
    throw new DiditApiError({ code, status: response.status, body })
  }
  return response
}

export async function resolveDiditWorkflowId() {
  const configured = process.env.DIDIT_WORKFLOW_ID?.trim()
  if (configured) return configured
  if (workflowCache && workflowCache.expires > Date.now()) return workflowCache.id

  const response = await diditFetch('/workflows/')
  const payload = (await response.json()) as { results?: DiditWorkflow[] }
  const published = (payload.results ?? []).filter(
    (workflow) => workflow.workflow_type === 'kyc' && workflow.status === 'published',
  )
  const workflow = published.find((item) => item.is_default) ?? published[0]
  if (!workflow) throw new Error('No published Didit KYC workflow found')

  workflowCache = { id: workflow.workflow_id, expires: Date.now() + WORKFLOW_CACHE_MS }
  return workflow.workflow_id
}

export async function createDiditSession(input: {
  userId: string
  email: string
  appUrl?: string
}): Promise<DiditSession> {
  const workflowId = await resolveDiditWorkflowId()
  const appUrl = input.appUrl?.trim()
  const callback = appUrl && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(appUrl)
    ? `${appUrl.replace(/\/+$/, '')}/profile/settings?kyc=return`
    : undefined

  const response = await diditFetch('/session/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      workflow_id: workflowId,
      vendor_data: input.userId,
      language: 'uk',
      contact_details: {
        email: input.email,
        send_notification_emails: false,
      },
      metadata: { userId: input.userId, product: 'PFT.2' },
      ...(callback ? { callback, callback_method: 'both' } : {}),
    }),
  })

  const payload = (await response.json()) as Partial<DiditSession>
  if (!payload.session_id || !payload.url) throw new Error('Didit returned no session id or URL')
  observeCredits('ok')
  return { session_id: payload.session_id, url: payload.url, status: payload.status ?? 'Not Started' }
}

export type DiditDecision = { status: string | null; fullName: string | null }

function normalizeName(value: string): string {
  const collapsed = value.trim().replace(/\s+/g, ' ')
  return collapsed
    .split(' ')
    .map((word) => (/^[A-Za-z]/.test(word) ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word))
    .join(' ')
}

function findFullName(node: unknown, depth = 0): string | null {
  if (depth > 6 || node == null) return null
  if (Array.isArray(node)) {
    for (const entry of node) {
      const found = findFullName(entry, depth + 1)
      if (found) return found
    }
    return null
  }
  if (!isRecord(node)) return null
  if (typeof node.full_name === 'string' && node.full_name.trim()) return normalizeName(node.full_name)
  const first = node.first_name
  const last = node.last_name
  if (typeof first === 'string' && typeof last === 'string' && (first.trim() || last.trim())) {
    return normalizeName(`${first} ${last}`)
  }
  for (const value of Object.values(node)) {
    const found = findFullName(value, depth + 1)
    if (found) return found
  }
  return null
}

/** Reads the decision status plus the legal name from the document verification block. */
export async function getDiditDecision(sessionId: string): Promise<DiditDecision> {
  const response = await diditFetch(`/session/${encodeURIComponent(sessionId)}/decision/`)
  const payload: unknown = await response.json()
  const status = isRecord(payload) && typeof payload.status === 'string' ? payload.status : null
  return { status, fullName: findFullName(payload) }
}

export function mapDiditStatus(status: string | null | undefined) {
  switch (status) {
    case 'Approved':
      return 'APPROVED' as const
    case 'Declined':
      return 'REJECTED' as const
    case 'In Review':
    case 'In Progress':
    case 'Resubmitted':
    case 'Not Started':
    case 'Awaiting User':
      return 'PENDING' as const
    case 'Expired':
    case 'Abandoned':
    case 'Kyc Expired':
      return 'NOT_STARTED' as const
    default:
      return null
  }
}

function shortenFloats(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shortenFloats)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, shortenFloats(entry)]),
    )
  }
  if (typeof value === 'number' && !Number.isInteger(value) && value % 1 === 0) return Math.trunc(value)
  return value
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value !== null && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortKeys((value as Record<string, unknown>)[key])
        return acc
      }, {})
  }
  return value
}

function matches(secret: string, data: string, signature: string) {
  const expected = createHmac('sha256', secret).update(data, 'utf8').digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(signature, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

function headerCandidates(headers: Headers, name: string) {
  return [headers.get(name), headers.get(`${name}-previous`)].filter((value): value is string => Boolean(value))
}

/**
 * Verifies Didit's X-Signature-V2 (preferred), raw X-Signature, and the deprecated
 * envelope-only X-Signature-Simple. The timestamp window is five minutes.
 */
export type DiditWebhookVerification =
  | { ok: true }
  | { ok: false; reason: 'no_secret' | 'bad_timestamp' | 'bad_signature' }

export function verifyDiditWebhook(
  rawBody: string,
  payload: unknown,
  headers: Headers,
): DiditWebhookVerification {
  const secret = process.env.DIDIT_WEBHOOK_SECRET?.trim()
  const timestamp = Number(headers.get('x-timestamp'))
  if (!secret) return { ok: false, reason: 'no_secret' }
  if (!Number.isFinite(timestamp)) return { ok: false, reason: 'bad_timestamp' }
  if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) return { ok: false, reason: 'bad_timestamp' }

  const canonical = JSON.stringify(sortKeys(shortenFloats(payload)))
  const v2 = headerCandidates(headers, 'x-signature-v2')
  if (v2.some((signature) => matches(secret, canonical, signature))) return { ok: true }

  const raw = headerCandidates(headers, 'x-signature')
  if (raw.some((signature) => matches(secret, rawBody, signature))) return { ok: true }

  const record = payload as { session_id?: unknown; status?: unknown; webhook_type?: unknown }
  const simple = [
    String(timestamp),
    String(record.session_id ?? ''),
    String(record.status ?? ''),
    String(record.webhook_type ?? ''),
  ].join(':')
  const simpleSignatures = headerCandidates(headers, 'x-signature-simple')

  if (simpleSignatures.some((signature) => matches(secret, simple, signature))) return { ok: true }
  return { ok: false, reason: 'bad_signature' }
}
