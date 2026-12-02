import { appUrl } from '@/lib/email/account-credentials'

/**
 * Single place that talks to NOWPayments invoice API.
 *
 * `orderId` is the provider-facing order reference. Reusing the same value when an
 * invoice is reissued keeps the IPN webhook pointed at the same Order row, so a
 * retry can never provision a second account.
 */
export const PAY_CURRENCY = 'usdttrc20'
const INVOICE_TIMEOUT_MS = 15_000
const CURRENCIES_TIMEOUT_MS = 8_000
const CURRENCIES_TTL_MS = 10 * 60_000

/** Currencies we are willing to offer at checkout. */
export const SUPPORTED_PAY_CURRENCIES = [
  'usdttrc20',
  'usdterc20',
  'usdtton',
  'btc',
  'eth',
  'ltc',
  'trx',
  'sol',
  'usdc',
] as const

export type SupportedPayCurrency = (typeof SUPPORTED_PAY_CURRENCIES)[number]

export function isSupportedPayCurrency(value: unknown): value is SupportedPayCurrency {
  return typeof value === 'string' && (SUPPORTED_PAY_CURRENCIES as readonly string[]).includes(value)
}

let currencyCache: { at: number; currencies: string[]; provider: string[] } | null = null

/**
 * Intersection of our whitelist with the merchant's enabled currencies.
 * Fail-closed: when the provider cannot be reached, only USDT TRC20 is offered,
 * so checkout keeps working without inventing a currency the merchant cannot receive.
 */
export async function getAvailablePayCurrencies(): Promise<string[]> {
  const now = Date.now()
  if (currencyCache && now - currencyCache.at < CURRENCIES_TTL_MS) return currencyCache.currencies

  const apiKey = process.env.NOWPAYMENTS_API_KEY
  if (!apiKey) return [PAY_CURRENCY]

  try {
    const response = await fetch('https://api.nowpayments.io/v1/currencies', {
      headers: { 'x-api-key': apiKey },
      signal: AbortSignal.timeout(CURRENCIES_TIMEOUT_MS),
    })
    if (!response.ok) return [PAY_CURRENCY]
    const data = (await response.json()) as { currencies?: unknown }
    if (!Array.isArray(data.currencies)) return [PAY_CURRENCY]
    const enabled = new Set(data.currencies.filter((item): item is string => typeof item === 'string'))
    const currencies = SUPPORTED_PAY_CURRENCIES.filter((item) => enabled.has(item))
    const result = currencies.length > 0 ? currencies : [PAY_CURRENCY]
    currencyCache = { at: now, currencies: result, provider: enabled ? [...enabled] : [] }
    return result
  } catch {
    return [PAY_CURRENCY]
  }
}

/**
 * Dynamic per-currency minimum enforced by NOWPayments. Returns the USD value
 * reported by the provider, or null when it cannot be read (checkout must not
 * break because of a diagnostic endpoint).
 */
export async function getMinPayAmount(currency: string): Promise<number | null> {
  const apiKey = process.env.NOWPAYMENTS_API_KEY
  if (!apiKey) return null
  try {
    const response = await fetch(
      `https://api.nowpayments.io/v1/min-amount?currency_from=${encodeURIComponent(currency)}&currency_to=usd`,
      { headers: { 'x-api-key': apiKey }, signal: AbortSignal.timeout(CURRENCIES_TIMEOUT_MS) },
    )
    if (!response.ok) return null
    const data = (await response.json()) as { min_amount?: unknown }
    const value = Number(data.min_amount)
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

/** Stablecoins whose provider minimum is reported in USD, comparable to our price. */
const USD_DENOMINATED_CURRENCIES = new Set(['usdttrc20', 'usdterc20', 'usdtton', 'usdc'])

/**
 * NOWPayments rejects an invoice whose net amount is below its dynamic minimum.
 * For USD-denominated stablecoins we top the invoice up to that minimum (plus a
 * small buffer for rate movement) and report the difference so checkout can
 * disclose it. Other coins report their minimum in coin units — leave them alone.
 */
export async function resolveInvoiceAmount(amountUsd: number, currency: string): Promise<{
  invoiceAmount: number
  networkTopUp: number
  minAmountUsd: number | null
}> {
  if (!USD_DENOMINATED_CURRENCIES.has(currency)) {
    return { invoiceAmount: amountUsd, networkTopUp: 0, minAmountUsd: null }
  }
  const min = await getMinPayAmount(currency)
  if (min == null || amountUsd >= min) {
    return { invoiceAmount: amountUsd, networkTopUp: 0, minAmountUsd: min }
  }
  const invoiceAmount = Math.ceil((min + 0.05) * 100) / 100
  return {
    invoiceAmount,
    networkTopUp: Math.round((invoiceAmount - amountUsd) * 100) / 100,
    minAmountUsd: min,
  }
}

/** Raw list reported by NOWPayments, for diagnostics of merchant coin settings. */
export async function getProviderCurrencies(): Promise<string[]> {
  await getAvailablePayCurrencies()
  return currencyCache?.provider ?? []
}

export type InvoiceRequest = {
  orderId: string
  amount: number
  description: string
  email: string
  /** Overrides the default USDT TRC20 settlement asset. */
  payCurrency?: string
}

export type InvoiceOutcome =
  | { ok: true; url: string; providerInvoiceId: string | null }
  | { ok: false; error: string }

type NowPaymentsInvoice = {
  id?: string | number
  invoice_url?: string
  message?: string
}

export async function createNowPaymentsInvoice(input: InvoiceRequest): Promise<InvoiceOutcome> {
  const apiKey = process.env.NOWPAYMENTS_API_KEY
  if (!apiKey) {
    console.error('Checkout misconfigured: NOWPAYMENTS_API_KEY is not set')
    return { ok: false, error: 'Crypto checkout is temporarily unavailable.' }
  }

  const baseUrl = appUrl()
  const payload: Record<string, unknown> = {
    price_amount: Number(input.amount.toFixed(2)),
    price_currency: 'usd',
    order_id: input.orderId,
    order_description: input.description,
    ipn_callback_url: `${baseUrl}/api/webhooks/payment-success`,
    success_url: `${baseUrl}/dashboard/terminal`,
    cancel_url: `${baseUrl}/dashboard/terminal`,
    customer_email: input.email,
    // Do NOT set is_fee_paid_by_user here. On the hosted invoice it makes the
    // payment form call /invoice-payment with "amountTo is too small" and the
    // widget renders blank. The dynamic minimum is handled by
    // resolveInvoiceAmount() instead, by topping the invoice up before creation.
  }
  // Lock the currency server-side. Leaving it out makes the hosted page pick the
  // first asset in its list (currently BTC), which may be unavailable even when
  // USDT TRC20 is fine — buyers saw "This currency is currently unavailable".
  payload.pay_currency = input.payCurrency ?? PAY_CURRENCY

  try {
    const response = await fetch('https://api.nowpayments.io/v1/invoice', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(INVOICE_TIMEOUT_MS),
    })
    const data = (await response.json().catch(() => null)) as NowPaymentsInvoice | null
    const invoiceUrl = data?.invoice_url
    if (!response.ok || typeof invoiceUrl !== 'string' || !invoiceUrl.startsWith('https://')) {
      console.error('NOWPayments invoice error:', response.status, data)
      return { ok: false, error: data?.message || 'Unable to generate a payment invoice.' }
    }
    return {
      ok: true,
      url: invoiceUrl,
      providerInvoiceId: data?.id != null ? String(data.id) : null,
    }
  } catch (error) {
    console.error('NOWPayments invoice request failed', error)
    return { ok: false, error: 'Unable to generate a payment invoice.' }
  }
}
