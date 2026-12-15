import type { Metadata } from 'next'
import { Check, Snowflake } from 'lucide-react'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { FROZEN_BACKUP_RATE } from '@/lib/challenges'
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
import { BackupStateMachine } from '@/components/product-pages/diagrams'
import { ProductSeoJsonLd } from '@/components/product-pages/seo'

export const metadata: Metadata = {
  title: 'Frozen Backup — a new category in prop trading | PFT',
  description:
    'A second account, frozen at purchase and ready when the primary stops early. +50% of the fee, no form to fill. The complete rules and worked examples.',
  alternates: { canonical: '/challenges/frozen-backup' },
  openGraph: {
    title: 'Frozen Backup — a new category',
    description: 'You buy one challenge. A second account waits in reserve and activates automatically when you need it.',
    url: '/challenges/frozen-backup',
    type: 'website',
    images: [{ url: '/art/frozen-backup-hero.webp', width: 1536, height: 1024, alt: 'Ice-blue shield guarding a trading account' }],
  },
  twitter: { card: 'summary_large_image', images: ['/art/frozen-backup-hero.webp'] },
}

const backupPct = Math.round(FROZEN_BACKUP_RATE * 100)

const FAQ_ITEMS = [
              {
                q: 'When can I trade the backup?',
                a: 'As soon as the primary stops early. Until then it stays frozen, which is exactly what keeps it outside the active allocation.'
              },
              {
                q: 'What happens if I pass the primary?',
                a: 'The primary continues to funded review and KYC, and the backup retires. Fee terms are published in rule 18.'
              },
              {
                q: 'What phase does the activated backup start in?',
                a: 'It is a fresh account on the same product, so a 1-Step backup starts its single phase and a 2-Step backup starts at Phase 1. The same published product rules apply.',
              },
              {
                q: 'Does the backup pick up where I left off?',
                a: 'It is a separate account on the same product — a clean balance and a clean start. Your original account stays as it is.'
              },
              {
                q: 'Can I buy a reset on the backup after it activates?',
                a: 'Yes. Once activated it is an ordinary account. A reset starts it at Phase 1, is limited to one per product in 30 days and is not offered for abuse-related closures.',
              },
              {
                q: 'Can I add Frozen Backup later?',
                a: 'It is chosen at checkout. If you want a second try after an early stop, a discounted reset may be available within two days — see rule 18.'
              },
              {
                q: 'Does Frozen Backup work with static drawdown?',
                a: 'It is independent of the drawdown mode. Both are add-ons on the same purchase; the backup follows the product rules of the primary.',
              },
              {
                q: 'How are add-on fees handled?',
                a: 'One-time and fixed at purchase, like the evaluation fee. The complete terms for optional add-ons are published in rule 18.'
              },
            ]

export default function FrozenBackupPage() {
  return (
    <>
      <SiteHeader />
      <ProductSubnav
        label="Frozen Backup"
        meta={`+${backupPct}% of fee · one reserve account · activates automatically`}
        href="/#challenges"
        cta="Add backup at checkout"
      />

      <main>
      <ProductSeoJsonLd
        slug="frozen-backup"
        name="Frozen Backup"
        description="A frozen reserve account that activates when the primary evaluation stops early."
        image="/art/frozen-backup-hero.webp"
        faqs={FAQ_ITEMS}
      />
        <ProductHero
          eyebrow="New category / Reserve account"
          badge="New in prop trading"
          title="You buy one challenge. A second account waits in reserve."
          lead={`Frozen Backup is a ${backupPct}% add-on that creates one backup account alongside your primary. It stays dormant and outside your three-account limit while frozen. If the primary stops before passing, the backup activates. If you pass, the primary continues to funded review.`}
          image="/art/frozen-backup-hero.webp"
          imageAlt="An ice-blue crystalline shield guarding a glowing trading account orb"
        >
          <PrimaryLink href="/#challenges">Add Frozen Backup</PrimaryLink>
          <SecondaryLink href="/rules#fees">Read rule 18</SecondaryLink>
        </ProductHero>

        <Section
          id="category"
          eyebrow="01 / The idea"
          title="A reserve account with one clear job"
          lead="It is a pre-paid contingency that sits outside your active allocation until the moment you need it. Nothing to claim, no window to catch, no form to fill."
        >
          <MetricGrid
            items={[
              { label: 'Add-on cost', value: `+${backupPct}%`, note: 'Of the evaluation fee, fixed at purchase' },
              { label: 'Accounts created', value: '1', note: 'A single frozen backup per primary' },
              { label: 'Allocation while frozen', value: '0', note: 'Counts only after it activates' },
              { label: 'Activation', value: 'Automatic', note: 'No form and no claim window; the primary follows the normal activity rhythm' },
            ]}
          />
          <div className="mt-6 grid gap-3 lg:grid-cols-3">
            {[
              ['Bought upfront', 'Decided at checkout, at the calmest possible moment.'],
              ['Held outside risk', 'The backup cannot be traded while the primary is active, so it cannot create side-by-side exposure.'],
              ['Activated by the rule engine', 'The backup steps in if the primary stops early, and retires quietly once you pass.'],
            ].map(([title, body]) => (
              <article key={title} className="rounded-2xl border border-cyan-400/20 bg-card/60 p-5">
                <Snowflake className="size-4 text-cyan-300" aria-hidden="true" />
                <h3 className="mt-4 text-[16px] font-semibold text-white">{title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{body}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section
          id="states"
          eyebrow="02 / The lifecycle"
          title="Two possible futures, decided by one event"
          lead="The primary either stops early or passes. The backup follows one automatic path in each case — no form, no decision, no timing to catch."
        >
          <BackupStateMachine />
          <div className="mt-6">
            <Steps
              items={[
                {
                  title: 'At checkout',
                  body: `Select Frozen Backup. The fee increases by ${backupPct}% and one backup account is created in the frozen state. The fee is fixed at purchase.`,
                },
                {
                  title: 'While the primary trades',
                  body: 'The backup cannot be traded and is not counted under the three-account or $200,000 allocation limits. Only the primary account is live.',
                },
                {
                  title: 'When it steps in — or retires',
                  body: 'If the primary stops early, the backup starts as a fresh account on the same product. If you pass, the primary continues to funded review and the backup retires.'
                },
              ]}
            />
          </div>
        </Section>

        <Section
          id="compare"
          eyebrow="03 / The comparison"
          title="Frozen Backup versus a reset versus buying another challenge"
          lead="All three sound like “another chance”. They are three different products with different timing, cost and consequences."
        >
          <RuleTable
            caption="Same problem, three mechanisms"
            head={['', 'Frozen Backup', 'Reset', 'New purchase']}
            rows={[
              ['When you decide', 'At the first checkout', 'Within 2 days of an early stop', 'Any time'],
              ['Cost', `+${backupPct}% of the fee`, '20% off the normal price', 'Full price'],
              ['Availability', 'One per primary account', 'One per product per 30 days, max', 'Subject to account and allocation limits'],
              ['Starts at', 'Phase 1 of the same product', 'Phase 1 — old history and balance are gone', 'A new challenge'],
              ['Counts toward allocation', 'Only after activation', 'Yes', 'Yes'],
              ['Frozen accounts eligible', 'Already in place', 'Not needed — the backup is ready', 'Not applicable'],
              ['Good to know', 'Full fee terms in rule 18', 'One per product in 30 days', 'Subject to published limits'],
            ]}
          />
          <div className="mt-6">
            <Callout tone="info" title="A reset on an activated backup">
              Once the backup is live, it is an ordinary account. A reset on it begins Phase 1, and everything stays inside the published aggregate limit.
            </Callout>
          </div>
        </Section>

        <Section
          id="example"
          eyebrow="04 / Worked example"
          title="What the add-on costs on a real order"
          lead="Prices come from the pricing table and can change without a rulebook version bump, so treat this as an illustration of the arithmetic, not a live quote."
        >
          <RuleTable
            caption={`Example — 2-Step $10,000 at a $43 base fee, Frozen Backup at +${backupPct}%`}
            head={['Line', 'Amount']}
            rows={[
              ['Challenge fee', '$43.00'],
              [`Frozen Backup (+${backupPct}%)`, '$21.50'],
              ['Total charged', '$64.50'],
              ['Backup account created', '1, frozen'],
              ['Backup active accounts at purchase', '0'],
            ]}
          />
          <p className="mt-5 text-[14px] leading-relaxed text-slate-400">
            If the primary stops in Phase 2, the backup starts on the same 2-Step terms from Phase 1. If you pass, the
            primary carries on to funded review. The arithmetic is the same on every account size: the add-on is exactly
            half the base fee.
          </p>
        </Section>

        <Section
          id="limits"
          eyebrow="05 / Allocation"
          title="Why a frozen backup leaves your account count untouched"
          lead="Allocation counts active exposure, not dormant contingency. The backup joins the count on the day it activates."
        >
          <RuleTable
            caption="Published allocation rules"
            head={['Rule', 'Value']}
            rows={[
              ['Active accounts at once', 'Up to 3'],
              ['Aggregate simulated capital', 'Up to $200,000'],
              ['Risk group', 'Every account under one KYC profile'],
              ['Frozen backup', 'Counts only when activated'],
              ['Activated backup', 'Counts toward both limits'],
              ['Reset account', 'Counts toward both limits'],
            ]}
          />
          <div className="mt-6">
            <Callout tone="info" title="Built inside the published limits">
              Three active accounts and $200,000 of simulated capital remain the published caps. Related accounts are grouped under one KYC profile, and the limit is checked before checkout and before activation.
            </Callout>
          </div>
        </Section>

        <Section id="no" eyebrow="06 / Boundaries" title="What makes Frozen Backup different">
          <div className="grid gap-3 lg:grid-cols-2">
            {[
              'A reserve that waits — it stays frozen until the primary stops early.',
              'A fresh start, not a restore — the backup is its own account with its own history.',
              'A quiet retirement if you pass — the primary carries on to funded review.',
              'The normal activity rhythm still applies to the primary — see rule 8.',
              'Inside the published KYC and allocation limits, like every PFT account.',
              'A simulated account, like every PFT product — you manage your own risk.'
            ].map((item) => (
              <p key={item} className="flex gap-3 rounded-2xl border border-white/10 bg-card/60 p-5 text-[14px] leading-relaxed text-slate-300">
                <Check className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                {item}
              </p>
            ))}
          </div>
        </Section>

        <Section id="faq" eyebrow="07 / Questions" title="Before you add it at checkout">
          <FaqList
            items={FAQ_ITEMS}
          />
        </Section>

        <Section id="next" eyebrow="08 / Continue" title="Read the product, then choose">
          <CrossLinks
            items={[
              {
                href: '/challenges/one-step',
                eyebrow: 'Evaluation 01',
                title: '1-Step Challenge',
                body: 'One phase, 10% target, 4% daily loss and a 6% trailing floor.',
              },
              {
                href: '/challenges/two-step',
                eyebrow: 'Evaluation 02',
                title: '2-Step Evaluation',
                body: '8% then 5%, 10% max drawdown, four days per phase.',
              },
              {
                href: '/rules#fees',
                eyebrow: 'Rule 18',
                title: 'Fees, resets and add-ons',
                body: 'The exact published wording behind this entire page.',
              },
            ]}
          />
        </Section>

        <FinalCta
          title="Add the reserve before you need it."
          body={`Select Frozen Backup in the checkout for ${backupPct}% of the fee. There is no claim form — the backup is created frozen on the day you buy.`}
          label="Choose your challenge"
        />
      </main>
      <SiteFooter />
    </>
  )
}
