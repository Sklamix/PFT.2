import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, FileText } from 'lucide-react'

import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import {
  RULEBOOK,
  RULEBOOK_EFFECTIVE,
  RULEBOOK_VERSION,
  type RuleBlock,
} from '@/lib/rules/public-rulebook'

export const metadata: Metadata = {
  title: 'Evaluation Rules — Professional Funded Trader',
  description: `The PFT evaluation rulebook in full: profit targets, daily loss, drawdown, minimum trading days, inactivity, news windows, overnight holding, consistency, payouts, fees, breaches and KYC. Version ${RULEBOOK_VERSION}, effective ${RULEBOOK_EFFECTIVE}.`,
  alternates: { canonical: '/rules' },
  openGraph: {
    title: 'PFT Evaluation Rules',
    description: 'Every limit, every trigger, every consequence — the rulebook in full.',
    type: 'article',
  },
}

function Block({ block }: { block: RuleBlock }) {
  if (block.kind === 'p') {
    return <p className="mt-4 text-[15px] leading-relaxed text-slate-300">{block.text}</p>
  }

  if (block.kind === 'note') {
    return (
      <p className="mt-4 rounded-xl border border-primary/25 bg-primary/[0.06] px-4 py-3 text-[14px] leading-relaxed text-slate-200">
        {block.text}
      </p>
    )
  }

  if (block.kind === 'list') {
    return (
      <ul className="mt-4 flex flex-col gap-2">
        {block.items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[15px] leading-relaxed text-slate-300">
            <span aria-hidden="true" className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-primary/70" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-white/[0.04]">
            {block.head.map((cell) => (
              <th
                key={cell}
                scope="col"
                className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row.join('|')} className="border-t border-white/5">
              {row.map((cell, index) => (
                <td
                  key={`${row[0]}-${index}`}
                  className={
                    index === 0
                      ? 'px-3 py-2.5 align-top text-slate-400'
                      : 'px-3 py-2.5 align-top font-mono tabular-nums text-slate-200'
                  }
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function RulesPage() {
  return (
    <>
      <SiteHeader />

      {/* Sticky rule identity — the version and the effective date travel with the reader,
          the same way a specification page keeps its title and buy action in view. */}
      <div className="sticky top-16 z-30 border-b border-white/10 bg-background/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-slate-400">
            <FileText className="size-3.5 text-primary" aria-hidden="true" />
            Rulebook {RULEBOOK_VERSION}
            <span className="hidden text-slate-600 sm:inline">·</span>
            <span className="hidden sm:inline">Effective {RULEBOOK_EFFECTIVE}</span>
          </p>
          <Link
            href="/#challenges"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition hover:border-primary hover:bg-primary/20"
          >
            Start challenge
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <main className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-[radial-gradient(ellipse_at_50%_-30%,rgba(37,99,235,0.16),transparent_60%)]" />

        <article className="relative mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
          <header>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">
              Evaluation rules
            </p>
            <h1 className="mt-4 text-balance text-[clamp(2rem,3.4vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-white">
              The rulebook, in full.
            </h1>
            <p className="mt-5 max-w-2xl text-pretty text-[15px] leading-relaxed text-slate-400">
              These are the rules that decide whether an evaluation passes and whether a payout is released. Every
              answer in the Help Center cites a clause on this page. Where a rule has a number, the number is here —
              not in a summary of it.
            </p>
            <p className="mt-3 font-mono text-xs text-slate-500">
              Version {RULEBOOK_VERSION} · effective {RULEBOOK_EFFECTIVE} · {RULEBOOK.length} clauses
            </p>
          </header>

          <nav aria-label="Rulebook contents" className="mt-10 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">Contents</p>
            <ol className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {RULEBOOK.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="group flex gap-2 text-[13px] leading-snug text-slate-400 transition hover:text-white"
                  >
                    <span className="w-5 shrink-0 font-mono text-slate-600 group-hover:text-primary">
                      {section.number}
                    </span>
                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="mt-12 flex flex-col gap-12">
            {RULEBOOK.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-32">
                <h2 className="flex items-baseline gap-3 text-xl font-semibold tracking-[-0.01em] text-white sm:text-2xl">
                  <span className="font-mono text-sm text-primary">{section.number}</span>
                  {section.title}
                </h2>
                <div>
                  {section.blocks.map((block, index) => (
                    <Block key={`${section.id}-${index}`} block={block} />
                  ))}
                </div>
              </section>
            ))}
          </div>

          <footer className="mt-16 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h2 className="text-base font-semibold text-white">What happens when these rules change</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              The rulebook carries a version and an effective date, shown at the top of this page. Risk, security and
              compliance rules can change with immediate effect after notice by email or on this site. Commercial
              terms — the fee, the split, the payout schedule — apply as they stood when your account was bought.
              Material changes are announced the same way.
            </p>
            <p className="mt-4 text-sm text-slate-400">
              The binding contract is the{' '}
              <Link href="/legal/terms" className="text-primary underline-offset-4 hover:underline">
                Terms of Service
              </Link>
              ; these rules are what the Terms refer to as the Evaluation Rules. Questions about a specific clause can
              go to{' '}
              <a
                href="mailto:support@professionalfundedtrader.com"
                className="text-primary underline-offset-4 hover:underline"
              >
                support@professionalfundedtrader.com
              </a>{' '}
              or to the{' '}
              <Link href="/help" className="text-primary underline-offset-4 hover:underline">
                Help Center
              </Link>
              .
            </p>
          </footer>
        </article>
      </main>

      <SiteFooter />
    </>
  )
}
