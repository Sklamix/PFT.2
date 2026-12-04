import { ArrowRight, ShieldCheck } from 'lucide-react'
import { TrackedLink } from '@/components/analytics/tracked-link'
import { entryPriceLabel } from '@/lib/pricing/price-list'

// Price anchor is the minimum of ChallengePricing via lib/pricing/price-list.ts.
export function FinalCta() {
  return (
    <section
      id="final-cta"
      aria-labelledby="final-cta-heading"
      data-home-reveal
      className="relative overflow-hidden border-t border-white/5 py-20 sm:py-24"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(37,99,235,0.2),transparent_55%)]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/2 size-[32rem] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-50" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <div className="home-card cosmic-card flex flex-col items-center gap-6 rounded-[2rem] px-6 py-12 text-center sm:px-12">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Ready when you are
          </p>
          <h2 id="final-cta-heading" className="text-balance text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
            Ready to start?
          </h2>
          <p className="font-mono text-sm text-muted-foreground sm:text-base">
            $1,000–$25,000 · 80% split · paid every 7 days
          </p>
          <div className="mt-2 flex flex-col items-center gap-3 sm:flex-row">
            <TrackedLink
              href="#challenges"
              event="final_cta_click"
              className="home-button group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-linear-to-r from-primary to-highlight px-7 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground shadow-[0_0_45px_-12px_rgba(59,130,246,0.9)] transition hover:brightness-110"
            >
              Start challenge — {entryPriceLabel()}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </TrackedLink>
            <a
              href="#rules"
              className="home-button inline-flex h-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.035] px-7 text-[11px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-md transition-colors hover:border-primary/50 hover:bg-primary/10"
            >
              See the rules
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
