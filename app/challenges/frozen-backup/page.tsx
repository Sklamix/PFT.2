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

export const metadata: Metadata = {
  title: 'Frozen Backup — a new category in prop trading | PFT',
  description:
    'A second account, frozen at purchase, that activates only if your primary breaches before passing. +50% of the fee, no form to fill. The complete rules and worked examples.',
  alternates: { canonical: '/challenges/frozen-backup' },
  openGraph: {
    title: 'Frozen Backup — a new category',
    description: 'You buy one challenge. A second account waits in reserve. If the primary breaches, the backup wakes up.',
    type: 'website',
  },
}

const backupPct = Math.round(FROZEN_BACKUP_RATE * 100)

export default function FrozenBackupPage() {
  return (
    <>
      <SiteHeader />
      <ProductSubnav
        label="Frozen Backup"
        meta={`+${backupPct}% of fee · one reserve account · activates on breach`}
        href="/#challenges"
        cta="Add backup at checkout"
      />

      <main>
        <ProductHero
          eyebrow="New category / Reserve account"
          badge="New in prop trading"
          title="You buy one challenge. A second account waits in reserve."
          lead={`Frozen Backup is a ${backupPct}% add-on that creates one backup account alongside your primary. It is not traded and does not count toward your three-account limit while frozen. If the primary breaches before it passes, the backup activates. If the primary passes, the backup expires.`}
          image="/art/frozen-backup-hero.webp"
          imageAlt="An ice-blue crystalline shield guarding a glowing trading account orb"
        >
          <PrimaryLink href="/#challenges">Add Frozen Backup</PrimaryLink>
          <SecondaryLink href="/rules#fees">Read rule 18</SecondaryLink>
        </ProductHero>

        <Section
          id="category"
          eyebrow="01 / The idea"
          title="A reserve account is not a discount, a second attempt or a lottery ticket"
          lead="It is a pre-paid contingency that sits outside your active allocation until the moment you need it. Nothing to claim, no window to catch, no form to fill."
        >
          <MetricGrid
            items={[
              { label: 'Add-on cost', value: `+${backupPct}%`, note: 'Of the evaluation fee, fixed at purchase' },
              { label: 'Accounts created', value: '1', note: 'A single frozen backup per primary' },
              { label: 'Allocation while frozen', value: '0', note: 'Counts only after it activates' },
              { label: 'Claim window', value: 'None', note: 'No 48-hour offer; the 60/90-day inactivity rule still applies to the primary' },
            ]}
          />
          <div className="mt-6 grid gap-3 lg:grid-cols-3">
            {[
              ['Bought upfront', 'The decision is made at checkout, while you are calm — not two days after a breach.'],
              ['Held outside risk', 'The backup cannot be traded while the primary is active, so it cannot create side-by-side exposure.'],
              ['Activated by the rule engine', 'A primary breach before passing triggers activation. A pass expires the backup, without a refund.'],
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
          lead="The primary account either breaches before it passes, or it passes. There is no third branch and no manual choice."
        >
          <BackupStateMachine />
          <div className="mt-6">
            <Steps
              items={[
                {
                  title: 'At checkout',
                  body: `Select Frozen Backup. The fee increases by ${backupPct}% and one backup account is created in the frozen state. The add-on fee is not refundable.`,
                },
                {
                  title: 'While the primary trades',
                  body: 'The backup cannot be traded and is not counted under the three-account or $200,000 allocation limits. Only the primary account is live.',
                },
                {
                  title: 'On breach — or on pass',
                  body: 'A breach before passing activates the backup as a fresh account on the same product. A pass expires the backup with no refund; the primary continues to funded review.',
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
              ['When you decide', 'At the first checkout', 'After a breach, within 2 calendar days', 'Any time'],
              ['Cost', `+${backupPct}% of the fee`, '20% off the normal price', 'Full price'],
              ['Availability', 'One per primary account', 'One per product per 30 days, max', 'Subject to account and allocation limits'],
              ['Starts at', 'Phase 1 of the same product', 'Phase 1 — old history and balance are gone', 'A new challenge'],
              ['Counts toward allocation', 'Only after activation', 'Yes', 'Yes'],
              ['Frozen accounts eligible', 'Is itself the frozen account', 'No — resets are not offered for frozen accounts', 'Not applicable'],
              ['Abuse-related closure', 'Add-on fee still not refundable', 'Not available', 'Purchases may be restricted'],
            ]}
          />
          <div className="mt-6">
            <Callout tone="info" title="A reset on an activated backup">
              Once the backup is live, it is an ordinary account. A reset on it begins Phase 1 and does not restore the
              primary account. It does not create an account beyond the aggregate limit.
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
            If the primary breaches in Phase 2, the backup activates under the same 2-Step rules from Phase 1. If the
            primary passes, the backup expires and the $21.50 is not refunded. The arithmetic is the same on every
            account size: the add-on is exactly half the base fee.
          </p>
        </Section>

        <Section
          id="limits"
          eyebrow="05 / Allocation"
          title="Why a frozen backup does not eat one of your three accounts"
          lead="Allocation counts active exposure, not dormant contingency. The backup joins the count on the day it activates."
        >
          <RuleTable
            caption="Published allocation rules"
            head={['Rule', 'Value']}
            rows={[
              ['Active accounts at once', 'Up to 3'],
              ['Aggregate simulated capital', 'Up to $200,000'],
              ['Risk group', 'Every account under one KYC profile'],
              ['Frozen backup', 'Does not count while frozen'],
              ['Activated backup', 'Counts toward both limits'],
              ['Reset account', 'Counts toward both limits'],
            ]}
          />
          <div className="mt-6">
            <Callout tone="warning" title="It is not a loophole">
              Opening accounts to work around the allocation limit, the account count or a block is prohibited. Related
              accounts found through KYC, device, IP, payment method or copy relationship are aggregated for risk
              purposes. The limit is checked before checkout and before activation, not only in the interface.
            </Callout>
          </div>
        </Section>

        <Section id="no" eyebrow="06 / Boundaries" title="What Frozen Backup does not do">
          <div className="grid gap-3 lg:grid-cols-2">
            {[
              'It is not a second account you can trade alongside the primary — the backup is frozen until activation.',
              'It does not return your primary account or its history after a breach. The backup is a new account.',
              'It is not refundable if the primary passes and the backup expires unused.',
              'It does not waive the normal inactivity rule: the primary can still be closed after 90 days without a closed trade.',
              'It does not bypass KYC, allocation limits or the account-sharing prohibition.',
              'It is not investment advice, a deposit or a guarantee of a payout. Every account is simulated.',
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
            items={[
              {
                q: 'Can I trade the backup while the primary is still active?',
                a: 'No. The backup is frozen by design. It cannot be traded until the primary breaches before passing. This is what keeps it outside the active allocation.',
              },
              {
                q: 'What happens if I pass the primary?',
                a: 'The backup expires without a refund. The primary continues to funded review and KYC, as usual.',
              },
              {
                q: 'What phase does the activated backup start in?',
                a: 'It is a fresh account on the same product, so a 1-Step backup starts its single phase and a 2-Step backup starts at Phase 1. The same published product rules apply.',
              },
              {
                q: 'Does the backup restore my breached account?',
                a: 'No. The breached primary stays closed. The backup is a separate account — no old balance, no old history, no old progress.',
              },
              {
                q: 'Can I buy a reset on the backup after it activates?',
                a: 'Yes. Once activated it is an ordinary account. A reset starts it at Phase 1, is limited to one per product in 30 days and is not offered for abuse-related closures.',
              },
              {
                q: 'Can I buy Frozen Backup after the primary has already breached?',
                a: 'No. The add-on is selected at checkout, before the primary account exists. After a breach the available recovery path is a discounted reset within the two-day window.',
              },
              {
                q: 'Does Frozen Backup work with static drawdown?',
                a: 'It is independent of the drawdown mode. Both are add-ons on the same purchase; the backup follows the product rules of the primary.',
              },
              {
                q: 'Is the add-on fee refundable?',
                a: 'No. Optional add-ons are not refundable unless stated separately. The only exception is a refund required by law or by the payment system.',
              },
            ]}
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
