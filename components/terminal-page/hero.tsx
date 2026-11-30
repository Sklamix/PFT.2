import { ArrowRight, Download } from 'lucide-react'
import { TrackedLink } from '@/components/analytics/tracked-link'
import { Phone } from './phone'

const METRICS = [
  { value: '80%', label: 'Profit split' },
  { value: '7 days', label: 'Payout cycle' },
  { value: '24/5', label: 'Live feed' },
  { value: '0', label: 'Dealing desk' },
] as const

export function TerminalHero() {
  return (
    <section className="relative overflow-hidden border-b border-white/5 pt-20 pb-24 sm:pt-28 sm:pb-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_35%,rgba(67,136,255,0.18),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-40" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 2xl:max-w-[1600px]">
        <div>
          <p className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">
            PFT Terminal · V2.4
          </p>
          <h1 className="mt-6 text-balance text-[clamp(2.75rem,5.4vw,5rem)] font-semibold leading-[1.02] tracking-[-0.055em] text-white">
            Your desk.<br />
            Not a <span className="text-highlight">dashboard.</span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-slate-400 sm:text-lg">
            The terminal is what you actually trade on, so we built our own — chart, order ticket, live risk
            buffers and payout clock in one window. No white-label, no plugin. It opens in the browser and
            installs on your phone.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <TrackedLink
              href="/m"
              event="terminal_open_cta_click"
              className="home-button inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground shadow-[0_0_32px_-12px_rgba(67,136,255,0.9)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
            >
              Open the terminal <ArrowRight className="size-4" aria-hidden="true" />
            </TrackedLink>
            <TrackedLink
              href="#mobile"
              event="terminal_install_click"
              className="home-button inline-flex h-12 items-center gap-2 rounded-full border border-white/15 px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-white/30 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
            >
              <Download className="size-4" aria-hidden="true" /> Install on your phone
            </TrackedLink>
          </div>
          <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-white/10 pt-8 sm:grid-cols-4">
            {METRICS.map((metric) => (
              <div key={metric.label}>
                <dt className="font-mono text-2xl font-semibold tracking-tight text-white sm:text-3xl">{metric.value}</dt>
                <dd className="mt-1 text-[10px] uppercase tracking-[0.16em] text-slate-500">{metric.label}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex justify-center lg:justify-end">
          <Phone variant="quotes" chartId="hero-phone-chart" />
        </div>
      </div>
    </section>
  )
}
