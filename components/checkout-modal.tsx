'use client'

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Info,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Tag,
  UserRound,
  Wallet,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  CHALLENGES,
  FROZEN_BACKUP_RATE,
  formatCurrency,
  formatPrice,
  getCheckoutTotal,
  getFrozenBackupPrice,
  type AccountSize,
  type ChallengeType,
  type DrawdownMode,
} from '@/lib/challenges'
import { trackEvent } from '@/lib/analytics/track'
import { RESIDENCE_COUNTRY_OPTIONS, countryByValue } from '@/lib/countries'
import { promoAppliedNote, promoRejectionMessage } from '@/lib/promo/messages'
import { cn } from '@/lib/utils'

const PAY_CURRENCY_LABELS: Record<string, string> = {
  usdttrc20: 'USDT TRC20',
  usdterc20: 'USDT ERC20',
  usdtton: 'USDT TON',
  usdc: 'USDC',
}

/** Only USD-denominated coins can be safely topped up to the provider minimum. */
const SELECTABLE_PAY_CURRENCIES = ['usdttrc20', 'usdterc20', 'usdtton', 'usdc'] as const

const CHECKOUT_STATUS_ATTEMPTS = 10
const CHECKOUT_STATUS_INTERVAL_MS = 1500

/**
 * Polls the safe checkout-status endpoint for the same identity+product. It never
 * creates a second invoice; it only returns the first request's result or a clear
 * "still processing" outcome.
 */
async function waitForCheckoutResult(payload: Record<string, unknown>): Promise<{ url?: string; error?: string }> {
  for (let attempt = 0; attempt < CHECKOUT_STATUS_ATTEMPTS; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, CHECKOUT_STATUS_INTERVAL_MS))
    const response = await fetch('/api/checkout/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await response.json().catch(() => ({}))) as {
      status?: string
      url?: string
      error?: string
    }
    if (response.ok && data.status === 'READY' && data.url) return { url: data.url }
    if (data.status === 'FAILED') {
      return { error: 'The previous checkout attempt failed. You can try again.' }
    }
    if (data.status === 'EXPIRED' || data.status === 'NONE') {
      return { error: 'The previous checkout expired. Please start a new purchase.' }
    }
    if (!response.ok) return { error: data.error ?? 'Could not verify the checkout status.' }
  }
  return {
    error:
      'Your purchase is still being prepared. Please check your email shortly — no second invoice was created.',
  }
}

// Country / region is the ISO residence list minus the jurisdictions PFT cannot
// serve (`lib/legal/restricted-jurisdictions.ts`). It used to be a hardcoded
// shortlist that included the United States and an "Other" escape hatch, so a
// restricted resident could buy by picking a value that was never checked.

type PaymentMethod = 'crypto' | 'card'

export type CheckoutModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  accountSize: AccountSize
  evaluationType: ChallengeType
  calculatedPrice: number
  drawdownMode?: DrawdownMode
  dailyLossType?: 3 | 5
  customer?: { email: string; name?: string }
  presentation?: 'dialog' | 'inline'
}

function evaluationPayload(type: ChallengeType) {
  return type === 'one-step' ? '1-Step' : '2-Step'
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

const fieldClass =
  'h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-3 focus:ring-primary/20'

export function CheckoutModal({
  open,
  onOpenChange,
  accountSize,
  evaluationType,
  calculatedPrice,
  drawdownMode = 'trailing',
  dailyLossType = 3,
  customer,
  presentation = 'dialog',
}: CheckoutModalProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [country, setCountry] = useState('')
  type PromoState =
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'applied'; code: string; amountOff: number; totalAfter: number; appliesToBackup: boolean }
    | { status: 'rejected'; reason?: string; message: string; scope?: { accountSizes: number[]; challengeTypes: string[]; dailyLossTypes: number[] }; endsAt?: string | null; redeemedCount?: number; maxRedemptions?: number | null }
  const [promoCode, setPromoCode] = useState('')
  const [promoState, setPromoState] = useState<PromoState>({ status: 'idle' })
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('crypto')
  const [agreed, setAgreed] = useState(false)
  const [hasFrozenBackup, setHasFrozenBackup] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Set when the email already belongs to an account: the only way forward is
  // to sign in and buy from the dashboard, so the error needs a link, not text.
  const [accountExists, setAccountExists] = useState(false)
  // Hidden honeypot. The server refuses any request where this is filled.
  const [company, setCompany] = useState('')
  const [networkMinUsd, setNetworkMinUsd] = useState<number | null>(null)
  const [preferredBackup, setPreferredBackup] = useState(false)
  const [payCurrency, setPayCurrency] = useState<string>('usdttrc20')
  const [availableCurrencies, setAvailableCurrencies] = useState<string[]>(['usdttrc20'])

  useEffect(() => {
    if (open) trackEvent('checkout_step_view', { step: 'details' })
  }, [open])

  // Account-level checkout defaults: country, the Frozen Backup add-on and the
  // accepted terms are remembered on the trader profile for the next purchase.
  useEffect(() => {
    if (!open || !customer) return
    let active = true
    fetch('/api/checkout/preferences', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { preferences?: { country?: string; hasFrozenBackup?: boolean; termsAccepted?: boolean; payCurrency?: string } } | null) => {
        if (!active) return
        const prefs = data?.preferences
        if (!prefs) return
        const residence = countryByValue(prefs.country)
        if (residence) setCountry(residence.code)
        setPreferredBackup(prefs.hasFrozenBackup === true)
        setHasFrozenBackup(prefs.hasFrozenBackup === true)
        if (prefs.termsAccepted === true) setAgreed(true)
        if (prefs.payCurrency && PAY_CURRENCY_LABELS[prefs.payCurrency]) setPayCurrency(prefs.payCurrency)
      })
      .catch(() => null)
    return () => { active = false }
  }, [open, customer])

  // Currencies the merchant can actually receive, from the provider itself.
  useEffect(() => {
    if (!open) return
    let active = true
    fetch('/api/payments/currencies', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { currencies?: unknown } | null) => {
        if (!active || !Array.isArray(data?.currencies)) return
        const enabled = SELECTABLE_PAY_CURRENCIES.filter((code) =>
          (data.currencies as unknown[]).includes(code),
        )
        if (enabled.length) setAvailableCurrencies([...enabled])
      })
      .catch(() => null)
    return () => { active = false }
  }, [open])

  // NOWPayments enforces a dynamic per-currency minimum. Read it server-side so
  // the buyer sees the real total before paying, not a broken hosted page.
  useEffect(() => {
    if (!open) return
    let active = true
    fetch(`/api/payments/min-amount?currency=${encodeURIComponent(payCurrency)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { minAmountUsd?: unknown } | null) => {
        if (!active) return
        const value = Number(data?.minAmountUsd)
        setNetworkMinUsd(Number.isFinite(value) && value > 0 ? value : null)
      })
      .catch(() => setNetworkMinUsd(null))
    return () => { active = false }
  }, [open, payCurrency])

  const applyPromo = async (overrideCode?: string) => {
    const code = (overrideCode ?? promoCode).trim()
    if (!code) return
    setPromoState({ status: 'checking' })
    try {
      const res = await fetch('/api/promo/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          accountSize,
          challengeType: evaluationType === 'one-step' ? '1-STEP' : '2-STEP',
          dailyLossType: evaluationType === 'two-step' ? dailyLossType : 4,
          drawdownMode,
          hasFrozenBackup,
        }),
      })
      const data = (await res.json().catch(() => null)) as {
        amountOff?: number
        totalAfter?: number
        appliesToBackup?: boolean
        reason?: string
        error?: string
        scope?: { accountSizes: number[]; challengeTypes: string[]; dailyLossTypes: number[] }
        endsAt?: string | null
        redeemedCount?: number
        maxRedemptions?: number | null
      } | null
      if (!res.ok) {
        setPromoState({
          status: 'rejected',
          reason: data?.reason,
          message: data?.error ?? 'This code is not valid.',
          scope: data?.scope,
          endsAt: data?.endsAt,
          redeemedCount: data?.redeemedCount,
          maxRedemptions: data?.maxRedemptions,
        })
        return
      }
      setPromoState({
        status: 'applied',
        code,
        amountOff: data?.amountOff ?? 0,
        totalAfter: data?.totalAfter ?? totalAmount,
        appliesToBackup: data?.appliesToBackup ?? true,
      })
    } catch {
      setPromoState({ status: 'rejected', message: 'Unable to check this code.' })
    }
  }

  const persistPreferences = () => {
    setPreferredBackup(hasFrozenBackup)
    if (!customer) return
    void fetch('/api/checkout/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ country, hasFrozenBackup, termsAccepted: agreed, payCurrency }),
      keepalive: true,
    }).catch(() => null)
  }

  // Reapply automatically when the plan changes after a code was accepted.
  const lastConfig = useRef('')
  useEffect(() => {
    if (promoState.status !== 'applied' || !promoState.code) return
    const key = `${accountSize}:${evaluationType}:${dailyLossType}:${drawdownMode}:${hasFrozenBackup}`
    if (key === lastConfig.current) return
    lastConfig.current = key
    void applyPromo(promoState.code)
  }, [accountSize, evaluationType, dailyLossType, drawdownMode, hasFrozenBackup])



  // Synchronize derived form state during render instead of in an effect. This keeps
  // prefill/reset behaviour identical without cascading effect renders.
  const resetKey = `${open}:${accountSize}:${calculatedPrice}`
  const [lastResetKey, setLastResetKey] = useState(resetKey)
  if (open && lastResetKey !== resetKey) {
    setLastResetKey(resetKey)
    setHasFrozenBackup(preferredBackup)
  }

  const customerKey = open && customer ? `${customer.email}|${customer.name ?? ''}` : null
  const [lastCustomerKey, setLastCustomerKey] = useState<string | null>(null)
  if (customer && customerKey && customerKey !== lastCustomerKey) {
    setLastCustomerKey(customerKey)
    setEmail(customer.email)
    if (customer.name) setFullName(customer.name)
  }

  const rules = CHALLENGES[evaluationType]
  const basePrice = calculatedPrice
  const frozenBackupPrice = getFrozenBackupPrice(basePrice)
  const totalAmount = getCheckoutTotal(basePrice, hasFrozenBackup)
  const chargedTotal = promoState.status === 'applied' ? promoState.totalAfter : totalAmount
  const effectiveTotal =
    networkMinUsd != null && chargedTotal < networkMinUsd
      ? Math.ceil((networkMinUsd + 0.05) * 100) / 100
      : chargedTotal
  const networkTopUp = Math.round((effectiveTotal - chargedTotal) * 100) / 100
  const tierBadge = useMemo(
    () => `${formatCurrency(accountSize)} · ${rules.label}`,
    [accountSize, rules.label],
  )

  function resetTransient() {
    setError(null)
    setAccountExists(false)
    setSubmitting(false)
    setHasFrozenBackup(false)
  }



  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setAccountExists(false)

    if (!fullName.trim()) {
      setError('Enter your full name as it should appear on your trader profile.')
      return
    }
    if (!isValidEmail(email.trim())) {
      setError('Enter a valid email address so we can deliver your PFT terminal credentials.')
      return
    }
    if (!country) {
      setError('Select your country or region.')
      return
    }
    if (!agreed) {
      setError('Please agree to the Terms of Service and evaluation rules to continue.')
      return
    }

    trackEvent('checkout_step_view', { step: 'submitting' })
    setSubmitting(true)
    try {
      const payload = {
        planSize: accountSize,
        evaluationType: evaluationPayload(evaluationType),
        email: email.trim(),
        fullName: fullName.trim(),
        paymentMethod: 'crypto',
        payCurrency,
        country,
        promoCode: promoCode.trim() || undefined,
        drawdownMode,
        dailyLossType: evaluationType === 'two-step' ? dailyLossType : undefined,
        hasFrozenBackup,
        totalAmount,
        company,
      }
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = (await response.json()) as {
        url?: string
        error?: string
        code?: string
        status?: string
        message?: string
      }

      if (response.status === 202 || data.status === 'PROCESSING') {
        // The first request is still preparing the invoice. Poll its safe status
        // instead of starting a second purchase.
        const status = await waitForCheckoutResult(payload)
        if (status.url) {
          persistPreferences()
          window.location.assign(status.url)
          return
        }
        setError(
          status.error ??
            'Your purchase is still being prepared. Please check your email shortly or try again in a minute.',
        )
        trackEvent('checkout_submit_failed', { status: 202, reason: 'pending' })
        setSubmitting(false)
        return
      }

      if (!response.ok || !data.url) {
        trackEvent('checkout_submit_failed', {
          status: response.status,
          reason: response.status === 403 ? 'residence' : response.status === 400 ? 'validation' : 'provider',
        })
        setAccountExists(data.code === 'ACCOUNT_EXISTS')
        setError(data.error || 'Unable to create your invoice. Please try again.')
        setSubmitting(false)
        return
      }

      persistPreferences()
      window.location.assign(data.url)
    } catch {
      trackEvent('checkout_submit_failed', { status: 0, reason: 'network' })
      setError('Network error while starting checkout. Check your connection and try again.')
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={presentation === 'dialog' && open}
      onOpenChange={(next) => {
        if (!next) resetTransient()
        onOpenChange(next)
      }}
    >
      <DialogContent
        inline={presentation === 'inline'}
        overlayClassName="z-[80] bg-background/70 backdrop-blur-md supports-backdrop-filter:backdrop-blur-md duration-200"
        className={presentation === 'inline'
          ? 'overflow-hidden rounded-2xl border border-border bg-card text-foreground'
          : 'z-[80] max-h-[min(92vh,880px)] w-full gap-0 overflow-hidden border-border bg-background p-0 text-foreground shadow-[0_24px_80px_-24px_rgba(16,185,129,0.25)] duration-200 sm:max-w-lg'}
      >
        <form onSubmit={handleSubmit} className={presentation === 'inline' ? 'flex flex-col' : 'flex max-h-[min(92vh,880px)] flex-col'}>
          <DialogHeader className="border-b border-border px-5 pt-5 pb-4 sm:px-6">
            <div className="flex items-start justify-between gap-3 pr-8">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Checkout</p>
                <DialogTitle className="mt-1 text-lg font-semibold tracking-tight">Complete your evaluation</DialogTitle>
                <DialogDescription className="mt-1 text-sm text-muted-foreground">
                  Credentials are emailed the moment payment confirms.
                </DialogDescription>
                {presentation === 'inline' && (
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-primary/80"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    Back to challenge options
                  </button>
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {tierBadge}
              </span>
              <p className="text-right">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Total due</span>
                {chargedTotal !== totalAmount ? (
                  <span className="block font-mono text-sm tabular-nums text-muted-foreground line-through">
                    {formatPrice(totalAmount)} USD
                  </span>
                ) : null}
                <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {formatPrice(effectiveTotal)}
                  <span className="ml-1 text-sm font-medium text-muted-foreground">USD</span>
                </span>
                {promoState.status === 'applied' ? (
                  <span className="block text-[11px] text-emerald-400">−{formatPrice(promoState.amountOff)} with {promoState.code}</span>
                ) : null}
                {networkTopUp > 0 ? (
                  <span className="block text-[11px] text-highlight">
                    Includes {formatPrice(networkTopUp)} network minimum · provider requires ≥{formatPrice(networkMinUsd ?? 0)}
                  </span>
                ) : null}
              </p>
            </div>
          </DialogHeader>

          <div className={presentation === 'inline'
            ? 'grid gap-5 px-5 py-5 sm:px-6 lg:grid-cols-2'
            : 'flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6'}>
            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  {error}
                  {accountExists ? (
                    <>
                      {' '}
                      <a href="/auth/login?next=%2Fdashboard" className="font-semibold underline underline-offset-2">
                        Sign in
                      </a>
                    </>
                  ) : null}
                </span>
              </p>
            )}

            {/* Honeypot: visually and tab-order hidden, but present for bots. */}
            <div aria-hidden="true" className="absolute left-[-9999px] top-0 h-0 w-0 overflow-hidden">
              <label>
                Company
                <input tabIndex={-1} autoComplete="off" value={company} onChange={(event) => setCompany(event.target.value)} />
              </label>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Customer information
              </legend>

              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-sm text-foreground">
                  <UserRound className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  Full name
                </span>
                <input
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Alex Rivera"
                  className={fieldClass}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-sm text-foreground">
                  <Mail className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  Email address
                </span>
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  readOnly={Boolean(customer)}
                  placeholder="trader@example.com"
                  className={cn(fieldClass, customer && 'cursor-not-allowed opacity-70')}
                />
                <span className="mt-1.5 block text-xs text-muted-foreground">
                  {customer ? 'This challenge will be added to your signed-in account.' : 'Used to deliver your PFT terminal login credentials.'}
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-sm text-foreground">
                  <MapPin className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  Country / region
                </span>
                <select
                  required
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                  className={cn(fieldClass, !country && 'text-muted-foreground/70')}
                >
                  <option value="" disabled>
                    Select country
                  </option>
                  {RESIDENCE_COUNTRY_OPTIONS.map((item) => (
                    <option key={item.code} value={item.code} className="bg-background text-foreground">
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <span className="mb-1.5 flex items-center gap-1.5 text-sm text-foreground">
                  <Tag className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  Promo code
                  <span className="text-xs text-muted-foreground">(optional)</span>
                </span>
                <div className="flex gap-2">
                  <input
                    value={promoCode}
                    onChange={(event) => {
                      setPromoCode(event.target.value)
                      setPromoState({ status: 'idle' })
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        void applyPromo()
                      }
                    }}
                    placeholder="PFT-LAUNCH"
                    className={cn(fieldClass, 'flex-1')}
                  />
                  <button
                    type="button"
                    disabled={!promoCode.trim() || promoState.status === 'checking'}
                    onClick={() => void applyPromo()}
                    className="inline-flex h-11 shrink-0 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium text-muted-foreground transition-colors hover:border-highlight/40 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {promoState.status === 'checking' ? 'Checking…' : 'Add code'}
                  </button>
                </div>
                {promoState.status === 'applied' ? (
                  <>
                  <div className="mt-1.5 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                    <span>Code applied · −{formatPrice(promoState.amountOff)} with {promoState.code}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPromoState({ status: 'idle' })
                        setPromoCode('')
                      }}
                      aria-label="Remove promo code"
                      className="text-emerald-300/80 transition hover:text-emerald-200"
                    >
                      ×
                    </button>
                  </div>
                  {promoAppliedNote(promoState.appliesToBackup, hasFrozenBackup) ? (
                    <p className="mt-1.5 text-xs text-highlight">
                      {promoAppliedNote(promoState.appliesToBackup, hasFrozenBackup)}
                    </p>
                  ) : null}
                  </>
                ) : null}
                {promoState.status === 'rejected' ? (
                  <p className="mt-1.5 text-xs text-destructive">
                    {promoRejectionMessage(promoState, {
                      accountSize,
                      challengeType: evaluationType === 'one-step' ? '1-STEP' : '2-STEP',
                      dailyLossType,
                    })}
                  </p>
                ) : null}
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Codes are applied on the invoice if active — the exact total is confirmed by the payment provider
                  before you pay.
                </p>
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Payment method
              </legend>
              <div className="grid gap-2.5">
                <label
                  className={cn(
                    'cursor-pointer rounded-xl border p-3.5 transition-colors',
                    paymentMethod === 'crypto'
                      ? 'border-primary/50 bg-primary/5 shadow-[0_0_24px_-16px] shadow-primary'
                      : 'border-border bg-card/60 hover:border-muted-foreground/30',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="payment-method"
                      value="crypto"
                      checked={paymentMethod === 'crypto'}
                      onChange={() => setPaymentMethod('crypto')}
                      className="mt-1 accent-[var(--primary)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Wallet className="size-4 text-primary" aria-hidden="true" />
                        <span className="text-sm font-semibold text-foreground">Crypto (NOWPayments)</span>
                        <span className="rounded-full border border-highlight/30 bg-highlight/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-highlight">
                          Recommended · Instant activation · 0% fee
                        </span>
                      </div>
                      <div role="radiogroup" aria-label="Payment currency" className="mt-3 flex flex-wrap gap-1.5">
                        {availableCurrencies.map((code) => (
                          <button
                            key={code}
                            type="button"
                            role="radio"
                            aria-checked={payCurrency === code}
                            onClick={() => setPayCurrency(code)}
                            className={cn(
                              'rounded-md border px-2 py-1 font-mono text-[11px] transition-colors',
                              payCurrency === code
                                ? 'border-primary/50 bg-primary/10 text-primary'
                                : 'border-border bg-background text-foreground hover:border-primary/40',
                            )}
                          >
                            {PAY_CURRENCY_LABELS[code] ?? code.toUpperCase()}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        The invoice locks the selected currency — the payment page will not switch to another coin.
                      </p>
                    </div>
                  </div>
                </label>

              </div>
            </fieldset>

            <div
              className={cn(
                'relative overflow-hidden rounded-xl border bg-[linear-gradient(135deg,rgba(85,214,232,.10),rgba(59,130,246,.06))] p-4 transition-colors',
                "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-highlight before:content-['']",
                hasFrozenBackup
                  ? 'border-highlight shadow-[0_0_24px_-16px] shadow-highlight'
                  : 'border-highlight/40 hover:border-highlight/70',
              )}
            >
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <span className="rounded bg-highlight/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-highlight">
                  Best value
                </span>
                <Tooltip>
                  <TooltipTrigger
                    type="button"
                    aria-label="Frozen Backup Rules"
                    className="rounded-md p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Info className="size-4" />
                  </TooltipTrigger>
                  <TooltipContent
                    side="left"
                    align="start"
                    className="flex max-w-[280px] flex-col items-start gap-2 border border-border bg-card px-3 py-2.5 text-left text-xs text-muted-foreground shadow-[0_12px_40px_-16px_rgba(0,0,0,0.8)]"
                  >
                    <p className="font-semibold text-white">Frozen Backup Rules</p>
                    <ul className="space-y-1.5 leading-relaxed">
                      <li>• Standby mode: Sits dormant while you trade your main account.</li>
                      <li>• Auto-activation: Automatically unlocks only if your main account breaches drawdown rules.</li>
                      <li>• Success policy: If you pass your evaluation, this backup permanently expires.</li>
                    </ul>
                  </TooltipContent>
                </Tooltip>
              </div>

              <label className="flex cursor-pointer items-start gap-3 pr-32">
                <input
                  type="checkbox"
                  checked={hasFrozenBackup}
                  onChange={(event) => setHasFrozenBackup(event.target.checked)}
                  className="peer sr-only"
                />
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border-2 border-highlight/60 bg-background text-transparent transition-colors peer-checked:border-highlight peer-checked:bg-highlight peer-checked:text-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    Add a Frozen Backup Account
                    <span className="rounded bg-highlight/15 px-1.5 py-0.5 font-mono text-[10px] text-highlight">−50%</span>
                  </span>
                  <span className="mt-2 flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-lg font-semibold tabular-nums text-highlight">
                      +{formatPrice(frozenBackupPrice)}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground line-through">
                      {formatPrice(basePrice * FROZEN_BACKUP_RATE * 2)}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">50% off a second account</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    A dormant backup that unfreezes if your main account breaches and expires when you pass.
                  </span>
                  {hasFrozenBackup && (
                    <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-muted-foreground">
                      <span>Base {formatPrice(basePrice)}</span>
                      <span>+ Backup {formatPrice(frozenBackupPrice)}</span>
                      <span className="text-primary">Total {formatPrice(effectiveTotal)}</span>
                    </span>
                  )}
                </span>
              </label>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card/50 px-3 py-3">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(event) => setAgreed(event.target.checked)}
                className="mt-0.5 size-4 accent-[var(--primary)]"
                required
              />
              <span className="text-xs leading-relaxed text-muted-foreground">
                I agree to the{' '}
                <a
                  href="/legal/terms"
                  target="_blank"
                  rel="noreferrer"
                  className="text-highlight underline-offset-2 hover:underline"
                >
                  Terms of Service
                </a>
                ,{' '}
                <a
                  href="/legal/refund-policy"
                  target="_blank"
                  rel="noreferrer"
                  className="text-highlight underline-offset-2 hover:underline"
                >
                  Refund Policy
                </a>
                , and confirm that I have read the{' '}
                <a href="#rules" className="text-highlight underline-offset-2 hover:underline">
                  risk evaluation rules
                </a>
                .
              </span>
            </label>

            <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
              {rules.label} · {drawdownMode === 'static' ? 'Static' : 'Trailing'} drawdown · encrypted checkout
            </p>
          </div>

          <div className="border-t border-border bg-card/80 px-5 py-4 sm:px-6">
            <button
              type="submit"
              disabled={submitting}
              className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-linear-to-r from-primary to-highlight px-6 text-sm font-semibold text-primary-foreground shadow-[0_0_40px_-12px] shadow-primary transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Creating invoice…
                </>
              ) : (
                <>
                  <Lock className="size-4" aria-hidden="true" />
                  Proceed to Payment — {formatPrice(effectiveTotal)}
                </>
              )}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
