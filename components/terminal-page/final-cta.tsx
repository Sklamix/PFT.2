import { ArrowRight } from 'lucide-react'
import { TrackedLink } from '@/components/analytics/tracked-link'

export function TerminalFinalCta() {
  return (
    <section aria-labelledby="terminal-final-heading" className="relative overflow-hidden py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(67,136,255,0.2),transparent_60%)]" />
      <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <p className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">
          Ready when you are
        </p>
        <h2 id="terminal-final-heading" className="mt-6 text-balance text-[clamp(2rem,3.4vw,3.5rem)] font-semibold leading-tight tracking-[-0.04em] text-white">
          Your desk is already built.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-sm leading-relaxed text-slate-400 sm:text-base">
          Start a challenge and the terminal is yours. Already have an account? Log in and pick up where you left off.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <TrackedLink
            href="/#challenges"
            event="final_cta_click"
            className="home-button inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
          >
            Start a challenge <ArrowRight className="size-4" aria-hidden="true" />
          </TrackedLink>
          <TrackedLink
            href="/auth/login"
            event="final_cta_click"
            className="home-button inline-flex h-12 items-center rounded-full border border-white/15 px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-white/30 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
          >
            Log in
          </TrackedLink>
        </div>
      </div>
    </section>
  )
}
