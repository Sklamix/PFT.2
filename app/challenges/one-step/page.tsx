import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { CHALLENGES } from '@/lib/challenges'
import {
  Callout,
  CrossLinks,
  FaqList,
  FinalCta,
  MetricGrid,
  PrimaryLink,
  ProductHero,
  ProductSubnav,
  RuleTable,
  SecondaryLink,
  Section,
  Steps,
} from '@/components/product-pages/ui'
import { TrailingFloorChart } from '@/components/product-pages/diagrams'
import { ProductSeoJsonLd } from '@/components/product-pages/seo'

export const metadata: Metadata = {
  title: '1-Step Challenge — Professional Funded Trader',
  description:
    'One phase, 10% target, 4% daily loss, 6% trailing drawdown, 3 trading days and no time limit. Every rule, a worked example and the full pass sequence.',
  alternates: { canonical: '/challenges/one-step' },
  openGraph: {
    title: 'PFT 1-Step Challenge',
    description: 'One phase to funded. The shortest route we sell, with the tightest drawdown.',
    url: '/challenges/one-step',
    type: 'website',
    images: [{ url: '/art/one-step-hero.webp', width: 1536, height: 1024, alt: 'Blue rising chart and a single platform' }],
  },
  twitter: { card: 'summary_large_image', images: ['/art/one-step-hero.webp'] },
}

const rules = CHALLENGES['one-step']

const FAQ_ITEMS = [
              {
                q: 'Can I hold a position overnight on a 1-Step evaluation?',
                a: 'Yes. Weekday overnight holding is fully allowed — there is no daily cutoff. At the Friday 22:00 Europe/London close, positions settle operationally and your profit stays intact.',
              },
              {
                q: 'Can I trade the news during the evaluation?',
                a: 'Yes. News-window restrictions apply to funded accounts, not evaluations. A funded account may not open or increase a position five minutes before or after a high-impact event; closing and reducing are always allowed.',
              },
              {
                q: 'Does the 10% target include losing days?',
                a: 'The target is measured from the starting balance on closed profit and loss. Losing days reduce the balance you are measuring from, so they make the remaining climb longer.',
              },
              {
                q: 'What happens if I hit the target with a position still open?',
                a: 'New orders pause while the account is in close-only mode; you may close at any time. Risk limits stay active until the position is flat — see rule 6.'
              },
              {
                q: 'Is a pass a guarantee of a payout?',
                a: 'No. KYC is required before funded credentials, and payouts have their own conditions: three profitable days, consistency at or below 50%, no open positions and no active review.',
              },
              {
                q: 'Can I use a robot, copier or signals?',
                a: 'Copy trading, signals and third-party copiers are supported. Every copied trade counts toward the published limits; rule 14 explains how.'
              },
              {
                q: 'How many accounts can I hold?',
                a: 'Up to three active accounts and $200,000 of simulated capital in aggregate under one KYC profile. A frozen backup does not count until it activates.',
              },
              {
                q: 'How is the fee structured?',
                a: 'It is a one-time payment, fixed at the moment you buy. Optional add-ons are priced separately; the complete fee terms are published in rule 18.'
              },
            ]

export default function OneStepPage() {
  return (
    <>
      <SiteHeader />
      <ProductSubnav label="1-Step Challenge" meta="10% target · 6% max drawdown · 3 trading days" />

      <main>
      <ProductSeoJsonLd
        slug="one-step"
        name="1-Step Challenge"
        description="One phase, 10% target, 4% daily loss and a 6% trailing drawdown."
        image="/art/one-step-hero.webp"
        faqs={FAQ_ITEMS}
      />
        <ProductHero
          eyebrow="Evaluation 01 / Single phase"
          title="One phase. One rule set. Ten percent to funded."
          lead={`The 1-Step Challenge is the shortest route through PFT: a single ${rules.phase1Target}% target, a ${rules.dailyDrawdown}% daily loss limit, a ${rules.overallDrawdown}% trailing drawdown and ${rules.minTradingDays} trading days. One clear 6% guardrail, three trading days and no deadline.`}
          image="/art/one-step-hero.webp"
          imageAlt="Abstract blue rising chart and a single ascending platform on a dark background"
        >
          <PrimaryLink href="/#challenges">Choose account size</PrimaryLink>
          <SecondaryLink href="/rules">Read the full rulebook</SecondaryLink>
        </ProductHero>

        <Section
          id="numbers"
          eyebrow="01 / The product"
          title="Everything the 1-Step asks of you, in one place"
          lead="Every number below is a published rule. The fee is one-time and fixed when you buy; live prices are in the pricing table."
        >
          <MetricGrid
            items={[
              { label: 'Profit target', value: `${rules.phase1Target}%`, note: 'Measured from starting balance, on closed P&L' },
              { label: 'Max daily loss', value: `${rules.dailyDrawdown}%`, note: 'From the higher of balance or equity at 00:00 CET/CEST' },
              { label: 'Max drawdown', value: `${rules.overallDrawdown}%`, note: 'Trailing by default; a static option is available' },
              { label: 'Minimum days', value: `${rules.minTradingDays}`, note: 'A day counts when at least one position was opened' },
            ]}
          />
          <div className="mt-6">
            <RuleTable
              caption="1-Step Challenge — published limits"
              head={['Rule', 'Value']}
              rows={[
                ['Profit target', `${rules.phase1Target}%`],
                ['Max daily loss', `${rules.dailyDrawdown}%`],
                ['Max overall drawdown', `${rules.overallDrawdown}%`],
                ['Drawdown mode', 'Trailing (static available as a paid add-on)'],
                ['Minimum trading days', `${rules.minTradingDays}`],
                ['Time limit', 'None'],
                ['Minimum account', '$1,000'],
                ['Maximum account available now', '$25,000'],
                ['Profit split', '80%'],
              ]}
            />
          </div>
        </Section>

        <Section
          id="passing"
          eyebrow="02 / Passing"
          title="What actually happens between the first trade and funded credentials"
          lead="Passing is a server-side state change. Nobody clicks a button to promote your account, and an admin override cannot bypass the same checks."
        >
          <Steps
            items={[
              {
                title: 'Open a position on three days',
                body: 'A trading day is a day on which at least one position was opened. One day counts once. There is no maximum number of days and no deadline to finish.',
              },
              {
                title: 'Reach 10% on closed profit',
                body: 'The target is measured from the starting balance and reached on closed profit. After the target, the account switches to close-only while the result is reviewed.'
              },
              {
                title: 'Review, KYC, credentials',
                body: 'The account is reviewed — usually one to two business days. KYC is required before funded credentials are issued, and a violation found in review can withdraw the pass.',
              },
            ]}
          />
          <div className="mt-6">
            <Callout tone="info" title="Finishing well">
              Risk limits stay active while the final position is closed, and KYC is completed before funded credentials are issued. Every pass follows the same published checks.
            </Callout>
          </div>
        </Section>

        <Section
          id="drawdown"
          eyebrow="03 / Max drawdown"
          title="A floor that rises with your equity"
          lead="Trailing drawdown is a fixed dollar amount below your highest equity. A payout leaves the floor exactly where it was."
        >
          <TrailingFloorChart caption="Example — 1-Step, $10,000, 6% trailing" start={10_000} pct={6} peak={10_500} breach={9_900} />
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            <Callout tone="info" title="What counts">
              Floating loss, commissions and swaps are included in equity. The high-water mark updates on every equity
              refresh, so a brief new peak lifts the floor permanently — even if you give the profit back.
            </Callout>
            <Callout tone="info" title="How payouts interact with the floor">
              A payout is measured on payout-adjusted equity: current equity plus cumulative withdrawn profit. The floor
              stays exactly where it stood immediately before the request.
            </Callout>
          </div>
          <p className="mt-6 text-[14px] leading-relaxed text-slate-400">
            Static drawdown is a paid add-on. It fixes the floor at {rules.overallDrawdown}% below the starting balance and
            it stays fixed with profit and with payouts. Trailing and static are calculated separately.
          </p>
        </Section>

        <Section
          id="daily-loss"
          eyebrow="04 / Daily loss"
          title="A daily guardrail that resets at midnight"
          lead="At 00:00 CET/CEST the platform stores your balance and your equity. The higher of the two is used for the whole day and is never recalculated backwards."
        >
          <RuleTable
            caption="Worked example — 1-Step, $10,000, 4% daily limit"
            head={['Moment', 'Value']}
            rows={[
              ['Day start', '$10,000'],
              ['Higher of balance / equity', '$10,000'],
              ['Daily limit', '$400'],
              ['Guardrail', 'Equity may not touch $9,600'],
              ['Next day', 'Measured again from the new higher-of value'],
            ]}
          />
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            <Callout tone="info" title="One reference for the whole day">
              The $9,600 guardrail is measured from the stored higher-of value and recalculated at the next reset. A brief intraday touch of that level ends the evaluation — the published wording is in rule 5.
            </Callout>
            <Callout tone="info" title="Flat at 00:00">
              Any position still open at the daily reset is closed by the system. Floating loss, commissions and swaps
              all count. Weekend and holiday gaps can move equity, and that risk is yours.
            </Callout>
          </div>
          <p className="mt-6 text-[14px] leading-relaxed text-slate-400">
            Negative balance protection is built in: your liability is limited to the evaluation fee you paid.
          </p>
        </Section>

        <Section
          id="inactivity"
          eyebrow="05 / Time"
          title="No deadline, just a simple activity rhythm"
          lead="There is no deadline for passing. The only timing rule is a friendly reminder rhythm after long periods without a closed trade."
        >
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-card/60 p-5">
              <p className="font-mono text-2xl text-white">60 days</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-400">A reminder email arrives if no trade has closed.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-card/60 p-5">
              <p className="font-mono text-2xl text-white">90 days</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-400">After a reminder, a dormant account is archived. Full terms in rule 8.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-card/60 p-5">
              <p className="font-mono text-2xl text-white">An open position</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-400">A trade counts once it closes; at least one reminder is sent first.</p>
            </div>
          </div>
        </Section>

        <Section
          id="compare"
          eyebrow="06 / Choice"
          title="One step is faster. Two steps give you more room."
          lead="The trade-off is the drawdown: 6% on the 1-Step against 10% on the 2-Step, with two targets instead of one."
        >
          <RuleTable
            caption="1-Step versus 2-Step"
            head={['', '1-Step Challenge', '2-Step Evaluation']}
            rows={[
              ['Phases', '1', '2'],
              ['Target', '10%', '8% then 5%'],
              ['Daily loss', '4%', '3% or 5%, chosen at purchase'],
              ['Max drawdown', '6%', '10%'],
              ['Minimum days', '3', '4 per phase'],
              ['Time limit', 'None', 'None'],
            ]}
          />
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/compare" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline">
              Full side-by-side comparison <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
            <Link href="/challenges/two-step" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-300 hover:text-white">
              Read the 2-Step page <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Section>

        <Section id="fit" eyebrow="07 / Fit" title="Who tends to choose the 1-Step">
          <div className="grid gap-3 lg:grid-cols-3">
            {[
              ['A shorter route', 'One target and three trading days. No second phase to plan around.'],
              ['Tighter risk discipline', 'The 6% trailing floor forces smaller size and closer attention to equity.'],
              ['One rule set to learn', 'The daily loss and drawdown numbers do not change between phases.'],
            ].map(([title, body]) => (
              <article key={title} className="rounded-2xl border border-white/10 bg-card/60 p-5">
                <Check className="size-4 text-primary" aria-hidden="true" />
                <h3 className="mt-4 text-[16px] font-semibold text-white">{title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{body}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section id="faq" eyebrow="08 / Questions" title="The questions we get before someone buys">
          <FaqList
            items={FAQ_ITEMS}
          />
        </Section>

        <Section id="next" eyebrow="09 / Continue" title="Two more ways into PFT">
          <CrossLinks
            items={[
              {
                href: '/challenges/two-step',
                eyebrow: 'Evaluation 02',
                title: '2-Step Evaluation',
                body: '8% then 5%, 10% max drawdown, four days per phase. More room, two gates.',
              },
              {
                href: '/challenges/frozen-backup',
                eyebrow: 'New category',
                title: 'Frozen Backup',
                body: 'A second account, held in reserve, that steps in automatically when you need it.',
              },
              {
                href: '/rules',
                eyebrow: 'Rulebook',
                title: 'All 23 sections',
                body: 'The full published rules, with version and effective date, in one place.',
              },
            ]}
          />
        </Section>

        <FinalCta
          title="Pick a size, learn the rules, then trade."
          body="The 1-Step starts at $1,000 and currently goes up to $25,000. The rulebook is published in full before purchase — read it once, then decide."
        />
      </main>
      <SiteFooter />
    </>
  )
}
