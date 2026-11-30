import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import {
  DiditApiError,
  createDiditSession,
  describeDiditFailure,
  diditCreditsStatus,
  readDiditHealthConfig,
  verifyDiditWebhook,
} from '../lib/kyc/didit'
import { kycEligibilityFromAccounts } from '../lib/kyc/state'

/**
 * Offline KYC checks: no database, no live Didit request. A stubbed fetch feeds
 * the real Didit adapter the billing error seen in production, then the public
 * error mapping is asserted. No paid session is ever created.
 */

const UNAVAILABLE =
  'Identity verification is temporarily unavailable. Our team has been notified — please try again later.'
const GENERIC = 'Unable to start Didit verification right now.'

async function withEnv<T>(values: Record<string, string | undefined>, run: () => T | Promise<T>): Promise<T> {
  const names = [...new Set([...Object.keys(values), 'DIDIT_API_KEY', 'DIDIT_WORKFLOW_ID', 'DIDIT_WEBHOOK_SECRET'])]
  const previous: Record<string, string | undefined> = {}
  for (const name of names) previous[name] = process.env[name]
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  try {
    return await run()
  } finally {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name]
      else process.env[name] = previous[name]
    }
  }
}

function withFetch<T>(impl: typeof fetch, run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch
  globalThis.fetch = impl
  return run().finally(() => {
    globalThis.fetch = original
  })
}

function stubResponse(body: unknown, status: number) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function accounts(...items: Array<{ phase: string; status: string }>) {
  return items as never
}

test('missing credits from Didit are classified as DIDIT_NO_CREDITS with the raw body', async () => {
  const detail = "You don't have enough credits to perform this request. Please top up at https://business.didit.me"
  await withEnv(
    { DIDIT_API_KEY: 'pft-test-key-not-real', DIDIT_WORKFLOW_ID: '00000000-0000-0000-0000-000000000000' },
    async () => {
      await withFetch(async () => stubResponse({ detail }, 400), async () => {
        let caught: unknown
        try {
          await createDiditSession({ userId: 'user-1', email: 'trader@example.test' })
        } catch (error) {
          caught = error
        }
        assert.ok(caught instanceof DiditApiError)
        assert.equal(caught.code, 'DIDIT_NO_CREDITS')
        assert.equal(caught.status, 400)
        assert.deepEqual(caught.body, { detail })
      })
      assert.equal(diditCreditsStatus(), 'insufficient')
    },
  )
})

test('error mapping gives honest public messages and stable statuses', () => {
  const credits = new DiditApiError({
    code: 'DIDIT_NO_CREDITS',
    status: 400,
    body: { detail: "You don't have enough credits" },
  })
  assert.deepEqual(
    (({ httpStatus, userMessage, code }) => ({ httpStatus, userMessage, code }))(describeDiditFailure(credits)),
    { httpStatus: 503, userMessage: UNAVAILABLE, code: 'DIDIT_NO_CREDITS' },
  )

  for (const code of ['DIDIT_API_KEY'] as const) {
    const failure = describeDiditFailure(new DiditApiError({ code, status: null }))
    assert.equal(failure.httpStatus, 503)
    assert.equal(failure.userMessage, UNAVAILABLE)
  }
  for (const status of [401, 403]) {
    const failure = describeDiditFailure(
      new DiditApiError({ code: 'DIDIT_API_KEY', status, body: { detail: 'invalid key' } }),
    )
    assert.equal(failure.httpStatus, 503)
    assert.equal(failure.userMessage, UNAVAILABLE)
    assert.equal(failure.diditStatus, status)
  }

  const timeout = describeDiditFailure(new DiditApiError({ code: 'DIDIT_NETWORK', status: null }))
  assert.equal(timeout.httpStatus, 504)
  assert.equal(timeout.userMessage, 'Verification provider did not respond. Please try again in a minute.')

  const other = describeDiditFailure(new DiditApiError({ code: 'DIDIT_HTTP_ERROR', status: 500, body: 'boom' }))
  assert.equal(other.httpStatus, 502)
  assert.equal(other.userMessage, GENERIC)

  const unknown = describeDiditFailure(new Error('unexpected'))
  assert.equal(unknown.httpStatus, 502)
  assert.equal(unknown.userMessage, GENERIC)
})

test('webhook rejection reports a reason instead of a bare false', async () => {
  await withEnv({ DIDIT_WEBHOOK_SECRET: undefined }, () => {
    assert.deepEqual(verifyDiditWebhook('{}', {}, new Headers()), { ok: false, reason: 'no_secret' })
  })

  await withEnv({ DIDIT_WEBHOOK_SECRET: 'pft-test-webhook-secret' }, () => {
    const payload = { session_id: 'sess-1', status: 'Approved', webhook_type: 'status.updated' }
    const old = new Headers({ 'x-timestamp': String(Math.floor(Date.now() / 1000) - 600) })
    assert.deepEqual(verifyDiditWebhook(JSON.stringify(payload), payload, old), {
      ok: false,
      reason: 'bad_timestamp',
    })

    const fresh = new Headers({ 'x-timestamp': String(Math.floor(Date.now() / 1000)) })
    assert.deepEqual(verifyDiditWebhook(JSON.stringify(payload), payload, fresh), {
      ok: false,
      reason: 'bad_signature',
    })

    const canonical = JSON.stringify({
      session_id: 'sess-1',
      status: 'Approved',
      webhook_type: 'status.updated',
    })
    const signature = createHmac('sha256', 'pft-test-webhook-secret').update(canonical).digest('hex')
    fresh.set('x-signature-v2', signature)
    assert.deepEqual(verifyDiditWebhook(JSON.stringify(payload), payload, fresh), { ok: true })
  })
})

test('health check returns flags only', async () => {
  const report = await withEnv(
    { DIDIT_API_KEY: 'key', DIDIT_WORKFLOW_ID: 'workflow', DIDIT_WEBHOOK_SECRET: '' },
    () => readDiditHealthConfig(),
  )
  assert.equal(report.apiKey, 'configured')
  assert.equal(report.workflowId, 'configured')
  assert.equal(report.webhookSecret, 'missing')
  assert.ok(['ok', 'insufficient', 'unknown'].includes(report.credits))
  assert.ok(!JSON.stringify(report).includes('key'))

  const empty = readDiditHealthConfig({ DIDIT_API_KEY: '  ', DIDIT_WORKFLOW_ID: ' ', DIDIT_WEBHOOK_SECRET: undefined })
  assert.deepEqual(empty, {
    apiKey: 'missing',
    workflowId: 'missing',
    webhookSecret: 'missing',
    credits: diditCreditsStatus(),
  })
})

test('eligibility gates on phase, not on post-KYC status', () => {
  assert.deepEqual(kycEligibilityFromAccounts(accounts({ phase: 'PHASE_1', status: 'ACTIVE' })), {
    funded: false,
    challengePassed: false,
  })
  assert.deepEqual(kycEligibilityFromAccounts(accounts({ phase: 'PHASE_2', status: 'PASSED_PHASE_2' })), {
    funded: false,
    challengePassed: false,
  })
  assert.deepEqual(kycEligibilityFromAccounts(accounts({ phase: 'FUNDED', status: 'PASSED' })), {
    funded: true,
    challengePassed: true,
  })
  assert.deepEqual(kycEligibilityFromAccounts(accounts({ phase: 'FUNDED', status: 'FUNDED' })), {
    funded: true,
    challengePassed: true,
  })
})
