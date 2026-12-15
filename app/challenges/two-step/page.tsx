import type { Metadata } from 'next'
import { Check } from 'lucide-react'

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
import { ConsistencyBars, PhaseTimeline, TrailingFloorChart } from '@/components/product-pages/diagrams'
import { ProductSeoJsonLd } from '@/components/product-pages/seo'

export const metadata: Metadata = {
  title: '2-Step Evaluation — Professional Funded Trader',
  description:
    'Two phases, 8% then 5% targets, 3% or 5% daily loss, 10% trailing drawdown, four days per phase. Worked examples, payout conditions and the complete rule set.',
  alternates: { canonical: '/challenges/two-step' },
  openGraph: {
    title: 'PFT 2-Step Evaluation',
    description: 'The classic two-stage route: more drawdown room, two targets, an 80/20 split on funded profit.',
    url: '/challenges/two-step',
    type: 'website',
    images: [{ url: '/art/two-step-hero.webp', width: 1536, height: 1024, alt: 'Two ascending glass platforms' }],
  },
  twitter: { card: 'summary_large_image', images: ['/art/two-step-hero.webp'] },
}

const rules = CHALLENGES['two-step']

const FAQ_ITEMS = [
              {
                q: 'Can I change the daily loss limit after purchase?',
                a: 'No. You choose 3% or 5% at checkout and that choice applies to both phases and to the funded account.',
              },
              {
                q: 'Does Phase 2 start from the Phase 1 ending balance?',
                a: 'The published rule is that the target is measured from the account’s starting balance and must be reached on closed profit and loss. The 8% Phase 1 target and 5% Phase 2 target are the published figures for the two phases.',
              },
              {
                q: 'Is there a time limit to finish the two phases?',
                a: 'There is no deadline for passing. The activity reminder rhythm is published in rule 8.'
              },
              {
                q: 'What is the profit split?',
                a: '80% to you and 20% to PFT. A promotion or partner offer can change it, and the split is fixed at the moment you buy.',
              },
              {
                q: 'Can I trade news during the evaluation?',
                a: 'Yes, without restriction. The ±5 minute high-impact window applies to funded accounts only.',
              },
              {
                q: 'Can I hold over the weekend?',
                a: 'Weekday overnight holding is allowed. At the Friday 22:00 Europe/London close, positions and pending orders are settled operationally — your profit stays intact.'
              },
              {
                q: 'What happens during the close-only window?',
                a: 'New orders pause while you bring the final position flat. Risk limits remain active until the position is closed, then the published review begins.'
              },
              {
                q: 'Does a payout reset my drawdown?',
                a: 'No. A payout does not lower the floor, the high-water mark or the daily starting equity. Drawdown is measured on payout-adjusted equity.',
              },
            ]

export default function TwoStepPage() {
  return (
    <>
      <SiteHeader />
      <ProductSubnav label="2-Step Evaluation" meta="8% then 5% · 10% max drawdown · 4 days per phase" />

      <main>
      <ProductSeoJsonLd
        slug="two-step"
        name="2-Step Evaluation"
        description="Two phases, 8% then 5% targets, a 3% or 5% daily limit and a 10% trailing drawdown."
        image="/art/two-step-hero.webp"
        faqs={FAQ_ITEMS}
      />
        <ProductHero
          eyebrow="Evaluation 02 / Two phases"
          title="Two phases. One destination. More room to trade."
          lead={`The 2-Step Evaluation asks for ${rules.phase1Target}% in Phase 1 and ${rules.phase2Target}% in Phase 2, with ${rules.minTradingDays} trading days in each. You choose a 3% or 5% daily loss limit at purchase, and the max drawdown is ${rules.overallDrawdown}% — more room than the 1-Step's 6%.`}
          image="/art/two-step-hero.webp"
          imageAlt="Two ascending glass platforms connected by a glowing staircase on a dark background"
        >
          <PrimaryLink href="/#challenges">Choose your account size</PrimaryLink>
          <SecondaryLink href="/rules">Read the full rulebook</SecondaryLink>
        </ProductHero>

        <Section
          id="numbers"
          eyebrow="01 / The product"
          title="A different set of numbers for every phase"
          lead="The daily loss choice you make at purchase stays for both phases and into the funded account. The drawdown default is trailing; static is a paid add-on."
        >
          <MetricGrid
            items={[
              { label: 'Phase 1 target', value: `${rules.phase1Target}%`, note: 'Four trading days minimum' },
              { label: 'Phase 2 target', value: `${rules.phase2Target}%`, note: 'Four trading days minimum' },
              { label: 'Max drawdown', value: `${rules.overallDrawdown}%`, note: 'Trailing by default' },
              { label: 'Funded split', value: '80 / 20', note: 'You keep 80% of rewarded profit' },
            ]}
          />
          <div className="mt-6">
            <RuleTable
              caption="2-Step Evaluation — published limits"
              head={['Rule', 'Phase 1', 'Phase 2', 'Funded']}
              rows={[
                ['Profit target', `${rules.phase1Target}%`, `${rules.phase2Target}%`, 'None'],
                ['Daily loss', '3% or 5%', '3% or 5%', '3% or 5%'],
                ['Max overall drawdown', `${rules.overallDrawdown}%`, `${rules.overallDrawdown}%`, `${rules.overallDrawdown}%`],
                ['Minimum trading days', '4', '4', 'Not applicable'],
                ['Time limit', 'None', 'None', 'None'],
              ]}
            />
          </div>
          <p className="mt-5 text-[14px] leading-relaxed text-slate-400">
            Choose 3% when you want the conservative daily budget; 5% is the standard option. The choice is made at
            purchase, not at the start of each phase.
          </p>
        </Section>

        <Section
          id="journey"
          eyebrow="02 / The journey"
          title="Two gates, and a check at each one"
          lead="Both phases require the target on closed profit and the minimum number of trading days. Every pass is a server-side state change following the same published checks."
        >
          <PhaseTimeline />
          <div className="mt-6">
            <Steps
              items={[
                {
                  title: 'Trade four days, reach 8%',
                  body: 'A day counts when you open at least one position. The target is measured from the account’s starting balance and reached with positions closed.'
                },
                {
                  title: 'Trade four days, reach 5%',
                  body: 'Phase 2 starts a fresh phase with the same daily loss and 10% trailing drawdown. The same close-only rule applies once its target is hit.',
                },
                {
                  title: 'KYC, then funded credentials',
                  body: 'Review usually takes one to two business days. A violation found during review can withdraw the pass. KYC is required before funded credentials are issued.',
                },
              ]}
            />
          </div>
        </Section>

        <Section
          id="daily-loss"
          eyebrow="03 / Daily loss"
          title="One stored value, valid for the whole day"
          lead="At 00:00 CET/CEST the platform stores the higher of your balance and equity. That number is the reference until the next reset — it is never recalculated backwards."
        >
          <RuleTable
            caption="Example — 2-Step, $100,000, 5% daily limit"
            head={['Moment', 'Value']}
            rows={[
              ['Day start', '$100,000'],
              ['Daily limit', '$5,000'],
              ['Guardrail', 'Equity may not touch $95,000'],
              ['00:00 next day', 'New higher-of value is stored'],
            ]}
          />
          <div className="mt-6">
            <Callout tone="info" title="Your daily choice, in one number">
              With the 3% daily limit on $100,000, the guardrail sits at $97,000; with 5%, at $95,000. The calculation is identical — only your chosen percentage changes. Floating loss, commissions and swaps all count.
            </Callout>
          </div>
        </Section>

        <Section
          id="drawdown"
          eyebrow="04 / Max drawdown"
          title="10% trailing — a fixed dollar floor that ratchets upward"
          lead="The floor is the highest equity high-water mark minus 10% of the starting balance. It is a dollar figure, not a percentage of the current peak, and it never moves down."
        >
          <TrailingFloorChart
            caption="Example — 2-Step, $100,000, 10% trailing"
            start={100_000}
            pct={10}
            peak={110_000}
            breach={100_000}
          />
          <p className="mt-6 text-[14px] leading-relaxed text-slate-400">
            A payout does not lower the floor, the high-water mark or the daily starting equity. Drawdown is measured on
            payout-adjusted equity — current equity plus cumulative withdrawn profit — so withdrawing profit cannot
            create fresh risk budget.
          </p>
        </Section>

        <Section
          id="funded"
          eyebrow="05 / After you pass"
          title="An 80/20 split, on a seven-day cycle"
          lead="A funded account is simulated. Performance rewards are requested, not automatically paid, and every condition must be true at the same moment."
        >
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-card/60 p-5">
              <p className="font-mono text-xl text-white">7 calendar days</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
                The first window opens at 00:00 CET/CEST on the 7th day after your first executed trade. Later windows
                start from the completed payout.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-card/60 p-5">
              <p className="font-mono text-xl text-white">3 profitable days</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
                Each at least 0.1% of starting balance, with no open positions or pending orders at the moment of the
                request.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-card/60 p-5">
              <p className="font-mono text-xl text-white">1–3 business days</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
                Standard processing. A review hold of up to three more business days can apply to flagged activity.
                Methods: USDT, USDC and bank wire.
              </p>
            </div>
          </div>
          <div className="mt-6">
            <Callout tone="info" title="The minimum payout">
              The greater of $25 or 1% of the balance. On a $10,000 funded account that is $100; on $25,000 it is $250.
              There is no maximum, but payouts above the published review threshold need manual confirmation.
            </Callout>
          </div>
        </Section>

        <Section
          id="consistency"
          eyebrow="06 / Consistency"
          title="A soft rule that delays a payout, not your account"
          lead="It asks one question: did almost all of the cycle profit come from one lucky day? The ratio is best day ÷ total cycle profit × 100%. Above 50% delays the payout; exactly 50% passes."
        >
          <ConsistencyBars />
          <div className="mt-6">
            <Callout tone="info" title="Build the cycle across days">
              A day belongs to the day the trade was opened. Partial closes are aggregated back to that entry, so one
              large win cannot be spread across several days. Earn more on other days: the best day stays the same while
              the denominator grows.
            </Callout>
          </div>
        </Section>

        <Section
          id="funded-rules"
          eyebrow="07 / Funded conduct"
          title="The rules that change after you pass"
          lead="Evaluation trading is deliberately freer. News windows, consistency and payout checks apply once the account is funded."
        >
          <RuleTable
            caption="What changes on a funded account"
            head={['Topic', 'Evaluation', 'Funded']}
            rows={[
              ['High-impact news ±5 min', 'Trading allowed', 'No new positions or increases; closing always allowed'],
              ['Position opened 60+ min before news', 'Not applicable', 'May stay open — reminder email, no impact'],
              ['Consistency', 'Not applied', 'Best day must be at or below 50% of cycle profit'],
              ['KYC', 'Not needed to trade', 'Required before credentials and at every payout'],
              ['Overnight holding', 'Allowed', 'Allowed; weekend close at Friday 22:00 London'],
            ]}
          />
          <p className="mt-5 text-[14px] leading-relaxed text-slate-400">
            A first news flag on a funded account sends a reminder and adjusts only the affected trade. Your other
            accounts are never affected by a flag on one of them.
          </p>
        </Section>

        <Section id="fit" eyebrow="08 / Fit" title="Who tends to choose the 2-Step">
          <div className="grid gap-3 lg:grid-cols-3">
            {[
              ['More drawdown room', '10% instead of 6%, with the same trailing logic and the same payout rules.'],
              ['A configurable daily budget', 'Pick 3% for a conservative limit or 5% for the standard one.'],
              ['Two checkpoints', 'Eight percent, then five — each with four trading days and no overall deadline.'],
            ].map(([title, body]) => (
              <article key={title} className="rounded-2xl border border-white/10 bg-card/60 p-5">
                <Check className="size-4 text-primary" aria-hidden="true" />
                <h3 className="mt-4 text-[16px] font-semibold text-white">{title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{body}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section id="faq" eyebrow="09 / Questions" title="Before you buy a 2-Step">
          <FaqList
            items={FAQ_ITEMS}
          />
        </Section>

        <Section id="next" eyebrow="10 / Continue" title="Compare, or add a reserve account">
          <CrossLinks
            items={[
              {
                href: '/challenges/one-step',
                eyebrow: 'Evaluation 01',
                title: '1-Step Challenge',
                body: 'One phase, 10% target, 4% daily loss and a 6% trailing floor.',
              },
              {
                href: '/challenges/frozen-backup',
                eyebrow: 'New category',
                title: 'Frozen Backup',
                body: 'A second account held in reserve that steps in automatically when you need it.',
              },
              {
                href: '/compare',
                eyebrow: 'Side by side',
                title: 'Compare every row',
                body: 'Targets, limits, payout conditions and prices for all account sizes.',
              },
            ]}
          />
        </Section>

        <FinalCta
          title="Choose your size and your daily limit."
          body="The 2-Step is sold from $1,000 to $25,000. Pick 3% or 5% at checkout — the rulebook is published in full before you pay."
        />
      </main>
      <SiteFooter />
    </>
  )
}
