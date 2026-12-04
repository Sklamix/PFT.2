'use client'

import { useState } from 'react'
import { ArrowDown, Search } from 'lucide-react'
import { HELP_QUESTIONS, HELP_STATS, HELP_TOPICS, type HelpTopicId } from '@/lib/help/faq-content'
import { QuestionIndex } from '@/components/help/question-index'
import {
  HelpAddons,
  HelpConduct,
  HelpKnowledge,
  HelpModels,
  HelpOnboarding,
  HelpRewards,
  HelpSupport,
  HelpToolkit,
} from '@/components/help/help-sections'

const POPULAR = ['drawdown', 'payout', 'news window', 'reset', 'KYC', 'overnight'] as const

export function HelpHub() {
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<HelpTopicId | null>(null)

  const goToQuestions = () => {
    document.getElementById('questions')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const searchFor = (term: string) => {
    setQuery(term)
    setTopic(null)
    // Let the filtered list render before scrolling to it.
    window.requestAnimationFrame(goToQuestions)
  }

  return (
    <main>
      {/* ------------------------------------------------------------- hero */}
      <section className="relative overflow-hidden border-b border-white/5 pt-16 pb-14 sm:pt-20 sm:pb-16">
        <div className="pointer-events-none absolute inset-0 nebula-atmosphere" />
        <div className="pointer-events-none absolute inset-0 cosmic-stars" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/40 to-transparent" />

        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">
            PFT Help Center
          </p>
          <h1 className="mt-6 text-balance text-[clamp(2.25rem,5vw,4rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-white">
            How can we help you today?
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
            Every answer here is a restatement of the evaluation rulebook — not marketing copy. Search it,
            or read it topic by topic.
          </p>

          <form
            className="mx-auto mt-8 max-w-2xl"
            onSubmit={(event) => {
              event.preventDefault()
              goToQuestions()
            }}
          >
            <div className="cosmic-card flex items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search answers, rules, payouts…"
                aria-label="Search the help center"
                className="h-11 w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
              />
              <button
                type="submit"
                aria-label="Search"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-[filter] hover:brightness-110 sm:px-5"
              >
                <span className="hidden sm:inline">Search</span>
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
            <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/60">
              Popular
            </span>
            {POPULAR.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => searchFor(term)}
                className="rounded-full border border-border/80 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                {term}
              </button>
            ))}
          </div>

          <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
            {HELP_STATS.answers} answers · {HELP_STATS.topics} topics · rulebook {HELP_STATS.version} ·
            effective {HELP_STATS.effective}
          </p>
        </div>
      </section>

      <HelpOnboarding />
      <HelpModels />
      <HelpAddons />
      <HelpToolkit />
      <HelpRewards />
      <HelpConduct />
      <HelpKnowledge />

      {/* ---------------------------------------------------------- questions */}
      <section id="questions" className="relative border-b border-white/5 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-primary">08 — Answers</p>
            <h2 className="mt-3 text-[clamp(1.75rem,2.6vw,2.75rem)] font-semibold leading-tight tracking-[-0.03em] text-white">
              All questions
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {HELP_QUESTIONS.length} answers, grouped by the part of the product they govern. Each one names
              the rulebook clause it comes from.
            </p>
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-[16rem_1fr] lg:gap-14">
            <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                Topics
              </p>
              <ul className="mt-3 hidden flex-col gap-1 lg:flex">
                {HELP_TOPICS.map((entry, index) => (
                  <li key={entry.id}>
                    <a
                      href={`#topic-${entry.id}`}
                      className="flex items-baseline gap-3 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
                    >
                      <span className="font-mono text-[9px] text-muted-foreground/50">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {entry.label}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-xl border border-border/70 bg-card/30 p-4">
                <p className="text-xs font-medium text-white">Still stuck?</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  The support desk answers account-specific questions in chat.
                </p>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('pft:support-open'))}
                  className="mt-3 inline-flex h-8 items-center rounded-full border border-primary/40 bg-primary/10 px-3.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/20"
                >
                  Open support
                </button>
              </div>
            </aside>

            <QuestionIndex
              query={query}
              onQueryChange={setQuery}
              topic={topic}
              onTopicChange={setTopic}
            />
          </div>
        </div>
      </section>

      <HelpSupport />
    </main>
  )
}
