'use client'

import { useEffect, useState, type CSSProperties, type FocusEvent } from 'react'
import { ArrowRight, Check, Gem, Info, Layers, ShieldCheck, Star, RotateCcw, Zap } from 'lucide-react'
import { CheckoutModal } from '@/components/checkout-modal'
import { SegmentedControl } from '@/components/segmented-control'
import { SectionHeading } from '@/components/section-heading'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  ACCOUNT_TIERS,
  CHALLENGES,
  LEVERAGE,
  UNAVAILABLE_TIER_MESSAGE,
  formatCompact,
  formatCurrency,
  formatPrice,
  STATIC_DRAWDOWN_PREMIUM,
  type AccountSize,
  type ChallengeType,
  type DrawdownMode,
} from '@/lib/challenges'
import { trackEvent } from '@/lib/analytics/track'
import { cn } from '@/lib/utils'
import { ChallengePlanet, type PlanetKind } from '@/components/challenge-planet'

const PLANET_BY_SIZE: Record<number, PlanetKind> = {
  1000: 'mercury',
  3000: 'mars',
  5000: 'jupiter',
  10000: 'earth',
  25000: 'saturn',
}

const TYPE_OPTIONS = [
  { value: 'one-step', label: '1-Step Challenge' },
  { value: 'two-step', label: '2-Step Evaluation' },
] as const satisfies readonly { value: ChallengeType; label: string }[]

const DRAWDOWN_OPTIONS = [
  { value: 'trailing', label: 'Trailing' },
  { value: 'static', label: 'Static' },
] as const satisfies readonly { value: DrawdownMode; label: string }[]

interface MetricRowProps {
  label: string
  hint: string
  value: string
  subValue?: string
  muted?: boolean
}

function MetricRow({ label, hint, value, subValue, muted }: MetricRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <dt className="flex items-center gap-1.5 text-sm text-slate-400">
        <span>{label}</span>
        <Tooltip>
          <TooltipTrigger
            className="rounded text-slate-600 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={`About ${label}`}
          >
            <Info className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      </dt>
      <dd className="text-right">
        <span className={muted ? 'font-mono text-sm text-slate-500' : 'font-mono text-base font-semibold tabular-nums text-white'}>
          {value}
        </span>
        {subValue && <span className="block font-mono text-xs tabular-nums text-slate-500">{subValue}</span>}
      </dd>
    </div>
  )
}

export function ChallengeCalculator({
  presentation = 'page',
  customer,
}: {
  presentation?: 'page' | 'embedded'
  customer?: { email: string; name?: string }
}) {
  const [size, setSize] = useState<AccountSize>(10_000)
  const [type, setType] = useState<ChallengeType>('two-step')
  const [drawdownMode, setDrawdownMode] = useState<DrawdownMode>('trailing')
  const [dailyLossType, setDailyLossType] = useState<3 | 5>(3)
  const [pricing, setPricing] = useState<Record<string, number> | null>(null)
  const [pricingError, setPricingError] = useState<string | null>(null)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [hoverTier, setHoverTier] = useState<AccountSize | null>(null)

  useEffect(() => {
    let active = true
    fetch('/api/pricing', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to load challenge prices.')
        const current: Record<string, number> = {}
        for (const row of data.prices as Array<{
          accountSize: number
          challengeType: '1-STEP' | '2-STEP'
          dailyLossType: number
          price: number
        }>) {
          if (Number.isInteger(row.price)) {
            current[`${row.challengeType}-${row.accountSize}-${row.dailyLossType}`] = row.price
          }
        }
        if (active) setPricing(current)
      })
      .catch((error: unknown) => {
        if (active) setPricingError(error instanceof Error ? error.message : 'Unable to load challenge prices.')
      })
    return () => {
      active = false
    }
  }, [])

  const rules = CHALLENGES[type]
  // One price calculation for the card, chip, sidebar and CTA — each tier can
  // show either evaluation type, not just the currently selected one.
  const priceFor = (tier: AccountSize, kind: ChallengeType) => {
    const challengeType = kind === 'one-step' ? '1-STEP' : '2-STEP'
    const loss = kind === 'two-step' ? dailyLossType : 4
    const base = pricing?.[`${challengeType}-${tier}-${loss}`]
    return base == null
      ? null
      : Math.round(base * (drawdownMode === 'static' ? 1 + STATIC_DRAWDOWN_PREMIUM : 1))
  }
  const fee = priceFor(size, type)
  const openTier = hoverTier ?? size
  const tiers = ACCOUNT_TIERS.filter((tier) => tier.isAvailable)
  const phase1Amount = (size * rules.phase1Target) / 100
  const phase2Amount = rules.phase2Target ? (size * rules.phase2Target) / 100 : null
  const activeDailyLoss = type === 'two-step' ? dailyLossType : rules.dailyDrawdown
  const dailyAmount = (size * activeDailyLoss) / 100
  const overallAmount = (size * rules.overallDrawdown) / 100
  // 80% of the Phase 1 target is a reward on a funded account, not a payout at Phase 1.
  const phase1Reward = phase1Amount * 0.8

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  function selectType(nextSize: AccountSize, nextType: ChallengeType) {
    if (nextSize !== size) {
      setSize(nextSize)
      trackEvent('account_tier_select', { tier: nextSize, fee: priceFor(nextSize, nextType) ?? 0 })
    }
    if (nextType !== type) {
      setType(nextType)
      trackEvent('evaluation_type_select', { type: nextType })
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHoverTier(null)
  }

  function openCheckout() {
    const selected = ACCOUNT_TIERS.find((tier) => tier.size === size)
    if (!selected?.isAvailable) {
      setToast(UNAVAILABLE_TIER_MESSAGE)
      return
    }
    if (fee == null) {
      setToast(pricingError || 'Challenge prices are still loading. Please try again.')
      return
    }
    trackEvent('calculator_checkout_open', { tier: size, type, fee })
    setCheckoutOpen(true)
  }

  if (presentation === 'embedded' && checkoutOpen && fee != null) {
    return (
      <section className="animate-step-in mx-auto w-full max-w-5xl py-4">
        <CheckoutModal
          open={checkoutOpen}
          onOpenChange={setCheckoutOpen}
          accountSize={size}
          evaluationType={type}
          calculatedPrice={fee}
          drawdownMode={drawdownMode}
          dailyLossType={dailyLossType}
          customer={customer}
          presentation="inline"
        />
      </section>
    )
  }

  return (
    <section
      id={presentation === 'page' ? 'challenges' : undefined}
      aria-labelledby={presentation === 'page' ? 'challenges-heading' : undefined}
      data-home-reveal={presentation === 'page' ? true : undefined}
      className={presentation === 'page' ? 'relative overflow-hidden border-b border-white/5 pt-12 pb-20 sm:pt-16 sm:pb-24' : 'w-full py-3'}
    >
      {presentation === 'page' && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(37,99,235,0.16),transparent_52%)]" />
          <div className="pointer-events-none absolute top-20 -right-52 size-[34rem] rounded-full border border-primary/10" />
          <div className="pointer-events-none absolute -top-36 right-[6%] size-[26rem] rounded-full border border-highlight/10" />
          <div className="pointer-events-none absolute -left-40 bottom-10 size-96 rounded-full bg-primary/10 blur-[120px]" />
          <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-50" />
        </>
      )}
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        {presentation === 'page' && (
          <SectionHeading
            id="challenges-heading"
            eyebrow="Challenge matrix"
            title="Pick your capital. Pick your path."
            description="Configure your evaluation and see every rule before you pay. One-time fee, no subscription."
          />
        )}

        <div
          className={cn(
            'home-card relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#060d19]/80 shadow-[0_40px_120px_-60px_rgba(59,130,246,0.65)] backdrop-blur-2xl',
            presentation === 'page' && 'mt-14',
          )}
        >
          <span className="pointer-events-none absolute inset-x-12 top-0 h-px bg-linear-to-r from-transparent via-primary/70 to-transparent" />
          <div className="border-b border-white/10 p-5 sm:p-7">
            {/* Both grids share the hover owner: moving from a card to its chips keeps the panel open. */}
            <div onPointerLeave={() => setHoverTier(null)} onBlurCapture={handleBlur}>
              <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.2em] text-primary">
                <Gem className="size-3" aria-hidden="true" />
                Account size
              </p>
              <div
                role="radiogroup"
                aria-label="Account size"
                className="grid-cols-2 gap-2.5 grid sm:grid-cols-3 lg:grid-cols-5 last:col-span-2 last:sm:col-span-1"
              >
                {tiers.map((tier) => {
                  const selected = size === tier.size
                  const tierFee = priceFor(tier.size, type)
                  return (
                    <button
                      key={tier.size}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-selected={selected}
                      onPointerEnter={() => setHoverTier(tier.size)}
                      onFocus={() => setHoverTier(tier.size)}
                      onClick={() => selectType(tier.size, type)}
                      className={cn(
                        'home-price-card group relative min-h-[112px] overflow-hidden rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow] duration-300 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-[124px]',
                        selected
                          ? 'border-[#f5c76a]/70 bg-[#f5c76a]/[0.06] shadow-[0_0_42px_-18px_rgba(245,199,106,0.8)]'
                          : 'border-white/10 bg-white/[0.025] hover:border-white/25 hover:bg-white/[0.05]',
                      )}
                    >
                      {selected ? <Star className="absolute right-3 top-3 size-4 fill-[#f5c76a] text-[#f5c76a]" aria-hidden="true" /> : null}
                      <span className="relative z-10 flex h-full max-w-[62%] flex-col">
                        <span className="font-mono text-[22px] font-semibold leading-none tracking-tight text-white">
                          {formatCompact(tier.size).replace('K', 'k')}
                        </span>
                        <span className="mt-1.5 font-mono text-sm tabular-nums text-slate-400">
                          {tierFee == null ? 'Loading…' : formatPrice(tierFee)}
                        </span>
                        <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                          <Layers className="size-3" aria-hidden="true" />
                          {type === 'one-step' ? '1-Step' : '2-Step'}
                        </span>
                      </span>
                      <ChallengePlanet
                        kind={PLANET_BY_SIZE[tier.size]}
                        id={`challenge-planet-${tier.size}`}
                        className="pointer-events-none absolute -right-4 top-1/2 size-20 -translate-y-1/2 opacity-90 transition-transform duration-500 group-hover:scale-105 lg:-right-5 lg:size-24"
                      />
                      <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_88%_50%,rgba(56,189,248,0.10),transparent_55%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                    </button>
                  )
                })}
              </div>

              <SegmentedControl
                label="Evaluation type"
                options={TYPE_OPTIONS}
                value={type}
                onChange={(next) => selectType(size, next)}
                className="mt-3 w-full max-w-sm lg:hidden"
              />

              {/* Same five columns, reserved height: no layout shift and no JS measuring. */}
              <div className="relative hidden h-[104px] lg:grid lg:grid-cols-5 lg:gap-2">
                {tiers.map((tier) => {
                  const open = openTier === tier.size
                  return (
                    <div key={tier.size} className="relative" onPointerEnter={() => setHoverTier(tier.size)}>
                      <div
                        role="group"
                        aria-label={`Evaluation type for ${formatCurrency(tier.size)}`}
                        aria-hidden={!open}
                        inert={!open}
                        className="relative h-full"
                      >
                        {TYPE_OPTIONS.map((option, index) => {
                          const selected = type === option.value
                          const chipFee = priceFor(tier.size, option.value)
                          return (
                            <button
                              key={option.value}
                              type="button"
                              aria-pressed={selected}
                              tabIndex={open ? 0 : -1}
                              onClick={() => selectType(tier.size, option.value)}
                              data-open={open}
                              style={{ '--tilt': index === 0 ? '-6deg' : '5deg' } as CSSProperties}
                              className={cn(
                                'step-chip rounded-[10px] border px-2.5 py-1.5 text-left shadow-[0_12px_30px_-14px_rgba(85,214,232,0.65)] focus-visible:ring-2 focus-visible:ring-highlight/70 focus-visible:outline-none',
                                index === 0 ? 'top-2' : 'top-[55px]',
                                selected
                                  ? 'border-highlight/70 bg-highlight/15 text-white shadow-[0_12px_34px_-12px_rgba(85,214,232,0.85)]'
                                  : 'border-highlight/30 bg-[#08111f]/95 text-highlight/90 hover:border-highlight/60 hover:bg-highlight/10',
                              )}
                            >
                              <span className="flex items-center gap-1 text-[11px] leading-tight">
                                {selected ? <Check className="size-3" aria-hidden="true" /> : null}
                                {option.value === 'one-step' ? '1-Step' : '2-Step'}
                              </span>
                              <span className="block font-mono text-[11px] tabular-nums leading-tight opacity-80">
                                {chipFee == null ? '—' : formatPrice(chipFee)}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Larger accounts ($50k–$200k) are paused while we scale liquidity.{' '}
              <a
                href="mailto:support@professionalfundedtrader.com?subject=Waitlist%20—%20larger%20accounts"
                className="text-primary underline-offset-4 transition hover:underline"
              >
                Join the waitlist →
              </a>
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Choosing between the two models?{' '}
              <a href="/compare" className="text-primary underline-offset-4 transition hover:underline">
                Compare every limit side by side →
              </a>
            </p>
          </div>

          <div className="grid lg:grid-cols-[1fr_400px]">
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-white sm:text-xl">
                  {formatCurrency(size)} · {rules.label}
                </h3>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                  <span className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_1px_rgba(59,130,246,0.6)]" />
                  Instant credentials
                </span>
              </div>

              <dl className="mt-5 divide-y divide-white/[0.07]">
                <MetricRow
                  label="Phase 1 profit target"
                  hint="Reach this closed profit on your account balance to pass Phase 1."
                  value={`${rules.phase1Target}%`}
                  subValue={formatCurrency(phase1Amount)}
                />
                {rules.phase2Target != null && (
                  <MetricRow
                    label="Phase 2 profit target"
                    hint="The verification phase."
                    value={`${rules.phase2Target}%`}
                    subValue={phase2Amount ? formatCurrency(phase2Amount) : undefined}
                  />
                )}
                <MetricRow
                  label="Max daily drawdown"
                  hint="Measured from the higher of balance or equity at 00:00 CET/CEST. Same limit in both phases."
                  value={`${activeDailyLoss}%`}
                  subValue={formatCurrency(dailyAmount)}
                />
                {type === 'two-step' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <dt className="text-sm text-slate-400">
                      Daily loss limit
                      <span className="block text-[11px] text-slate-500">applies to Phase 1 and Phase 2</span>
                    </dt>
                    <dd>
                      <div className="flex gap-2" role="group" aria-label="Daily loss limit">
                      {([3, 5] as const).map((limit) => (
                        <button
                          key={limit}
                          type="button"
                          aria-pressed={dailyLossType === limit}
                          onClick={() => setDailyLossType(limit)}
                          className={cn(
                            'rounded-full border px-3 py-1.5 text-sm transition-colors',
                            dailyLossType === limit
                              ? 'border-primary/50 bg-primary/10 text-primary'
                              : 'border-white/10 bg-white/[0.025] text-slate-500 hover:bg-white/[0.05] hover:text-white',
                          )}
                        >
                          {limit}% ·                           {pricing?.[`2-STEP-${size}-${limit}`] == null
                            ? '…'
                            : formatPrice(pricing[`2-STEP-${size}-${limit}`])}
                        </button>
                      ))}
                      </div>
                    </dd>
                  </div>
                )}
                <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <dt className="flex items-center gap-1.5 text-sm text-slate-400">
                    <span>Max overall drawdown</span>
                    <Tooltip>
                      <TooltipTrigger
                        className="rounded text-slate-600 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        aria-label="About max overall drawdown"
                      >
                        <Info className="size-3.5" />
                      </TooltipTrigger>
                      <TooltipContent>
                        Trailing keeps a fixed 6% / 10% buffer below your equity high-water mark; the floor only moves
                        up. Static stays fixed below your initial balance.
                      </TooltipContent>
                    </Tooltip>
                  </dt>
                  <dd className="flex items-center justify-between gap-4 sm:justify-end">
                    <SegmentedControl
                      label="Drawdown type"
                      options={DRAWDOWN_OPTIONS}
                      value={drawdownMode}
                      onChange={setDrawdownMode}
                      size="sm"
                      className="w-40"
                    />
                    <span className="text-right">
                      <span className="font-mono text-base font-semibold tabular-nums text-white">
                        {rules.overallDrawdown}%
                      </span>
                      <span className="block font-mono text-xs tabular-nums text-slate-500">
                        {formatCurrency(overallAmount)}
                      </span>
                    </span>
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm text-slate-400">Leverage</dt>
                  <dd className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {LEVERAGE.map((item) => (
                      <div key={item.market} className="rounded-xl border border-white/10 bg-white/[0.025] px-3 py-2.5">
                        <p className="text-[10px] uppercase tracking-[0.12em] text-slate-500">{item.market}</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-white">{item.value}</p>
                      </div>
                    ))}
                  </dd>
                </div>
              </dl>
            </div>

            <aside
              aria-label="Checkout summary"
              className="relative flex flex-col overflow-hidden border-t border-white/10 bg-[radial-gradient(ellipse_at_50%_0%,rgba(59,130,246,0.16),transparent_62%)] p-5 sm:p-7 lg:border-t-0 lg:border-l"
            >
              <div className="pointer-events-none absolute -top-16 left-1/2 size-48 -translate-x-1/2 rounded-full bg-primary/15 blur-[70px]" />
              <div className="relative">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">One-time evaluation fee</p>
                <p className="mt-2 flex items-baseline gap-2" aria-live="polite">
                  <span className="font-mono text-[clamp(2.8rem,4vw,3.6rem)] font-semibold leading-none tracking-tight tabular-nums text-white drop-shadow-[0_0_28px_rgba(59,130,246,0.35)]">
                    {fee == null ? '—' : formatPrice(fee)}
                  </span>
                  <span className="text-sm text-slate-500">USD</span>
                </p>
                {pricingError && (
                  <p role="alert" className="mt-2 text-sm text-destructive">{pricingError}</p>
                )}
                <p className="mt-2 text-sm text-slate-400">
                  {drawdownMode === 'static' ? 'Includes static drawdown upgrade.' : 'Trailing drawdown — best value.'}
                </p>

                <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/[0.07] p-4">
                  <p className="text-xs text-slate-400">Potential reward on a funded account</p>
                  <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-highlight sm:text-xl">
                    {formatCurrency(phase1Amount)} profit → your 80% = {formatCurrency(phase1Reward)}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    Paid on a funded account, 7 days after your first trade
                  </p>
                </div>

                <ul className="mt-6 flex flex-col gap-3 text-sm">
                  <li className="flex items-center gap-2.5 text-slate-300">
                    <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                    80% profit split
                  </li>
                  <li className="flex items-center gap-2.5 text-slate-300">
                    <RotateCcw className="size-4 text-primary" aria-hidden="true" />
                    One-time fee — no subscription
                  </li>
                  <li className="flex items-center gap-2.5 text-slate-300">
                    <Zap className="size-4 text-primary" aria-hidden="true" />
                    Min. {rules.minTradingDays} trading days
                    {type === 'two-step' ? ' per phase (8 total)' : ''} · unlimited overall
                  </li>
                </ul>

                <button
                  type="button"
                  onClick={openCheckout}
                  disabled={fee == null}
                  className="home-button group mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-primary to-highlight px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground shadow-[0_0_45px_-12px_rgba(59,130,246,0.9)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 lg:mt-8"
                >
                  Start {formatCompact(size).replace('K', 'k')} — {fee == null ? 'Loading price…' : formatPrice(fee)}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </button>
                <p className="mt-3 text-center text-xs text-slate-500">Instant activation · pay in USDT (TRC-20 / ERC-20 / TON)</p>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-[90] max-w-sm rounded-2xl border border-white/10 bg-[#07101c]/95 px-4 py-3 text-sm text-white shadow-[0_16px_48px_-20px_rgba(59,130,246,0.55)] backdrop-blur-xl"
        >
          {toast}
        </div>
      )}

      {presentation === 'page' && (
        <CheckoutModal
          open={checkoutOpen}
          onOpenChange={setCheckoutOpen}
          accountSize={size}
          evaluationType={type}
          calculatedPrice={fee ?? 0}
          drawdownMode={drawdownMode}
          dailyLossType={dailyLossType}
          customer={customer}
        />
      )}
    </section>
  )
}
