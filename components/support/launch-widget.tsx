'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { cn } from '@/lib/utils'
import {
  BookOpen,
  Bot,
  ChevronLeft,
  ExternalLink,
  Home,
  Loader2,
  MessageCircle,
  MessageSquare,
  Send,
  ThumbsDown,
  ThumbsUp,
  UserRound,
  X,
} from 'lucide-react'

type Tab = 'home' | 'ask' | 'faqs' | 'messages'
type Turn = { role: 'user' | 'bot'; content: string; cites?: string[] }

export function toApiTurn(turn: Turn): { role: 'user' | 'assistant'; content: string } {
  return { role: turn.role === 'user' ? 'user' : 'assistant', content: turn.content }
}
type Faq = { id: string; category: string; question: string; intent: string; answer: string | null; cites: { section: number; contains: string }[] }
type Ticket = { publicId: string; subject: string; status: string; updatedAt?: string }

const COPY = {
  uk: {
    greeting: 'Вітаємо 👋\nЧим допомогти?',
    ask: 'Напишіть запитання…',
    popular: 'ПОПУЛЯРНЕ',
    faq: 'FAQs',
    faqHint: 'Перевірені відповіді',
    messages: 'Messages',
    messagesHint: 'Ваші звернення',
    common: 'ЧАСТО ПИТАЮТЬ',
    talk: 'Поговорити з людиною',
    signin: 'Увійдіть, щоб відкрити звернення',
    sources: 'Джерела',
    helpful: 'Була відповідь корисною?',
    search: 'Пошук по базі знань…',
    all: 'Усі',
    back: 'Назад',
    error: 'Не вдалося отримати відповідь. Спробуйте ще раз.',
    empty: 'Нічого не знайдено — спробуйте ask a question.',
    intro: 'Я PFT Assistant. Відповідаю тільки за офіційними правилами.',
  },
  en: {
    greeting: 'Hi there 👋\nHow can we help?',
    ask: 'Ask a question…',
    popular: 'POPULAR',
    faq: 'FAQs',
    faqHint: 'Reviewed answers',
    messages: 'Messages',
    messagesHint: 'Your requests',
    common: 'FREQUENTLY ASKED',
    talk: 'Talk to a human',
    signin: 'Sign in to view your requests',
    sources: 'Sources',
    helpful: 'Was this helpful?',
    search: 'Search the knowledge base…',
    all: 'All',
    back: 'Back',
    error: 'Could not get an answer. Please try again.',
    empty: 'Nothing found — try asking a question.',
    intro: 'I am PFT Assistant. I answer only from the official rules.',
  },
} as const

const CATEGORIES = ['PAYOUT', 'RULES', 'CHALLENGE', 'KYC', 'ACCOUNT', 'TECHNICAL', 'GENERAL'] as const

function sessionId(): string {
  if (typeof window === 'undefined') return ''
  const existing = window.localStorage.getItem('pft_visitor')
  if (existing) return existing
  const fresh = crypto.randomUUID()
  window.localStorage.setItem('pft_visitor', fresh)
  return fresh
}

export function SupportLaunchWidget() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [lang, setLang] = useState<'uk' | 'en'>('en')
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [faqs, setFaqs] = useState<Faq[]>([])
  const [faqQuery, setFaqQuery] = useState('')
  const [faqCategory, setFaqCategory] = useState('')
  const [selected, setSelected] = useState<Faq | null>(null)
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [voted, setVoted] = useState(false)
  const visitor = useRef('')
  const t = COPY[lang]

  useEffect(() => {
    visitor.current = sessionId()
    const browserLang = navigator.language.toLowerCase()
    setLang(browserLang.startsWith('uk') || browserLang.startsWith('ru') ? 'uk' : 'en')
  }, [])

  // Opened from the FAQ section ("Contact support") as well as the launcher.
  useEffect(() => {
    const openWidget = () => {
      setOpen(true)
      setTab('home')
      setSelected(null)
      setError('')
    }
    window.addEventListener('pft:support-open', openWidget)
    return () => window.removeEventListener('pft:support-open', openWidget)
  }, [])

  useEffect(() => {
    if (!open || tab !== 'faqs' || faqs.length) return
    void fetch('/api/support/ai/faqs?locale=' + lang)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { items?: Faq[] } | null) => { if (data?.items) setFaqs(data.items) })
      .catch(() => undefined)
  }, [open, tab, faqs.length, lang])

  useEffect(() => {
    if (!open || tab !== 'messages' || tickets !== null) return
    void fetch('/api/support/tickets?pageSize=5')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { items?: Ticket[] } | null) => { setTickets(data?.items ?? []) })
      .catch(() => setTickets([]))
  }, [open, tab, tickets])

  async function send(event?: FormEvent, preset?: string) {
    event?.preventDefault()
    const message = (preset ?? draft).trim()
    if (!message || sending) return
    setSending(true)
    setError('')
    setDraft('')
    setTab('ask')
    setTurns((current) => [...current, { role: 'user', content: message }])
    try {
      const response = await fetch('/api/support/ai/visitor-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          sessionToken: visitor.current,
          history: turns.slice(-6).map(toApiTurn),
          idempotencyKey: crypto.randomUUID(),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error ?? t.error)
      if (typeof data.answer === 'string' && data.answer.length > 0) {
        const cites = (data.citations ?? []).map((c: { section: number }) => `[S${c.section}]`)
        setTurns((current) => [...current, { role: 'bot', content: data.answer, cites }])
      } else {
        setTurns((current) => [...current, { role: 'bot', content: '__HANDOFF__' }])
      }
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t.error)
    } finally {
      setSending(false)
    }
  }

  const filtered = faqs.filter((faq) => {
    if (faqCategory && faq.category !== faqCategory) return false
    if (!faqQuery) return true
    return (faq.question + faq.intent + faq.answer).toLowerCase().includes(faqQuery.toLowerCase())
  })

  return (
    <>
      <button
        type="button"
        aria-label={t.ask}
        onClick={() => setOpen((value) => !value)}
        className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-50 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-blue-950/40 transition-transform hover:scale-105 lg:right-5 lg:bottom-5"
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>

      <section
        aria-label="PFT support"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          'fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+9rem)] z-50 flex h-[min(640px,72vh)] w-[min(390px,calc(100vw-2rem))] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#070d1c] text-white shadow-2xl shadow-black/60 transition-all duration-300 ease-out motion-reduce:transition-none lg:right-5 lg:bottom-24',
          open
            ? 'translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-4 scale-95 opacity-0',
        )}
      >
          <header className="shrink-0 bg-[#0b1f4b] px-4 pb-5 pt-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold tracking-wide">PFT <span className="font-normal text-white/60">SUPPORT</span></span>
            </div>
            <p className="mt-4 whitespace-pre-line text-xl font-semibold leading-tight">{t.greeting}</p>
            <button
              type="button"
              onClick={() => setLang((value) => (value === 'uk' ? 'en' : 'uk'))}
              className="absolute right-4 top-14 rounded-full border border-white/20 px-2.5 py-1 text-[10px] text-white/75"
            >
              {lang === 'uk' ? 'EN' : 'UK'}
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto bg-white/[0.02] px-4 py-4">
            {tab === 'home' && (
              <div className="space-y-5">
                <form onSubmit={(event) => void send(event)} className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={t.ask}
                    aria-label={t.ask}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/40"
                  />
                  <button type="submit" disabled={sending} aria-label="Send" className="rounded-lg bg-primary p-2 disabled:opacity-50">
                    {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  </button>
                </form>

                <div>
                  <p className="mb-2 text-[10px] font-semibold tracking-widest text-white/40">{t.popular}</p>
                  <div className="flex flex-wrap gap-2">
                    {(['PAYOUT', 'RULES', 'CHALLENGE', 'KYC'] as const).map((category) => (
                      <button
                        key={category}
                        type="button"
                        onClick={() => { setFaqCategory(category); setTab('faqs') }}
                        className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/75 hover:border-primary/60 hover:text-white"
                      >
                        {category.toLowerCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <button type="button" onClick={() => setTab('faqs')} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left hover:border-primary/50">
                  <BookOpen className="size-5 text-blue-300" />
                  <span className="flex-1"><b className="block text-sm">{t.faq}</b><small className="text-white/45">{t.faqHint}</small></span>
                  <ExternalLink className="size-4 text-white/40" />
                </button>
                <button type="button" onClick={() => setTab('messages')} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left hover:border-primary/50">
                  <MessageSquare className="size-5 text-blue-300" />
                  <span className="flex-1"><b className="block text-sm">{t.messages}</b><small className="text-white/45">{t.messagesHint}</small></span>
                  <ExternalLink className="size-4 text-white/40" />
                </button>

                <div>
                  <p className="mb-1 text-[10px] font-semibold tracking-widest text-white/40">{t.common}</p>
                  {[
                    lang === 'uk' ? 'Коли буде виплата?' : 'When is my payout?',
                    lang === 'uk' ? 'Що таке hard breach?' : 'What is a hard breach?',
                    lang === 'uk' ? 'Які документи потрібні для KYC?' : 'Which documents are needed for KYC?',
                  ].map((question) => (
                    <button key={question} type="button" onClick={() => void send(undefined, question)} className="block w-full border-b border-white/5 py-2 text-left text-xs text-white/70 hover:text-blue-300">
                      ↳ {question}
                    </button>
                  ))}
                </div>
                {error && <p className="text-xs text-red-300">{error}</p>}
              </div>
            )}

            {tab === 'ask' && (
              <div className="flex h-full flex-col">
                <div className="flex-1 space-y-3">
                  <div className="rounded-2xl rounded-bl-sm bg-white/10 p-3 text-xs leading-relaxed text-white/85"><Bot className="mb-1 size-4 text-blue-300" />{t.intro}</div>
                  {turns.map((turn, index) => (
                    turn.content === '__HANDOFF__' ? (
                      <div key={index} className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs">
                        <p>{lang === 'uk' ? 'Це персональне питання. Увійдіть, щоб оператор міг допомогти.' : 'This looks personal. Sign in so an operator can help.'}</p>
                        <a href="/login" className="mt-2 inline-block rounded-lg bg-primary px-3 py-1.5 font-medium">{t.talk}</a>
                      </div>
                    ) : (
                      <div key={index} className={`max-w-[88%] rounded-2xl p-3 text-xs leading-relaxed ${turn.role === 'user' ? 'ml-auto rounded-br-sm bg-primary text-white' : 'rounded-bl-sm bg-white/10 text-white/85'}`}>
                        {turn.role === 'bot' && <Bot className="mb-1 size-4 text-blue-300" />}
                        {turn.role === 'user' && <UserRound className="mb-1 size-4 opacity-70" />}
                        <p>{turn.content}</p>
                        {turn.cites && turn.cites.length > 0 && (
                          <details className="mt-2 border-t border-white/10 pt-2">
                            <summary className="cursor-pointer text-[11px] text-blue-300">{t.sources} · {turn.cites.length}</summary>
                            <p className="mt-1 text-[11px] text-white/50">{turn.cites.join(' · ')}</p>
                          </details>
                        )}
                      </div>
                    )
                  ))}
                  {sending && <div className="rounded-2xl bg-white/10 p-3 text-xs text-white/50"><Loader2 className="mr-2 inline size-3 animate-spin" />…</div>}
                  {error && <p className="text-xs text-red-300">{error}</p>}
                </div>
                <form onSubmit={(event) => void send(event)} className="mt-3 flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                  <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={t.ask} aria-label={t.ask} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/40" />
                  <button type="submit" disabled={sending} aria-label="Send" className="rounded-lg bg-primary p-2 disabled:opacity-50"><Send className="size-4" /></button>
                </form>
              </div>
            )}

            {tab === 'faqs' && (
              selected ? (
                <div>
                  <button type="button" onClick={() => { setSelected(null); setVoted(false) }} className="mb-3 flex items-center gap-1 text-xs text-blue-300"><ChevronLeft className="size-4" />{t.back}</button>
                  <h3 className="text-base font-semibold">{selected.question}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/75">{selected.answer ?? (lang === 'uk' ? 'Відповідь доступна в чаті.' : 'Ask the assistant for this one.')}</p>
                  <p className="mt-3 inline-block rounded bg-blue-400/10 px-2 py-1 text-[11px] text-blue-300">{selected.cites.map((cite) => `[S${cite.section}]`).join(' · ')}</p>
                  <div className="mt-5 border-t border-white/10 pt-3 text-xs text-white/50">
                    {voted ? (lang === 'uk' ? 'Дякуємо!' : 'Thank you!') : (
                      <>{t.helpful} <button type="button" onClick={() => setVoted(true)} className="ml-2 rounded border border-white/15 px-2 py-1"><ThumbsUp className="inline size-3" /></button><button type="button" onClick={() => setVoted(true)} className="ml-1 rounded border border-white/15 px-2 py-1"><ThumbsDown className="inline size-3" /></button></>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <input value={faqQuery} onChange={(event) => setFaqQuery(event.target.value)} placeholder={t.search} aria-label={t.search} className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none placeholder:text-white/40" />
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setFaqCategory('')} className={`rounded-full border px-2.5 py-1 text-[11px] ${!faqCategory ? 'border-primary bg-primary/20 text-white' : 'border-white/15 text-white/60'}`}>{t.all}</button>
                    {CATEGORIES.map((category) => (
                      <button key={category} type="button" onClick={() => setFaqCategory(category)} className={`rounded-full border px-2.5 py-1 text-[11px] ${faqCategory === category ? 'border-primary bg-primary/20 text-white' : 'border-white/15 text-white/60'}`}>{category.toLowerCase()}</button>
                    ))}
                  </div>
                  <div className="mt-3 space-y-2">
                    {filtered.slice(0, 40).map((faq) => (
                      <button key={faq.id} type="button" onClick={() => setSelected(faq)} className="block w-full rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left hover:border-primary/50">
                        <b className="block text-xs">{faq.question}</b>
                        <small className="text-[10px] uppercase tracking-wide text-white/40">{faq.category}</small>
                      </button>
                    ))}
                    {!filtered.length && <p className="text-xs text-white/50">{t.empty}</p>}
                  </div>
                </div>
              )
            )}

            {tab === 'messages' && (
              <div>
                <p className="mb-3 text-[10px] font-semibold tracking-widest text-white/40">{t.messages.toUpperCase()}</p>
                {tickets?.length ? tickets.map((ticket) => (
                  <div key={ticket.publicId} className="mb-2 rounded-xl border border-white/10 p-3">
                    <div className="flex items-center gap-2"><b className="flex-1 text-xs">{ticket.subject}</b><span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">{ticket.status}</span></div>
                    <p className="mt-1 text-[10px] text-white/40">{ticket.publicId}</p>
                  </div>
                )) : (
                  <div className="rounded-xl border border-white/10 p-4 text-center">
                    <p className="text-xs text-white/60">{t.signin}</p>
                    <a href="/login" className="mt-3 inline-block rounded-lg bg-primary px-4 py-2 text-xs font-medium">{lang === 'uk' ? 'Увійти' : 'Sign in'}</a>
                  </div>
                )}
              </div>
            )}
          </div>

          <nav className="flex shrink-0 border-t border-white/10 bg-[#070d1c] px-2 py-2">
            {([['home', Home], ['ask', MessageCircle], ['faqs', BookOpen], ['messages', MessageSquare]] as const).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => { setTab(key); setSelected(null); setError('') }}
                className={`flex flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] ${tab === key ? 'bg-white/5 font-semibold text-white' : 'text-white/45 hover:text-white/80'}`}
              >
                <Icon className="size-5" />
                {key === 'home' ? 'Home' : key === 'faqs' ? 'FAQs' : key.charAt(0).toUpperCase() + key.slice(1)}
              </button>
            ))}
          </nav>
      </section>
    </>
  )
}
