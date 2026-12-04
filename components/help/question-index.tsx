'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { HELP_QUESTIONS, HELP_TOPICS, type HelpQuestion, type HelpTopicId } from '@/lib/help/faq-content'
import { cn } from '@/lib/utils'

type Props = {
  query: string
  onQueryChange: (value: string) => void
  topic: HelpTopicId | null
  onTopicChange: (topic: HelpTopicId | null) => void
}

function matches(question: HelpQuestion, needle: string) {
  if (!needle) return true
  return `${question.question} ${question.answer} ${question.points?.join(' ') ?? ''} ${question.keywords ?? ''}`
    .toLowerCase()
    .includes(needle)
}

export function QuestionIndex({ query, onQueryChange, topic, onTopicChange }: Props) {
  const [open, setOpen] = useState<string[]>([])
  const needle = query.trim().toLowerCase()

  const visible = useMemo(
    () =>
      HELP_QUESTIONS.filter(
        (question) => matches(question, needle) && (!topic || question.topic === topic),
      ),
    [needle, topic],
  )

  const counts = useMemo(() => {
    const map = new Map<HelpTopicId, number>()
    for (const question of HELP_QUESTIONS) {
      if (!matches(question, needle)) continue
      map.set(question.topic, (map.get(question.topic) ?? 0) + 1)
    }
    return map
  }, [needle])

  // Deep links such as #q-daily-loss must open the answer they point at.
  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.replace(/^#q-/, '')
      if (!id || !HELP_QUESTIONS.some((question) => question.id === id)) return
      setOpen((current) => (current.includes(id) ? current : [...current, id]))
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const toggle = (id: string) =>
    setOpen((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))

  const groups = HELP_TOPICS.map((entry) => ({
    topic: entry,
    questions: visible.filter((question) => question.topic === entry.id),
  })).filter((group) => group.questions.length > 0)

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search the answers…"
            aria-label="Search the answers"
            className="h-12 w-full rounded-full border border-border bg-card/60 pl-11 pr-11 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <div className="-mx-1 flex flex-wrap gap-1.5 px-1">
          <button
            type="button"
            onClick={() => onTopicChange(null)}
            className={cn(
              'rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors',
              topic === null
                ? 'border-primary/45 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:border-primary/30 hover:text-foreground',
            )}
          >
            All {HELP_QUESTIONS.length}
          </button>
          {HELP_TOPICS.map((entry) => {
            const count = counts.get(entry.id) ?? 0
            if (query.trim() && count === 0) return null
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onTopicChange(topic === entry.id ? null : entry.id)}
                className={cn(
                  'rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors',
                  topic === entry.id
                    ? 'border-primary/45 bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-primary/30 hover:text-foreground',
                )}
              >
                {entry.label} {count}
              </button>
            )
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="cosmic-card rounded-2xl p-8 text-center">
          <p className="text-sm text-foreground">Nothing matches “{query.trim()}”.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Try a shorter term such as “drawdown”, “payout” or “news”, or ask the support desk.
          </p>
          <button
            type="button"
            onClick={() => {
              onQueryChange('')
              onTopicChange(null)
            }}
            className="mt-5 inline-flex h-9 items-center rounded-full border border-border px-4 text-xs text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {groups.map((group) => (
            <section key={group.topic.id} id={`topic-${group.topic.id}`} aria-labelledby={`heading-${group.topic.id}`}>
              <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-3">
                <h3
                  id={`heading-${group.topic.id}`}
                  className="text-base font-semibold tracking-tight text-foreground"
                >
                  {group.topic.label}
                </h3>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {String(group.questions.length).padStart(2, '0')}
                </span>
              </div>
              <ul className="divide-y divide-border/60">
                {group.questions.map((question) => {
                  const isOpen = open.includes(question.id)
                  return (
                    <li key={question.id} id={`q-${question.id}`} className="scroll-mt-28">
                      <h4>
                        <button
                          type="button"
                          onClick={() => toggle(question.id)}
                          aria-expanded={isOpen}
                          aria-controls={`a-${question.id}`}
                          className="group flex w-full items-start justify-between gap-6 py-4 text-left"
                        >
                          <span className="text-[0.95rem] font-medium leading-snug text-slate-200 transition-colors group-hover:text-white">
                            {question.question}
                          </span>
                          <ChevronDown
                            className={cn(
                              'mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none',
                              isOpen && 'rotate-180 text-primary',
                            )}
                            aria-hidden="true"
                          />
                        </button>
                      </h4>
                      <div
                        id={`a-${question.id}`}
                        hidden={!isOpen}
                        className="pb-5 pr-8 text-sm leading-relaxed text-muted-foreground"
                      >
                        <p>{question.answer}</p>
                        {question.points ? (
                          <ul className="mt-3 flex flex-col gap-1.5">
                            {question.points.map((point) => (
                              <li key={point} className="flex gap-2">
                                <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-primary/70" />
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {question.section ? (
                          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground/60">
                            Rulebook §{question.section}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
