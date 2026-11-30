import { BadgeCheck, BellRing, CalendarDays, Clock3, Radio, ShieldCheck, type LucideIcon } from 'lucide-react'
import { SectionHeading } from '@/components/section-heading'

const FEATURES: Array<{ icon: LucideIcon; title: string; body: string }> = [
  {
    icon: Radio,
    title: 'Live broker feed',
    body: 'Quotes arrive from the market feed with the provider timestamp attached, so you can see when a price is stale.',
  },
  {
    icon: ShieldCheck,
    title: 'Guards, not surprises',
    body: 'Daily loss and max drawdown are recalculated as prices and positions change. The buffer on screen is the buffer that counts.',
  },
  {
    icon: Clock3,
    title: 'Payout clock',
    body: 'The countdown to the next payout window sits inside the workspace — no calendar maths, no support ticket.',
  },
  {
    icon: CalendarDays,
    title: 'Economic calendar',
    body: 'High-impact releases and news windows are marked in the terminal, where you can see them next to the chart.',
  },
  {
    icon: BellRing,
    title: 'Price alerts',
    body: 'Set a level and the terminal evaluates it for you, with an email when your condition is met.',
  },
  {
    icon: BadgeCheck,
    title: 'Verifiable record',
    body: 'Every payout and passed evaluation issues a certificate with a public ID you can open and check.',
  },
]

export function FeaturesSection() {
  return (
    <section id="features" aria-labelledby="features-heading" className="relative border-b border-white/5 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <SectionHeading
          id="features-heading"
          align="left"
          eyebrow="Built in"
          title="Six things you only notice when they are missing."
          description="Small details of a desk built for trading, not for a demo tour."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <article key={title} className="home-card rounded-2xl border border-white/[0.07] bg-card/40 p-6">
              <span className="grid size-10 place-items-center rounded-xl border border-primary/25 bg-primary/10">
                <Icon className="size-5 text-primary" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-base font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
