import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, Layers, Snowflake, Zap } from 'lucide-react'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { CHALLENGES } from '@/lib/challenges'

export const metadata: Metadata = {
  title: 'Evaluations — Professional Funded Trader',
  description:
    'Three ways into PFT: the 1-Step Challenge, the 2-Step Evaluation and the Frozen Backup reserve account. Full rules, worked examples and pricing links.',
  alternates: { canonical: '/challenges' },
}

const CARDS = [
  {
    href: '/challenges/one-step',
    eyebrow: 'Evaluation 01',
    title: '1-Step Challenge',
    body: `One ${CHALLENGES['one-step'].phase1Target}% target, ${CHALLENGES['one-step'].dailyDrawdown}% daily loss and a ${CHALLENGES['one-step'].overallDrawdown}% trailing floor. Three trading days, no deadline.`,
    icon: Zap,
  },
  {
    href: '/challenges/two-step',
    eyebrow: 'Evaluation 02',
    title: '2-Step Evaluation',
    body: `${CHALLENGES['two-step'].phase1Target}% then ${CHALLENGES['two-step'].phase2Target}%, 3% or 5% daily loss and a ${CHALLENGES['two-step'].overallDrawdown}% floor. Four days per phase.`,
    icon: Layers,
  },
  {
    href: '/challenges/frozen-backup',
    eyebrow: 'New category',
    title: 'Frozen Backup',
    body: 'A second account, held in reserve at +50% of the fee, that activates only if your primary breaches before passing.',
    icon: Snowflake,
  },
] as const

export default function ChallengesIndexPage() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-[70svh] border-b border-white/10 bg-background">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-primary">Product line / PFT</p>
          <h1 className="mt-4 max-w-3xl text-balance text-[clamp(2.2rem,5vw,4rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-white">
            Three ways in. The rules are published before you pay.
          </h1>
          <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-slate-300">
            Each page explains one product in full: every limit, a worked numerical example, the pass sequence and the
            questions people ask before buying. No summary of a summary.
          </p>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {CARDS.map((card) => {
              const Icon = card.icon
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group flex flex-col rounded-2xl border border-white/10 bg-card/60 p-6 transition hover:border-primary/50 hover:bg-primary/[0.04]"
                >
                  <Icon className="size-5 text-primary" aria-hidden="true" />
                  <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">{card.eyebrow}</p>
                  <p className="mt-2 flex items-center justify-between gap-2 text-xl font-semibold text-white">
                    {card.title}
                    <ArrowUpRight className="size-4 text-slate-500 transition group-hover:text-primary" aria-hidden="true" />
                  </p>
                  <p className="mt-3 text-[14px] leading-relaxed text-slate-400">{card.body}</p>
                </Link>
              )
            })}
          </div>
          <div className="mt-10 flex flex-wrap gap-4 text-[13px]">
            <Link href="/compare" className="text-primary hover:underline">
              Compare every row →
            </Link>
            <Link href="/rules" className="text-slate-300 hover:text-white">
              Read the full rulebook →
            </Link>
            <Link href="/#challenges" className="text-slate-300 hover:text-white">
              Pick an account size →
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
