import assert from 'node:assert/strict'
import test from 'node:test'
import { createNowPaymentsInvoice, getMinPayAmount, resolveInvoiceAmount } from '@/lib/payments/nowpayments-invoice'

type Captured = { url: string; body: Record<string, unknown>; headers: Record<string, string> }

function withFetch<T>(
  impl: (url: string, init: RequestInit) => Promise<Response>,
  fn: (captured: Captured[]) => Promise<T>,
): Promise<T> {
  const originalFetch = globalThis.fetch
  const captured: Captured[] = []
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) as Record<string, unknown> : {}
    captured.push({
      url: String(url),
      body,
      headers: (init?.headers ?? {}) as Record<string, string>,
    })
    return impl(String(url), init ?? {})
  }) as typeof fetch
  return fn(captured).finally(() => {
    globalThis.fetch = originalFetch
  })
}

const envBackup = { key: process.env.NOWPAYMENTS_API_KEY, appUrl: process.env.NEXT_PUBLIC_APP_URL }

function setUp() {
  process.env.NOWPAYMENTS_API_KEY = 'test-key'
  process.env.NEXT_PUBLIC_APP_URL = 'https://pft.test'
}

function tearDown() {
  if (envBackup.key === undefined) delete process.env.NOWPAYMENTS_API_KEY
  else process.env.NOWPAYMENTS_API_KEY = envBackup.key
  if (envBackup.appUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = envBackup.appUrl
}

test('invoice payload stays minimal: no fee-shift flag, locked USDT currency', async () => {
  setUp()
  try {
    const result = await withFetch(
      async () => new Response(JSON.stringify({ id: 42, invoice_url: 'https://nowpayments.io/payment/?iid=42' }), { status: 200 }),
      async (calls) => {
        const outcome = await createNowPaymentsInvoice({
          orderId: 'PFT-1',
          amount: 9,
          description: 'PFT Challenge 1k',
          email: 'trader@example.com',
        })
        assert.deepEqual(outcome, { ok: true, url: 'https://nowpayments.io/payment/?iid=42', providerInvoiceId: '42' })
        return calls
      },
    )
    assert.equal(result.length, 1)
    assert.equal(result[0].url, 'https://api.nowpayments.io/v1/invoice')
    assert.equal(result[0].body.price_amount, 9)
    assert.equal(result[0].body.price_currency, 'usd')
    assert.equal(result[0].body.is_fee_paid_by_user, undefined)
    assert.equal(result[0].body.pay_currency, 'usdttrc20')
    assert.equal(
      result[0].body.ipn_callback_url,
      'https://pft.test/api/webhooks/payment-success',
    )
    assert.equal(result[0].headers['x-api-key'], 'test-key')
  } finally {
    tearDown()
  }
})

test('an explicitly selected currency overrides the default', async () => {
  setUp()
  try {
    const calls = await withFetch(
      async () => new Response(JSON.stringify({ id: 1, invoice_url: 'https://nowpayments.io/payment/?iid=1' }), { status: 200 }),
      async (captured) => {
        await createNowPaymentsInvoice({
          orderId: 'PFT-2', amount: 43, description: 'x', email: 't@example.com', payCurrency: 'usdttrc20',
        })
        return captured
      },
    )
    assert.equal(calls[0].body.pay_currency, 'usdttrc20')
    assert.equal(calls[0].body.is_fee_paid_by_user, undefined)
  } finally {
    tearDown()
  }
})

test('a provider error is reported without leaking the response body', async () => {
  setUp()
  try {
    const outcome = await withFetch(
      async () => new Response(JSON.stringify({ message: 'invalid key' }), { status: 403 }),
      () => createNowPaymentsInvoice({ orderId: 'PFT-3', amount: 9, description: 'x', email: 't@example.com' }),
    )
    assert.equal(outcome.ok, false)
    if (!outcome.ok) assert.equal(outcome.error, 'invalid key')
  } finally {
    tearDown()
  }
})

test('the provider minimum is read from min-amount and fails soft', async () => {
  setUp()
  try {
    const min = await withFetch(
      async () => new Response(JSON.stringify({ min_amount: '9.42' }), { status: 200 }),
      () => getMinPayAmount('usdttrc20'),
    )
    assert.equal(min, 9.42)
    const failed = await withFetch(
      async () => new Response(JSON.stringify({ message: 'bad key' }), { status: 403 }),
      () => getMinPayAmount('usdttrc20'),
    )
    assert.equal(failed, null)
  } finally {
    tearDown()
  }
})


test('a small stablecoin invoice is topped up to the provider minimum', async () => {
  setUp()
  try {
    const resolved = await withFetch(
      async () => new Response(JSON.stringify({ min_amount: '9.872554' }), { status: 200 }),
      () => resolveInvoiceAmount(9, 'usdttrc20'),
    )
    assert.equal(resolved.minAmountUsd, 9.872554)
    assert.equal(resolved.invoiceAmount, 9.93)
    assert.equal(resolved.networkTopUp, 0.93)
  } finally {
    tearDown()
  }
})

test('no top-up when the price already clears the minimum or the coin is not USD-denominated', async () => {
  setUp()
  try {
    const above = await withFetch(
      async () => new Response(JSON.stringify({ min_amount: '9.872554' }), { status: 200 }),
      () => resolveInvoiceAmount(19, 'usdttrc20'),
    )
    assert.equal(above.invoiceAmount, 19)
    assert.equal(above.networkTopUp, 0)
    let fetches = 0
    const btc = await withFetch(
      async () => { fetches += 1; return new Response('{}', { status: 200 }) },
      () => resolveInvoiceAmount(9, 'btc'),
    )
    assert.equal(btc.invoiceAmount, 9)
    assert.equal(fetches, 0)
  } finally {
    tearDown()
  }
})
