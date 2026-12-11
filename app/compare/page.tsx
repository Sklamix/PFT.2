import type { Metadata } from 'next'
import Link from 'next/link'
import { Fragment } from 'react'
import { ArrowRight, Check, Minus } from 'lucide-react'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { CHALLENGES, isAccountAvailable, type AccountSize } from '@/lib/challenges'
import { PRICE_LIST } from '@/lib/pricing/price-list'
import { loadSupportPricing, type PricingRow } from '@/lib/ai/support-pricing'

export const metadata: Metadata = {
  title: 'Compare evaluations — Professional Funded Trader',
  description:
    '1-Step versus 2-Step side by side: profit target, daily loss, max drawdown, minimum trading days, payout conditions and price for every account size.',
  alternates: { canonical: '/compare' },
  openGraph: {
    title: 'Compare the two PFT evaluations',
    description: 'Every limit as a row, every price as a column. No summary of a summary.',
    type: 'website',
  },
}

// Prices live in the database and change without a deploy; the page must never cache them.
export const dynamic = 'force-dynamic'

const SIZES: AccountSize[] = [1_000, 3_000, 5_000, 10_000, 25_000]

const oneStep = CHALLENGES['one-step']
const twoStep = CHALLENGES['two-step']

type Cell = string | boolean

const ROWS: { group: string; rows: { label: string; one: Cell; two: Cell; note?: string }[] }[] = [
  {
    group: 'Target and limits',
    rows: [
      { label: 'Profit target', one: `${oneStep.phase1Target}%`, two: `${twoStep.phase1Target}% then ${twoStep.phase2Target}%` },
      {
        label: 'Max daily loss',
        one: `${oneStep.dailyDrawdown}%`,
        two: '3% or 5%, chosen at purchase',
        note: 'Measured from the higher of balance or equity at 00:00 CET/CEST. A touch is a breach.',
      },
      {
        label: 'Max overall drawdown',
        one: `${oneStep.overallDrawdown}%`,
        two: `${twoStep.overallDrawdown}%`,
        note: 'Trailing by default — a fixed dollar floor that follows your high-water mark up. Static is a paid add-on.',
      },
      {
        label: 'Minimum trading days',
        one: `${oneStep.minTradingDays}`,
        two: `${twoStep.minTradingDays} per phase (${twoStep.minTradingDays * 2} total)`,
      },
      { label: 'Time limit', one: 'None', two: 'None', note: 'Inactivity only: a warning at 60 days without a closed trade, closure at 90.' },
      { label: 'Phases to funded', one: '1', two: '2' },
    ],
  },
  {
    group: 'Rules that end an account',
    rows: [
      { label: 'Daily loss breach', one: 'Account closed, fee not refunded', two: 'Account closed, fee not refunded' },
      { label: 'Max drawdown breach', one: 'Account closed, fee not refunded', two: 'Account closed, fee not refunded' },
      {
        label: 'News windows (funded)',
        one: 'No new positions ±5 min around high-impact news',
        two: 'No new positions ±5 min around high-impact news',
        note: 'A position opened at least 60 minutes before the event may stay open — that is an email warning, not a breach.',
      },
      {
        label: 'Overnight and weekend',
        one: 'Allowed during the week; weekend auto-close',
        two: 'Allowed during the week; weekend auto-close',
        note: 'The Friday close is operational: no warning, no profit annulment, no breach.',
      },
    ],
  },
  {
    group: 'Payouts',
    rows: [
      { label: 'Profit split', one: '80%', two: '80%' },
      { label: 'First payout', one: '7 days after the first funded trade', two: '7 days after the first funded trade' },
      { label: 'Cadence', one: 'Every 7 days, no on-demand', two: 'Every 7 days, no on-demand' },
      {
        label: 'Minimum payout',
        one: 'The greater of $25 or 1% of balance',
        two: 'The greater of $25 or 1% of balance',
      },
      {
        label: 'Conditions',
        one: '3 profitable days, consistency ≤50%, KYC approved, no open positions',
        two: '3 profitable days, consistency ≤50%, KYC approved, no open positions',
      },
    ],
  },
  {
    group: 'Add-ons',
    rows: [
      { label: 'Static drawdown', one: '+15% of the fee', two: '+15% of the fee' },
      { label: 'Frozen backup account', one: '+50% of the fee', two: '+50% of the fee' },
      { label: 'Reset after a breach', one: '20% off within 2 days, one per 30 days', two: '20% off within 2 days, one per 30 days' },
      { label: 'Evaluation fee refundable', one: false, two: false, note: 'The only exception is a refund required by law or by the payment system.' },
    ],
  },
]

function priceMap(rows: PricingRow[]) {
  const map = new Map<string, number>()
  for (const row of rows) {
    map.set(`${row.challengeType}:${row.accountSize}:${row.dailyLossType}`, row.price)
  }
  return map
}

function fallbackMap() {
  const map = new Map<string, number>()
  for (const row of PRICE_LIST) map.set(`${row.challengeType}:${row.accountSize}:${row.dailyLossType}`, row.price)
  return map
}

async function loadPrices(): Promise<Map<string, number>> {
  try {
    const rows = await loadSupportPricing()
    if (rows.length === 0) return fallbackMap()
    return priceMap(rows)
  } catch {
    // A pricing outage must not take the comparison page down with it.
    return fallbackMap()
  }
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function CellValue({ value }: { value: Cell }) {
  if (value === true) return <Check className="size-4 text-primary" aria-label="Yes" />
  if (value === false) return <Minus className="size-4 text-slate-600" aria-label="No" />
  return <span>{value}</span>
}

export default async function ComparePage() {
  const prices = await loadPrices()
  const sizes = SIZES.filter((size) => isAccountAvailable(size))

  return (
    <>
      <SiteHeader />

      <main className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-[radial-gradient(ellipse_at_50%_-30%,rgba(37,99,235,0.16),transparent_60%)]" />

        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <header className="max-w-3xl">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">Compare</p>
            <h1 className="mt-4 text-balance text-[clamp(2rem,3.4vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-white">
              Two ways in. The same rules underneath.
            </h1>
            <p className="mt-5 text-pretty text-[15px] leading-relaxed text-slate-400">
              The difference between the models is not difficulty — it is how much room you get and how many phases
              you have to hold it. Every row below is the rule the platform enforces, not a summary of it.
            </p>
          </header>

          <nav aria-label="Product pages" className="mt-8 flex flex-wrap gap-2">
            {[
              { href: '/challenges/one-step', label: '1-Step page' },
              { href: '/challenges/two-step', label: '2-Step page' },
              { href: '/challenges/frozen-backup', label: 'Frozen Backup' },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-primary/50 hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Price first: it is the question that decides the rest. */}
          <section className="mt-12" aria-labelledby="prices">
            <h2 id="prices" className="text-lg font-semibold text-white">
              Price by account size
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">One-time fee. No subscription, no deposit.</p>

            <div className="mt-5 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-white/[0.04]">
                    <th scope="col" className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      Account
                    </th>
                    <th scope="col" className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      1-Step · 4% daily
                    </th>
                    <th scope="col" className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      2-Step · 3% daily
                    </th>
                    <th scope="col" className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      2-Step · 5% daily
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((size) => {
                    const one = prices.get(`1-STEP:${size}:4`)
                    const two3 = prices.get(`2-STEP:${size}:3`)
                    const two5 = prices.get(`2-STEP:${size}:5`)
                    return (
                      <tr key={size} className="border-t border-white/5">
                        <td className="px-4 py-3 font-mono text-slate-300">{usd.format(size).replace('.00', '')}</td>
                        {[one, two3, two5].map((price, index) => (
                          <td key={index} className="px-4 py-3 font-mono tabular-nums text-white">
                            {price == null ? '—' : usd.format(price)}
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Accounts above $25,000 are paused while we scale liquidity. The price is fixed to the order at the moment
              you buy — a later change does not affect an evaluation you already own.
            </p>
          </section>

          {/* The full rule comparison. */}
          <section className="mt-14" aria-labelledby="rules">
            <h2 id="rules" className="text-lg font-semibold text-white">
              Every difference that matters
            </h2>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-white/[0.04]">
                    <th scope="col" className="w-[38%] px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      Rule
                    </th>
                    <th scope="col" className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      1-Step Challenge
                    </th>
                    <th scope="col" className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                      2-Step Evaluation
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((group) => (
                    <Fragment key={group.group}>
                      <tr className="border-t border-white/10 bg-white/[0.02]">
                        <th
                          colSpan={3}
                          scope="colgroup"
                          className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary"
                        >
                          {group.group}
                        </th>
                      </tr>
                      {group.rows.map((row) => (
                        <tr key={row.label} className="border-t border-white/5 align-top">
                          <th scope="row" className="px-4 py-3 text-left font-normal text-slate-400">
                            {row.label}
                            {row.note ? (
                              <span className="mt-1 block text-[11px] leading-relaxed text-slate-600">{row.note}</span>
                            ) : null}
                          </th>
                          <td className="px-4 py-3 text-slate-200">
                            <CellValue value={row.one} />
                          </td>
                          <td className="px-4 py-3 text-slate-200">
                            <CellValue value={row.two} />
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Decision aid: the thing a comparison table alone cannot do. */}
          <section className="mt-14" aria-labelledby="which">
            <h2 id="which" className="text-lg font-semibold text-white">
              Which one fits
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {[
                {
                  title: 'Take the 1-Step if…',
                  body: 'You want a single phase and you trade small, deliberate size. The target is 10% and the drawdown is 6% — the fastest route, with the least room for a bad day.',
                },
                {
                  title: 'Take the 2-Step if…',
                  body: 'You would rather have 10% of room and two phases to use it. Most traders do, because a single bad session is less likely to end the evaluation.',
                },
                {
                  title: 'Take the 5% daily limit if…',
                  body: 'You hold through intraday noise and size up early in the session. It costs more than the 3% option and buys you a wider daily floor — nothing else changes.',
                },
              ].map((card) => (
                <article key={card.title} className="cosmic-card rounded-2xl p-5">
                  <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{card.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-14 rounded-2xl border border-white/10 bg-white/[0.02] p-5" aria-labelledby="switching">
            <h2 id="switching" className="text-lg font-semibold text-white">
              Coming from another firm
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
              Nothing transfers: an evaluation bought elsewhere is not credited here, and there is no account transfer
              between firms. What does help is translating the numbers before you buy, because the same word means
              different things across the category.
            </p>
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {[
                'Check whether the drawdown is trailing or static. A 10% trailing floor is not the same as 10% below your starting balance.',
                'Check whether the daily loss is measured from balance, equity, or the higher of the two — and at what time it resets.',
                'Check the minimum trading days per phase, not in total. “4 days” often means 4 in each phase.',
                'Check what a breach costs. Here the account closes and the fee is not returned.',
              ].map((line) => (
                <li key={line} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
                  <span aria-hidden="true" className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-primary/70" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="mt-12 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/#challenges"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-linear-to-r from-primary to-highlight px-7 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground shadow-[0_0_45px_-12px_rgba(59,130,246,0.9)] transition hover:opacity-90"
            >
              Start a challenge
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/rules"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 px-7 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-primary/60 hover:text-white"
            >
              Read the full rulebook
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  )
}
