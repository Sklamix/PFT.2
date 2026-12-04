'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CalendarClock,
  Check,
  CreditCard,
  Gauge,
  LayoutDashboard,
  Layers,
  LifeBuoy,
  Lock,
  RefreshCcw,
  ShieldCheck,
  Snowflake,
  Terminal,
  Wallet,
} from 'lucide-react'
import {
  HELP_CHANNELS,
  HELP_CONDUCT,
  HELP_KNOWLEDGE,
  HELP_MODELS,
  HELP_STEPS,
} from '@/lib/help/faq-content'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ shared */

export function HelpSection({
  id,
  index,
  eyebrow,
  title,
  description,
  action,
  children,
}: {
  id?: string
  index: string
  eyebrow: string
  title: string
  description?: string
  action?: { label: string; href: string }
  children: React.ReactNode
}) {
  return (
    <section id={id} className="relative border-b border-white/5 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-primary">
              {index} — {eyebrow}
            </p>
            <h2 className="mt-3 text-[clamp(1.75rem,2.6vw,2.75rem)] font-semibold leading-tight tracking-[-0.03em] text-white">
              {title}
            </h2>
            {description ? (
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {action ? (
            <a
              href={action.href}
              className="group inline-flex shrink-0 items-center gap-2 text-sm font-medium text-primary transition-colors hover:text-highlight"
            >
              {action.label}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
          ) : null}
        </div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------- onboarding */

export function HelpOnboarding() {
  return (
    <HelpSection
      index="01"
      eyebrow="Onboarding"
      title="How to get started"
      description="Three steps from choosing a model to your first funded trade."
      action={{ label: 'Read the evaluation rules', href: '#questions' }}
    >
      <ol className="grid gap-4 md:grid-cols-3">
        {HELP_STEPS.map((step) => (
          <li key={step.n} className="cosmic-card group relative rounded-[1.25rem] p-6">
            <div className="flex items-start justify-between">
              <span className="font-mono text-[11px] tracking-[0.2em] text-primary/80">{step.n}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                {step.title}
              </span>
            </div>
            <h3 className="mt-6 text-lg font-semibold tracking-tight text-white">{step.heading}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            <a
              href={step.href}
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-primary/90 transition-colors hover:text-highlight"
            >
              {step.cta}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
    </HelpSection>
  )
}

/* ------------------------------------------------------------------ models */

export function HelpModels() {
  const [active, setActive] = useState<(typeof HELP_MODELS)[number]['id']>('one-step')
  const model = HELP_MODELS.find((entry) => entry.id === active) ?? HELP_MODELS[0]

  return (
    <HelpSection
      id="models"
      index="02"
      eyebrow="Models"
      title="Choose a model"
      description="Both models end at the same funded account and the same 80% split. The difference is how much room you get and how many phases you trade."
    >
      <div className="flex flex-wrap items-center gap-2">
        {HELP_MODELS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setActive(entry.id)}
            aria-pressed={active === entry.id}
            className={cn(
              'inline-flex h-10 items-center rounded-full border px-5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors',
              active === entry.id
                ? 'border-primary/50 bg-primary/12 text-primary'
                : 'border-border text-muted-foreground hover:border-primary/30 hover:text-foreground',
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="cosmic-card rounded-[1.25rem] p-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {model.label} · no time limit
          </p>
          <p className="mt-3 text-lg font-medium leading-snug text-white">{model.tagline}</p>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border/70 bg-border/70">
            {model.stats.map((stat) => (
              <div key={stat.label} className="bg-background/70 px-4 py-3">
                <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{stat.label}</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">{stat.value}</dd>
              </div>
            ))}
          </dl>
          <Link
            href="/#challenges"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-xs font-bold uppercase tracking-[0.14em] text-primary-foreground transition-[filter] hover:brightness-110"
          >
            See {model.label} pricing
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {model.cards.map((card) => (
            <a
              key={card.title}
              href={card.href}
              className="group rounded-[1.25rem] border border-border bg-card/40 p-5 transition-colors hover:border-primary/35 hover:bg-card/70"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                <ArrowUpRight
                  className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.body}</p>
            </a>
          ))}
        </div>
      </div>
    </HelpSection>
  )
}

/* ----------------------------------------------------------- reset & backup */

const ADDONS = [
  {
    icon: RefreshCcw,
    title: 'Reset at 20% off',
    body: 'Available for 2 calendar days after a breach. Starts a new account at Phase 1.',
  },
  {
    icon: Snowflake,
    title: 'Frozen backup',
    body: '+50% of the fee. One backup that activates if your main account breaches.',
  },
  {
    icon: Gauge,
    title: 'Static drawdown',
    body: '+15% of the fee. Fixes the floor below your starting balance instead of trailing.',
  },
  {
    icon: Lock,
    title: 'One reset per 30 days',
    body: 'Per product. Not offered for frozen accounts or abuse-related closures.',
  },
]

export function HelpAddons() {
  return (
    <HelpSection
      index="03"
      eyebrow="Add-ons"
      title="Resets and backup accounts"
      description="Optional safety nets, bought once. None of them changes the rules of the account they apply to."
      action={{ label: 'Read the add-on rules', href: '#q-reset' }}
    >
      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <div className="cosmic-card rounded-[1.25rem] p-6">
          <p className="text-sm leading-relaxed text-slate-300">
            A breach closes the account. What you get afterwards depends on why it closed: a daily-loss or
            drawdown breach is eligible for a discounted reset, while fraud, account sharing or a second
            news violation is not.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            A reset is a completely new account — it does not restore the old balance, history or progress.
            If you expect to breach on a rule you are still learning, the frozen backup is the cheaper way to
            keep trading.
          </p>
          <a
            href="#q-backup"
            className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-primary transition-colors hover:text-highlight"
          >
            How the backup activates
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {ADDONS.map((addon) => (
            <li key={addon.title} className="rounded-xl border border-border/80 bg-card/30 p-4">
              <addon.icon className="size-4 text-primary/80" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-white">{addon.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{addon.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </HelpSection>
  )
}

/* ----------------------------------------------------------------- toolkit */

const TOOLKIT = [
  { icon: Terminal, label: 'Web Terminal', body: 'Charts, order ticket and live risk limits in the browser.' },
  { icon: LayoutDashboard, label: 'Dashboard', body: 'Balance, equity, open exposure and progress to target.' },
  { icon: CalendarClock, label: 'Economic calendar', body: 'The same feed that drives the funded news windows.' },
  { icon: BadgeCheck, label: 'Certificates', body: 'Proof of a passed evaluation or funded status.' },
]

export function HelpToolkit() {
  return (
    <HelpSection
      index="04"
      eyebrow="Platforms"
      title="Traders toolkit"
      description="Everything runs in the browser — no download, no plugin, one login."
      action={{ label: 'Open the terminal', href: '/terminal' }}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLKIT.map((item) => (
          <div key={item.label} className="rounded-[1.25rem] border border-border bg-card/35 p-5">
            <item.icon className="size-4 text-highlight/80" aria-hidden="true" />
            <h3 className="mt-4 text-sm font-semibold text-white">{item.label}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
          </div>
        ))}
      </div>
    </HelpSection>
  )
}

/* ----------------------------------------------------------------- rewards */

const REWARD_CARDS = [
  {
    icon: Wallet,
    label: 'Profit split',
    value: '80%',
    body: 'You keep 80% of closed profit. Promotional splits are fixed to the order at purchase.',
  },
  {
    icon: CalendarClock,
    label: 'Payout cycle',
    value: '7 days',
    body: 'First request 7 calendar days after your first funded trade, then once every 7 days.',
  },
  {
    icon: CreditCard,
    label: 'Methods',
    value: 'USDT · wire',
    body: 'Crypto or bank wire, to details that belong to the verified account holder only.',
  },
]

export function HelpRewards() {
  return (
    <HelpSection
      index="05"
      eyebrow="Rewards"
      title="How you get paid"
      description="Payouts are performance rewards for simulated results. They are funded by the company, not from client deposits."
      action={{ label: 'All payout conditions', href: '#q-payout-conditions' }}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {REWARD_CARDS.map((card) => (
          <div key={card.label} className="cosmic-card rounded-[1.25rem] p-6">
            <card.icon className="size-4 text-primary/80" aria-hidden="true" />
            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {card.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">{card.value}</p>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{card.body}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border/70 bg-card/25 px-5 py-4">
        {[
          '3 profitable days per cycle',
          'Consistency ≤ 20%',
          'Minimum $25 or 1% of balance',
          'No maximum',
        ].map((item) => (
          <span key={item} className="inline-flex items-center gap-2 text-xs text-slate-300">
            <Check className="size-3.5 text-highlight" aria-hidden="true" />
            {item}
          </span>
        ))}
      </div>
    </HelpSection>
  )
}

/* ----------------------------------------------------------------- conduct */

const CONDUCT_ICONS = {
  shield: ShieldCheck,
  layers: Layers,
  lock: Lock,
} as const

export function HelpConduct() {
  return (
    <HelpSection
      index="06"
      eyebrow="Compliance"
      title="Trade within the rules"
      description="The three areas where accounts actually get closed."
      action={{ label: 'Read the breach matrix', href: '#q-breach' }}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {HELP_CONDUCT.map((card) => {
          const Icon = CONDUCT_ICONS[card.icon]
          return (
          <a
            key={card.title}
            href={card.href}
            className="group rounded-[1.25rem] border border-border bg-card/35 p-6 transition-colors hover:border-primary/35 hover:bg-card/60"
          >
            <div className="flex items-center justify-between">
              <Icon className="size-4 text-primary/80" aria-hidden="true" />
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">
                {card.tag}
              </span>
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">{card.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.body}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-primary/80 transition-colors group-hover:text-highlight">
              Read more
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </span>
          </a>
          )
        })}
      </div>
    </HelpSection>
  )
}

/* --------------------------------------------------------------- knowledge */

export function HelpKnowledge() {
  return (
    <HelpSection
      index="07"
      eyebrow="Knowledge"
      title="Master the basics"
      description="Three explainers that cover most of what traders get wrong in the first week."
      action={{ label: 'All articles', href: '#questions' }}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {HELP_KNOWLEDGE.map((card) => (
          <a
            key={card.title}
            href={card.href}
            className="group relative overflow-hidden rounded-[1.25rem] border border-border bg-card/35 p-6 transition-colors hover:border-primary/35 hover:bg-card/60"
          >
            <BookOpen className="size-4 text-highlight/70" aria-hidden="true" />
            <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground/70">
              {card.tag}
            </p>
            <h3 className="mt-2 text-base font-semibold leading-snug text-white">{card.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.body}</p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-primary/80 transition-colors group-hover:text-highlight">
              Open
              <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </a>
        ))}
      </div>
    </HelpSection>
  )
}

/* ----------------------------------------------------------------- support */

export function HelpSupport() {
  return (
    <HelpSection
      index="09"
      eyebrow="Support"
      title="Still need help?"
      description="The answers above cover the rules. For anything about your own account, talk to a human."
    >
      <div className="grid gap-4 md:grid-cols-3">
        {HELP_CHANNELS.map((channel) => (
          <div key={channel.id} className="cosmic-card flex flex-col rounded-[1.25rem] p-6">
            <LifeBuoy className="size-4 text-primary/80" aria-hidden="true" />
            <h3 className="mt-4 text-sm font-semibold text-white">{channel.label}</h3>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {channel.meta}
            </p>
            <p className="mt-3 flex-1 text-xs leading-relaxed text-muted-foreground">{channel.body}</p>
            {channel.href ? (
              <a
                href={channel.href}
                className="mt-5 inline-flex h-10 items-center justify-center rounded-full border border-border px-5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                {channel.cta}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('pft:support-open'))}
                className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-xs font-bold uppercase tracking-[0.12em] text-primary-foreground transition-[filter] hover:brightness-110"
              >
                {channel.cta}
              </button>
            )}
          </div>
        ))}
      </div>
    </HelpSection>
  )
}
