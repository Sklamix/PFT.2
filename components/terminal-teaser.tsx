import { ArrowRight } from 'lucide-react'
import { TrackedLink } from '@/components/analytics/tracked-link'
import { TerminalChart } from '@/components/terminal-page/chart'
import { DEMO, money, signedMoney } from '@/components/terminal-page/demo-data'

const METRICS = [
  ['Bid', DEMO.bid],
  ['Ask', DEMO.ask],
  ['Equity', money(DEMO.equity)],
  ['Open P&L', signedMoney(DEMO.openPnl)],
] as const

/** Compact teaser that replaces the old invented dashboard mockup on the home page. */
export function TerminalTeaser() {
  return (
    <section
      id="terminal"
      aria-labelledby="terminal-teaser-heading"
      data-home-reveal
      className="relative overflow-hidden border-b border-white/5 py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_40%,rgba(67,136,255,0.14),transparent_55%)]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 2xl:max-w-[1600px]">
        <div>
          <p className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">
            The terminal
          </p>
          <h2 id="terminal-teaser-heading" className="mt-5 text-balance text-[clamp(2rem,3vw,3.25rem)] font-semibold leading-tight tracking-[-0.04em] text-white">
            The desk you actually trade on.
          </h2>
          <p className="mt-4 max-w-lg text-pretty text-sm leading-relaxed text-slate-400 sm:text-base">
            Chart, ticket, live risk buffer and payout clock in one window — built in-house, with no white label.
          </p>
          <TrackedLink
            href="/terminal"
            event="terminal_teaser_click"
            className="home-button mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground shadow-[0_0_32px_-12px_rgba(59,130,246,0.9)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
          >
            Open the terminal <ArrowRight className="size-4" aria-hidden="true" />
          </TrackedLink>
          <p className="mt-3 text-xs text-muted-foreground">See what you trade on before you buy.</p>
        </div>

        <div className="home-card rounded-[1.5rem] border border-white/[0.08] p-4 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {DEMO.accountId} · Funded
            </p>
            <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-slate-300">
              Preview
            </span>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {METRICS.map(([label, value]) => (
              <div key={label} className="rounded-xl border border-white/[0.07] px-3 py-2">
                <dt className="text-[9px] uppercase tracking-wider text-slate-500">{label}</dt>
                <dd className="mt-1 truncate font-mono text-xs tabular-nums text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.07] bg-black/25">
            <TerminalChart id="teaser-chart" className="h-40 w-full" />
          </div>
        </div>
      </div>
    </section>
  )
}
