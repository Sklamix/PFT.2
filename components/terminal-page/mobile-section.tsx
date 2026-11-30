import { SectionHeading } from '@/components/section-heading'
import { Phone } from './phone'

const STEPS = [
  {
    n: '1',
    title: 'Open the terminal on your phone',
    body: 'Sign in once. No app store, no download, no update prompt.',
  },
  {
    n: '2',
    title: 'Add it to your Home Screen',
    body: 'iOS: Share → Add to Home Screen. Android: Install from the browser menu.',
  },
  {
    n: '3',
    title: 'Trade with your thumb',
    body: 'Quotes, positions and risk guards stay on one screen while you switch apps.',
  },
] as const

const CHIPS = ['iPhone / iPad', 'Android / tablet', 'Push alerts'] as const

export function MobileSection() {
  return (
    <section id="mobile" aria-labelledby="mobile-heading" className="relative overflow-hidden border-b border-white/5 py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_50%,rgba(67,136,255,0.12),transparent_55%)]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 sm:px-6 lg:grid-cols-[1fr_0.8fr] lg:px-8 2xl:max-w-[1600px]">
        <div>
          <SectionHeading
            id="mobile-heading"
            align="left"
            eyebrow="Mobile"
            title="The same terminal, in one hand."
            description="Not a stripped “mobile view” — the same account, the same live quotes and the same risk guards. Add it to your Home Screen and it opens full-screen, without the browser bar."
          />
          <ol className="mt-10 flex flex-col gap-5">
            {STEPS.map((step) => (
              <li key={step.n} className="flex gap-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10 font-mono text-xs text-primary">
                  {step.n}
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{step.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <ul className="mt-9 flex flex-wrap gap-2">
            {CHIPS.map((chip) => (
              <li key={chip} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-300">
                {chip}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-center">
          <Phone variant="positions" chartId="mobile-phone-chart" />
        </div>
      </div>
    </section>
  )
}
