import { ArrowRight, KeyRound, SlidersHorizontal, Wallet } from 'lucide-react'
import { ViewTracker } from '@/components/analytics/view-tracker'
import { SectionHeading } from '@/components/section-heading'
import { entryPriceLabel } from '@/lib/pricing/price-list'

// Steps describe the purchase-to-funding path; every figure comes from
// lib/challenges.ts ($1,000–$25,000, 80% split) and lib/pricing/price-list.ts.
const STEPS = [
  {
    number: '01',
    icon: SlidersHorizontal,
    title: 'Pick your account',
    text: '$1,000 to $25,000. One-time fee, no subscription.',
    meta: entryPriceLabel(),
  },
  {
    number: '02',
    icon: KeyRound,
    title: 'Get credentials',
    text: 'Terminal access lands in your inbox the moment payment clears.',
    meta: 'instant',
  },
  {
    number: '03',
    icon: Wallet,
    title: 'Trade, then get paid',
    text: 'No deadlines. Request your share every 7 days.',
    meta: '80% split',
  },
] as const

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      data-home-reveal
      className="relative overflow-hidden border-b border-white/5 pt-20 pb-14 sm:pt-24 sm:pb-16"
    >
      <ViewTracker id="how-it-works" event="how_it_works_view" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(37,99,235,0.16),transparent_52%)]" />
      <div className="pointer-events-none absolute -right-40 top-10 size-[28rem] rounded-full bg-highlight/10 blur-[120px]" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-50" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <SectionHeading
          id="how-it-works-heading"
          eyebrow="How it works"
          title="From checkout to your first reward."
          description="Three steps, every rule visible before you pay."
        />

        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ number, icon: Icon, title, text, meta }) => (
            <li
              key={number}
              className="home-card cosmic-card flex flex-col gap-5 rounded-[1.75rem] p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="flex size-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-[inset_0_0_20px_rgba(59,130,246,0.12)]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-2xl font-semibold text-white/15">{number}</span>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white sm:text-xl">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
              </div>
              <p className="mt-auto font-mono text-xs uppercase tracking-[0.16em] text-primary">{meta}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Open-ended trading windows · Uncapped trading days · USDT, USDC, bank wire
          </p>
          <a
            href="#challenges"
            className="home-button group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground transition hover:brightness-110"
          >
            See account sizes
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  )
}
