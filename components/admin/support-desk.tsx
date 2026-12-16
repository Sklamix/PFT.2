'use client'

import {
  Fragment,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  ArrowLeft,
  Bell,
  BellOff,
  CheckCheck,
  Inbox,
  Loader2,
  PanelRight,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { MessageBody } from '@/components/support/chat/message-body'
import { NewMessagesPill } from '@/components/support/chat/new-messages-pill'
import { TypingDots } from '@/components/support/chat/typing-dots'
import { DeskQueue } from '@/components/support/desk/ticket-queue'
import { TicketContext } from '@/components/support/desk/ticket-context'
import { NewTicketToasts } from '@/components/support/desk/new-ticket-toasts'
import { QUICK_REPLIES, fillQuickReply } from '@/components/support/desk/quick-replies'
import { useDeskAlerts } from '@/hooks/use-desk-alerts'
import { useFillHeight } from '@/hooks/use-fill-height'
import { useStickToBottom } from '@/hooks/use-stick-to-bottom'
import { useSupportPoll } from '@/hooks/use-support-poll'
import { findLatestBrief } from '@/lib/support/brief'
import { nextTicketId, type DeskView } from '@/lib/support/desk'
import { latestCreatedAt, mergeMessages } from '@/lib/support/live'
import { cn } from '@/lib/utils'

const STATUSES = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'WAITING_FOR_STAFF', 'RESOLVED', 'CLOSED'] as const
const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const

type Status = (typeof STATUSES)[number]
type Priority = (typeof PRIORITIES)[number]
type Category = 'GENERAL' | 'CHALLENGE' | 'PAYOUT' | 'KYC' | 'ACCOUNT' | 'TECHNICAL' | 'RULES'

type StaffTicket = {
  publicId: string
  subject: string
  category: Category
  status: Status
  priority: Priority
  createdAt: string
  updatedAt: string
  resolvedAt: string | null
  closedAt: string | null
  messageCount: number
  trader: { name: string | null; email: string }
  assignedTo: { id: string; name: string; email: string } | null
}

type StaffMessage = {
  id: string
  senderType: 'TRADER' | 'STAFF' | 'AI'
  body: string
  createdAt: string
  senderName: string | null
  senderEmail: string | null
  metadata: unknown
}

type StaffTicketDetail = {
  ticket: StaffTicket & { trader: { name: string | null; email: string; kycStatus: string } }
  messages: { items: StaffMessage[]; page: number; pageSize: number; total: number }
}

type EscalatedItem = {
  escalation: { publicId: string; requestedAction: string; reason: string; raisedAt: string }
  ticket: { publicId: string; subject: string; category: string; status: string; priority: string; trader: { name: string; email: string } } | null
}

type AuditItem = {
  createdAt: string
  category: string | null
  grounding: 'grounded' | 'ungrounded' | 'forbidden' | 'no_matching_rules' | null
  answer: string | null
  citations: number[]
}

const STATUS_LABEL: Record<Status, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_USER: 'Waiting on trader',
  WAITING_FOR_STAFF: 'Needs reply',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
}

const PAGE_SIZE = 25
const MESSAGE_PAGE_SIZE = 50
const QUEUE_POLL_MS = 15_000
// The watch poll follows the agent's available orders, not the whole desk.
const WATCH_URL = `/api/admin/support/tickets?view=available&pageSize=25&sort=updated`

function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatTime(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function dayLabel(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

async function api<T>(url: string, init?: RequestInit): Promise<{ status: number; data: T | { error?: string } }> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    cache: 'no-store',
  })
  return { status: response.status, data: await response.json().catch(() => ({})) }
}

function errorText(status: number, payload: { error?: string }) {
  if (status === 401) return 'Session expired — sign in again.'
  if (status === 403) return payload.error ?? 'Your role cannot perform this action.'
  if (status === 404) return 'Ticket not found.'
  if (status === 409) return payload.error ?? 'Invalid status transition.'
  if (status === 429) return payload.error ?? 'Too many requests.'
  return payload.error ?? 'Request failed. Please retry.'
}

export function SupportDesk({ role, userId }: { role: string; userId: string }) {
  const canWrite = role === 'ADMIN' || role === 'SUPPORT'
  const isAdmin = role === 'ADMIN'

  const [view, setView] = useState<DeskView>('available')
  const [query, setQuery] = useState('')
  // Deferred rather than a timer + state: typing stays responsive and the
  // queue request runs against the settled value without an extra effect.
  const debouncedQuery = useDeferredValue(query)
  const [tickets, setTickets] = useState<StaffTicket[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [watchTickets, setWatchTickets] = useState<StaffTicket[]>([])
  const [needsReplyCount, setNeedsReplyCount] = useState<number | null>(null)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<StaffTicketDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)

  const [contextOpen, setContextOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [auditOpen, setAuditOpen] = useState(false)
  const [escalationsOpen, setEscalationsOpen] = useState(false)

  const [escalated, setEscalated] = useState<EscalatedItem[] | null>(null)
  const [escalatedError, setEscalatedError] = useState<string | null>(null)
  const [escalatedLoading, setEscalatedLoading] = useState(false)

  const [auditItems, setAuditItems] = useState<AuditItem[]>([])
  const [auditError, setAuditError] = useState<string | null>(null)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditLoaded, setAuditLoaded] = useState(false)

  const searchRef = useRef<HTMLInputElement | null>(null)
  const replyRef = useRef<HTMLTextAreaElement | null>(null)
  const selectedTicketSinceRef = useRef<string | null>(null)
  const reloadDetailRef = useRef<(() => void) | null>(null)
  const quickRef = useRef<HTMLDivElement | null>(null)

  const { ref: fillRef, style: fillStyle } = useFillHeight<HTMLDivElement>({ minHeight: 460 })
  const { ref: messagesRef, unread: unreadMessages, scrollToBottom } = useStickToBottom<HTMLDivElement>(
    detail?.messages.items ?? [],
    { threshold: 96, count: detail?.messages.items.length ?? 0 },
  )
  const { alerts, unseen, dismiss, dismissAll, soundOn, toggleSound, permission } = useDeskAlerts(watchTickets)
  // A dot in the queue means "arrived while you were here", so it is derived
  // from live alerts rather than stored separately. Opening or dismissing an
  // alert removes it from both the toast stack and the queue in one step.
  const unreadIds = useMemo(() => new Set(alerts.map((alert) => alert.publicId)), [alerts])

  const loadList = useCallback(
    async (nextPage: number, nextView: DeskView, nextQuery: string) => {
      setLoading(true)
      setListError(null)
      try {
        const params = new URLSearchParams({ view: nextView, page: String(nextPage), pageSize: String(PAGE_SIZE) })
        if (nextQuery.trim()) params.set('q', nextQuery.trim())
        const { status: code, data } = await api<{ items: StaffTicket[]; total: number; page: number }>(
          `/api/admin/support/tickets?${params.toString()}`,
        )
        if (code !== 200 || !('items' in data)) {
          setListError(errorText(code, data as { error?: string }))
          return
        }
        setTickets(data.items)
        setTotal(data.total)
        setPage(data.page)
      } catch {
        setListError('Network error while loading the queue.')
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  // The loader writes the queue into state by design: it is the data source,
  // not a derived value. Re-fetch when the saved view or settled query changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadList(1, view, debouncedQuery)
  }, [loadList, view, debouncedQuery])

  // One poller feeds both the live queue and the new-ticket alerts. It always
  // asks for "needs reply" so a ticket raised while the agent is reading the
  // resolved view still produces an alert.
  useSupportPoll({
    getUrl: () => WATCH_URL,
    intervalMs: QUEUE_POLL_MS,
    hiddenIntervalMs: 30_000,
    onData: (data) => {
      const record = data as { items?: StaffTicket[]; total?: number } | null
      if (!Array.isArray(record?.items)) return
      setWatchTickets(record.items)
      if (typeof record.total === 'number') setNeedsReplyCount(record.total)
      if (view === 'available' && !debouncedQuery && page === 1) {
        setTickets(record.items)
        if (typeof record.total === 'number') setTotal(record.total)
      }
    },
  })

  const loadDetail = useCallback(async (publicId: string, messagePage = 1) => {
    setDetailLoading(true)
    setDetailError(null)
    try {
      const params = new URLSearchParams({ page: String(messagePage), pageSize: String(MESSAGE_PAGE_SIZE) })
      const { status: code, data } = await api<StaffTicketDetail>(
        `/api/admin/support/tickets/${encodeURIComponent(publicId)}?${params.toString()}`,
      )
      if (code !== 200 || !('ticket' in data)) {
        setDetailError(errorText(code, data as { error?: string }))
        setDetail(null)
        return
      }
      selectedTicketSinceRef.current = latestCreatedAt(data.messages.items)
      setDetail(data)
    } catch {
      setDetailError('Network error while loading the ticket.')
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    reloadDetailRef.current = () => {
      if (selectedId) void loadDetail(selectedId)
    }
  }, [selectedId, loadDetail])

  // Live tail of the open ticket.
  useSupportPoll({
    getUrl: () => {
      if (!selectedId) return null
      const params = new URLSearchParams({ pageSize: '50' })
      if (selectedTicketSinceRef.current) params.set('since', selectedTicketSinceRef.current)
      return `/api/admin/support/tickets/${encodeURIComponent(selectedId)}?${params.toString()}`
    },
    enabled: !!selectedId,
    intervalMs: 3_000,
    onData: (data) => {
      const record = data as {
        ticket?: StaffTicketDetail['ticket']
        messages?: { items?: StaffMessage[]; total?: number; hasMore?: boolean }
      } | null
      const incoming = record?.messages?.items
      if (!Array.isArray(incoming)) return
      if (record?.messages?.hasMore) {
        selectedTicketSinceRef.current = null
        reloadDetailRef.current?.()
        return
      }
      setDetail((current) => {
        if (!current) return null
        const merged = mergeMessages(current.messages.items, incoming)
        selectedTicketSinceRef.current = latestCreatedAt(merged)
        return {
          ticket: record?.ticket ?? current.ticket,
          messages: {
            ...current.messages,
            items: merged,
            ...(typeof record?.messages?.total === 'number' ? { total: record.messages.total } : {}),
          },
        }
      })
    },
  })

  const openTicket = useCallback(
    (publicId: string) => {
      setSelectedId(publicId)
      setDetail(null)
      setDraft('')
      setActionError(null)
      setNotice(null)
      setQuickOpen(false)
      selectedTicketSinceRef.current = null
      void loadDetail(publicId)
    },
    [loadDetail],
  )

  const patchTicket = useCallback(
    async (payload: Record<string, unknown>, label: string) => {
      if (!selectedId || busyAction) return
      setBusyAction(label)
      setActionError(null)
      setNotice(null)
      try {
        const { status: code, data } = await api(`/api/admin/support/tickets/${encodeURIComponent(selectedId)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        if (code !== 200) {
          setActionError(errorText(code, data as { error?: string }))
          return
        }
        setNotice(`${label} updated`)
        await Promise.all([loadDetail(selectedId), loadList(page, view, debouncedQuery)])
      } catch {
        setActionError('Network error. The change was not saved.')
      } finally {
        setBusyAction(null)
      }
    },
    [selectedId, busyAction, loadDetail, loadList, page, view, debouncedQuery],
  )

  /** Accept an available order; the server decides the winner if two agents race. */
  async function claimTicket(publicId: string) {
    if (busyAction) return
    setBusyAction('Accepting')
    setActionError(null)
    setNotice(null)
    try {
      const { status: code, data } = await api(
        `/api/admin/support/tickets/${encodeURIComponent(publicId)}/claim`,
        { method: 'POST' },
      )
      if (code !== 200) {
        setActionError(errorText(code, data as { error?: string }))
        return
      }
      dismiss(publicId)
      openTicket(publicId)
      setNotice('Order accepted — it is yours now')
      void loadList(page, view, debouncedQuery)
    } catch {
      setActionError('Network error. The order was not accepted.')
    } finally {
      setBusyAction(null)
    }
  }

  async function declineTicket(publicId: string) {
    if (busyAction) return
    setBusyAction('Declining')
    setActionError(null)
    setNotice(null)
    try {
      const { status: code, data } = await api(
        `/api/admin/support/tickets/${encodeURIComponent(publicId)}/decline`,
        { method: 'POST' },
      )
      if (code !== 200) {
        setActionError(errorText(code, data as { error?: string }))
        return
      }
      dismiss(publicId)
      if (selectedId === publicId) setSelectedId(null)
      setNotice('Order declined')
      void loadList(page, view, debouncedQuery)
    } catch {
      setActionError('Network error. The order was not declined.')
    } finally {
      setBusyAction(null)
    }
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedId || sending || draft.trim().length === 0) return
    setSending(true)
    setActionError(null)
    setNotice(null)
    try {
      const { status: code, data } = await api(`/api/admin/support/tickets/${encodeURIComponent(selectedId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: draft, idempotencyKey: crypto.randomUUID() }),
      })
      if (code !== 200 && code !== 201) {
        setActionError(errorText(code, data as { error?: string }))
        return
      }
      setDraft('')
      setNotice('Reply sent')
      await Promise.all([loadDetail(selectedId), loadList(page, view, debouncedQuery)])
    } catch {
      setActionError('Network error. The reply was not sent.')
    } finally {
      setSending(false)
    }
  }

  const loadEscalations = useCallback(async () => {
    setEscalatedLoading(true)
    setEscalatedError(null)
    try {
      const { status: code, data } = await api<{ items: EscalatedItem[] }>('/api/admin/support/escalations')
      if (code !== 200 || !('items' in data)) {
        setEscalatedError(errorText(code, data as { error?: string }))
        return
      }
      setEscalated(data.items)
    } catch {
      setEscalatedError('Network error while loading escalations.')
    } finally {
      setEscalatedLoading(false)
    }
  }, [])

  const loadAudit = useCallback(async () => {
    setAuditLoading(true)
    setAuditError(null)
    try {
      const { status: code, data } = await api<{ items: AuditItem[] }>('/api/admin/support/ai-audit')
      if (code !== 200 || !('items' in data)) {
        setAuditError(errorText(code, data as { error?: string }))
        return
      }
      setAuditItems(data.items)
      setAuditLoaded(true)
    } catch {
      setAuditError('Network error while loading AI answers.')
    } finally {
      setAuditLoading(false)
    }
  }, [])

  // Keyboard-first triage: j/k walk the queue, r replies, e resolves, / searches.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'j' || event.key === 'k') {
        event.preventDefault()
        const next = nextTicketId(tickets, selectedId, event.key === 'j' ? 1 : -1)
        if (next) openTicket(next)
        return
      }
      if (event.key === 'r' && selectedId && canWrite) {
        event.preventDefault()
        replyRef.current?.focus()
        return
      }
      if (event.key === 'e' && selectedId && canWrite) {
        event.preventDefault()
        void patchTicket({ status: 'RESOLVED' }, 'Status')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tickets, selectedId, canWrite, openTicket, patchTicket])

  useEffect(() => {
    if (!quickOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!quickRef.current?.contains(event.target as Node)) setQuickOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [quickOpen])

  const active = detail?.ticket ?? tickets.find((ticket) => ticket.publicId === selectedId) ?? null
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const messagePages = detail ? Math.max(1, Math.ceil(detail.messages.total / detail.messages.pageSize)) : 1
  const closed = active?.status === 'CLOSED'
  const isAssignee = Boolean(active?.assignedTo && active.assignedTo.id === userId)
  const canReply = canWrite && isAssignee
  const brief = useMemo(() => findLatestBrief(detail?.messages.items ?? []), [detail?.messages.items])

  const contextTicket = detail?.ticket ?? null

  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold tracking-tight text-foreground">Support desk</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-highlight shadow-[0_0_6px_1px_rgba(85,214,232,0.5)]" aria-hidden="true" />
            Live
          </span>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="outline"
            size="xs"
            className="h-7 gap-1.5"
            onClick={() => {
              setEscalationsOpen(true)
              if (escalated === null && !escalatedLoading) void loadEscalations()
            }}
          >
            <ShieldAlert className="size-3.5" />
            <span className="hidden sm:inline">Escalated</span>
            {escalated && escalated.length > 0 ? (
              <span className="rounded-full bg-warning/20 px-1 font-mono text-[10px] text-warning">{escalated.length}</span>
            ) : null}
          </Button>

          {isAdmin ? (
            <Button
              variant="outline"
              size="xs"
              className="h-7 gap-1.5"
              onClick={() => {
                setAuditOpen(true)
                if (!auditLoaded && !auditLoading) void loadAudit()
              }}
            >
              <Sparkles className="size-3.5" />
              <span className="hidden sm:inline">AI audit</span>
            </Button>
          ) : null}

          <div className="relative">
            <Button
              variant={unseen > 0 ? 'default' : 'outline'}
              size="xs"
              className="h-7 gap-1.5"
              aria-expanded={alertsOpen}
              onClick={() => setAlertsOpen((value) => !value)}
            >
              {soundOn ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
              <span className="font-mono tabular-nums">{unseen}</span>
            </Button>

            {alertsOpen ? (
              <>
                <button
                  type="button"
                  aria-label="Close alerts"
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setAlertsOpen(false)}
                />
                <div className="absolute right-0 z-50 mt-1 w-72 rounded-xl border border-border bg-popover p-2 shadow-2xl">
                  <div className="flex items-center justify-between gap-2 px-1 pb-2">
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">New ticket alerts</p>
                    <button
                      type="button"
                      onClick={() => void toggleSound()}
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors',
                        soundOn ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border text-muted-foreground',
                      )}
                    >
                      {soundOn ? 'Sound on' : 'Sound off'}
                    </button>
                  </div>
                  <p className="px-1 pb-2 text-[10px] leading-relaxed text-muted-foreground">
                    {permission === 'granted'
                      ? 'Browser notifications are on — they fire only when this tab is in the background.'
                      : permission === 'denied'
                        ? 'Browser notifications are blocked in the browser settings. In-app toasts still work.'
                        : permission === 'unsupported'
                          ? 'This browser does not support system notifications. In-app toasts still work.'
                          : 'Turn sound on to also request browser notifications.'}
                  </p>
                  {alerts.length === 0 ? (
                    <p className="rounded-lg bg-secondary/40 px-2 py-3 text-center text-[11px] text-muted-foreground">
                      No new tickets since you opened the desk.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {alerts.map((alert) => (
                        <li key={alert.publicId}>
                          <button
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false)
                              openTicket(alert.publicId)
                            }}
                            className="w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-secondary/60"
                          >
                            <span className="block truncate text-xs font-medium text-foreground">{alert.subject}</span>
                            <span className="block truncate text-[10px] text-muted-foreground">{alert.trader}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {alerts.length > 0 ? (
                    <Button variant="ghost" size="xs" className="mt-1 w-full" onClick={dismissAll}>
                      <CheckCheck className="size-3.5" /> Mark all as seen
                    </Button>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>

          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => void loadList(page, view, debouncedQuery)}
            disabled={loading}
            aria-label="Refresh queue"
          >
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          </Button>
        </div>
      </header>

      <div
        ref={fillRef}
        style={fillStyle}
        className="grid min-h-0 gap-3 lg:grid-cols-[336px_minmax(0,1fr)] xl:grid-cols-[336px_minmax(0,1fr)_320px]"
      >
        <DeskQueue
          tickets={tickets}
          selectedId={selectedId}
          onSelect={openTicket}
          loading={loading}
          error={listError}
          onRetry={() => void loadList(page, view, debouncedQuery)}
          view={view}
          onView={(next) => {
            setView(next)
            setPage(1)
          }}
          needsReplyCount={needsReplyCount}
          query={query}
          onQuery={setQuery}
          searchRef={searchRef}
          unreadIds={unreadIds}
          page={page}
          totalPages={totalPages}
          onPrev={() => void loadList(page - 1, view, debouncedQuery)}
          onNext={() => void loadList(page + 1, view, debouncedQuery)}
        />

        <section
          aria-label="Conversation"
          className={cn(
            'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card/80 shadow-[inset_0_1px_0_rgba(231,237,255,0.04)]',
            selectedId ? 'flex' : 'hidden lg:flex',
          )}
        >
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
              <span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-secondary/40">
                <Inbox className="size-5 text-muted-foreground" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-medium text-foreground">Pick a ticket to start</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
                <kbd className="rounded border border-border px-1 font-mono text-[10px]">j</kbd> /{' '}
                <kbd className="rounded border border-border px-1 font-mono text-[10px]">k</kbd> move through the queue,{' '}
                <kbd className="rounded border border-border px-1 font-mono text-[10px]">/</kbd> searches.
              </p>
            </div>
          ) : (
            <>
              <header className="border-b border-border/70 px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setSelectedId(null)} aria-label="Back to queue">
                    <ArrowLeft />
                  </Button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{active?.subject ?? 'Ticket'}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[10px] text-muted-foreground">
                      <span>{active?.publicId}</span>
                      <span className="text-muted-foreground/40">·</span>
                      <span className="uppercase">{active?.category}</span>
                      <span className="text-muted-foreground/40">·</span>
                      <span>opened {active ? formatDate(active.createdAt) : '—'}</span>
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                    {active ? STATUS_LABEL[active.status] : '—'}
                  </span>
                  <Button variant="ghost" size="icon-sm" className="xl:hidden" onClick={() => setContextOpen(true)} aria-label="Ticket details">
                    <PanelRight />
                  </Button>
                </div>

                {canWrite && active && !active.assignedTo ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-warning/25 bg-warning/[0.06] px-2 py-1.5">
                    <span className="min-w-0 flex-1 text-[11px] text-muted-foreground">
                      Available order — accept it to become the only agent who can reply to this trader.
                    </span>
                    <Button
                      variant="default"
                      size="xs"
                      className="h-7 gap-1"
                      disabled={busyAction !== null}
                      onClick={() => void claimTicket(active.publicId)}
                    >
                      <CheckCheck className="size-3.5" /> Accept
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="h-7"
                      disabled={busyAction !== null}
                      onClick={() => void declineTicket(active.publicId)}
                    >
                      Decline
                    </Button>
                  </div>
                ) : null}

                {canReply && active ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <label className="sr-only" htmlFor="ticket-status">
                      Status
                    </label>
                    <select
                      id="ticket-status"
                      value={active?.status ?? ''}
                      disabled={!detail || busyAction !== null}
                      onChange={(event) => void patchTicket({ status: event.target.value }, 'Status')}
                      className="h-7 rounded-lg border border-input bg-background/60 px-1.5 font-mono text-[11px] text-foreground outline-none focus-visible:border-ring"
                    >
                      {active ? <option value={active.status}>{STATUS_LABEL[active.status]}</option> : null}
                      {STATUSES.filter((value) => value !== active?.status).map((value) => (
                        <option key={value} value={value}>
                          {STATUS_LABEL[value]}
                        </option>
                      ))}
                    </select>

                    <label className="sr-only" htmlFor="ticket-priority">
                      Priority
                    </label>
                    <select
                      id="ticket-priority"
                      value={active?.priority ?? ''}
                      disabled={!detail || busyAction !== null}
                      onChange={(event) => void patchTicket({ priority: event.target.value }, 'Priority')}
                      className="h-7 rounded-lg border border-input bg-background/60 px-1.5 font-mono text-[11px] text-foreground outline-none focus-visible:border-ring"
                    >
                      {active ? <option value={active.priority}>{active.priority}</option> : null}
                      {PRIORITIES.filter((value) => value !== active?.priority).map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>

                    <div className="ml-auto flex items-center gap-1">
                      {active && active.status !== 'RESOLVED' && active.status !== 'CLOSED' ? (
                        <Button
                          variant="outline"
                          size="xs"
                          className="h-7 gap-1"
                          disabled={busyAction !== null}
                          onClick={() => void patchTicket({ status: 'RESOLVED' }, 'Status')}
                        >
                          <CheckCheck className="size-3.5" /> Resolve
                        </Button>
                      ) : null}
                      {active && (active.status === 'RESOLVED' || active.status === 'CLOSED') ? (
                        <Button
                          variant="outline"
                          size="xs"
                          className="h-7 gap-1"
                          disabled={busyAction !== null}
                          onClick={() => void patchTicket({ status: 'OPEN' }, 'Status')}
                        >
                          Reopen
                        </Button>
                      ) : null}
                      {busyAction ? <span className="font-mono text-[10px] text-muted-foreground">{busyAction}…</span> : null}
                    </div>
                  </div>
                ) : canWrite && active?.assignedTo ? (
                  <p className="mt-2 rounded-lg border border-warning/20 bg-warning/[0.06] px-2 py-1 text-[10px] text-warning">
                    Assigned to {active.assignedTo.name || active.assignedTo.email} — read-only for you. Only the assignee can communicate with this trader.
                  </p>
                ) : !canWrite ? (
                  <p className="mt-2 rounded-lg border border-warning/20 bg-warning/[0.06] px-2 py-1 text-[10px] text-warning">
                    Read-only role: you can read tickets but not reply or change them.
                  </p>
                ) : null}
              </header>

              <div className="relative min-h-0 flex-1">
                <div ref={messagesRef} className="h-full overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
                  {detailLoading && !detail ? (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" /> Loading conversation…
                    </p>
                  ) : detailError ? (
                    <div className="text-xs text-danger">
                      <p>{detailError}</p>
                      <Button variant="outline" size="sm" className="mt-2" onClick={() => selectedId && void loadDetail(selectedId)}>
                        Retry
                      </Button>
                    </div>
                  ) : detail ? (
                    <>
                      {detail.messages.page > 1 ? (
                        <div className="mb-3 text-center">
                          <Button variant="ghost" size="xs" disabled={detailLoading} onClick={() => selectedId && void loadDetail(selectedId, detail.messages.page - 1)}>
                            Load older messages
                          </Button>
                        </div>
                      ) : null}

                      <ul className="flex flex-col gap-2.5">
                        {detail.messages.items.map((message, index) => {
                          const previous = index > 0 ? detail.messages.items[index - 1] : null
                          const showDay = !previous || dayLabel(previous.createdAt) !== dayLabel(message.createdAt)
                          const staff = message.senderType === 'STAFF'
                          const ai = message.senderType === 'AI'
                          return (
                            <Fragment key={message.id}>
                              {showDay ? (
                                <li className="my-1 flex items-center gap-2" aria-hidden="true">
                                  <span className="h-px flex-1 bg-border/60" />
                                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground/70">
                                    {dayLabel(message.createdAt)}
                                  </span>
                                  <span className="h-px flex-1 bg-border/60" />
                                </li>
                              ) : null}
                              <li className={cn('flex', staff ? 'justify-end' : 'justify-start')}>
                                <div
                                  className={cn(
                                    'max-w-[88%] rounded-2xl border px-3 py-2 sm:max-w-[74%]',
                                    staff
                                      ? 'rounded-br-md border-primary/25 bg-primary/[0.09]'
                                      : ai
                                        ? 'rounded-bl-md border-highlight/30 bg-highlight/[0.06]'
                                        : 'rounded-bl-md border-border bg-secondary/40',
                                  )}
                                >
                                  <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                                    {staff
                                      ? `${message.senderName ?? 'Staff'} · PFT`
                                      : ai
                                        ? 'PFT Assistant'
                                        : detail.ticket.trader.name || detail.ticket.trader.email}
                                  </p>
                                  <MessageBody text={message.body} tone={staff ? 'staff' : ai ? 'ai' : 'neutral'} />
                                  <p className="mt-1 font-mono text-[9px] text-muted-foreground/70">{formatTime(message.createdAt)}</p>
                                </div>
                              </li>
                            </Fragment>
                          )
                        })}
                      </ul>

                      {detail.messages.page < messagePages ? (
                        <div className="mt-3 text-center">
                          <Button variant="ghost" size="xs" disabled={detailLoading} onClick={() => selectedId && void loadDetail(selectedId, detail.messages.page + 1)}>
                            Load newer messages
                          </Button>
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
                <NewMessagesPill count={unreadMessages} onClick={() => scrollToBottom('smooth')} />
              </div>

              <div className="border-t border-border/70 p-2.5">
                {actionError ? (
                  <p role="alert" className="mb-2 flex items-start gap-1.5 rounded-lg border border-danger/25 bg-danger/[0.07] px-2 py-1.5 text-[11px] text-danger">
                    <X className="mt-px size-3 shrink-0" /> {actionError}
                  </p>
                ) : null}
                {notice ? (
                  <p role="status" className="mb-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.07] px-2 py-1.5 text-[11px] text-emerald-300">
                    {notice}
                  </p>
                ) : null}

                {canReply ? (
                  <form onSubmit={(event) => void sendReply(event)}>
                    <div className="rounded-xl border border-input bg-background/50 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
                      <label className="block">
                        <span className="sr-only">Reply</span>
                        <textarea
                          ref={replyRef}
                          value={draft}
                          onChange={(event) => setDraft(event.target.value)}
                          rows={2}
                          maxLength={5000}
                          placeholder={closed ? 'Reopen the ticket before replying.' : 'Write a reply…  (Enter sends, Shift+Enter breaks the line)'}
                          disabled={sending || closed}
                          className="block max-h-48 min-h-[54px] w-full resize-y bg-transparent px-3 pt-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 disabled:opacity-60"
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' && !event.shiftKey) {
                              event.preventDefault()
                              event.currentTarget.form?.requestSubmit()
                            }
                          }}
                        />
                      </label>
                      <div className="flex items-center gap-1 border-t border-border/60 px-1.5 py-1">
                        <div className="relative" ref={quickRef}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            className="h-7 gap-1 text-muted-foreground"
                            aria-expanded={quickOpen}
                            disabled={closed}
                            onClick={() => setQuickOpen((value) => !value)}
                          >
                            <Sparkles className="size-3.5" /> Quick reply
                          </Button>
                          {quickOpen ? (
                            <div className="absolute bottom-full left-0 z-50 mb-1 w-72 rounded-xl border border-border bg-popover p-1 shadow-2xl">
                              <p className="px-2 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                                Canned replies
                              </p>
                              <ul className="max-h-64 overflow-y-auto">
                                {QUICK_REPLIES.map((reply) => (
                                  <li key={reply.id}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const text = fillQuickReply(reply.body, detail?.ticket.trader.name)
                                        setDraft((current) => (current.trim() ? `${current.trim()}\n\n${text}` : text))
                                        setQuickOpen(false)
                                        replyRef.current?.focus()
                                      }}
                                      className="w-full rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-secondary/70"
                                    >
                                      {reply.label}
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                        <span className="ml-auto font-mono text-[10px] tabular-nums text-muted-foreground/60">
                          {draft.length > 0 ? `${draft.length} / 5000` : '⌘↵ to send'}
                        </span>
                        <Button type="submit" size="sm" className="h-7 gap-1.5" disabled={sending || draft.trim().length === 0 || closed}>
                          {sending ? (
                            <>
                              <TypingDots /> Sending…
                            </>
                          ) : (
                            <>
                              <Send className="size-3.5" /> Send
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : null}
              </div>
            </>
          )}
        </section>

        <aside className="hidden min-h-0 xl:block" aria-label="Trader context">
          <TicketContext
            ticket={contextTicket}
            brief={brief}
            canAssign={canWrite && (isAdmin || !contextTicket?.assignedTo || contextTicket.assignedTo.id === userId)}
            busy={busyAction !== null}
            onInsertReply={(text) => {
              setDraft((current) => (current.trim() ? `${current.trim()}\n\n${text}` : text))
              replyRef.current?.focus()
            }}
            onAssignMe={() => void patchTicket({ assignedToId: userId }, 'Assignee')}
            onUnassign={() => void patchTicket({ assignedToId: null }, 'Assignee')}
          />
        </aside>
      </div>

      <NewTicketToasts
        alerts={alerts}
        onOpen={(publicId) => {
          dismiss(publicId)
          openTicket(publicId)
        }}
        onDismiss={dismiss}
        onDismissAll={dismissAll}
      />

      <Sheet open={contextOpen} onOpenChange={setContextOpen}>
        <SheetContent side="right" className="w-[min(22rem,100vw)] overflow-y-auto border-border bg-background p-3">
          <SheetHeader className="px-0">
            <SheetTitle className="text-sm">Ticket details</SheetTitle>
            <SheetDescription className="text-xs">Trader, ticket facts and the agent panel.</SheetDescription>
          </SheetHeader>
          <TicketContext
            ticket={contextTicket}
            brief={brief}
            canAssign={canWrite && (isAdmin || !contextTicket?.assignedTo || contextTicket.assignedTo.id === userId)}
            busy={busyAction !== null}
            onInsertReply={(text) => {
              setDraft((current) => (current.trim() ? `${current.trim()}\n\n${text}` : text))
              setContextOpen(false)
              replyRef.current?.focus()
            }}
            onAssignMe={() => void patchTicket({ assignedToId: userId }, 'Assignee')}
            onUnassign={() => void patchTicket({ assignedToId: null }, 'Assignee')}
          />
        </SheetContent>
      </Sheet>

      <Sheet open={escalationsOpen} onOpenChange={setEscalationsOpen}>
        <SheetContent side="right" className="w-[min(26rem,100vw)] overflow-y-auto border-border bg-background p-3">
          <SheetHeader className="px-0">
            <SheetTitle className="text-sm">Escalations</SheetTitle>
            <SheetDescription className="text-xs">Tickets where the assistant asked for a human decision.</SheetDescription>
          </SheetHeader>
          {escalatedLoading ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading…
            </p>
          ) : escalatedError ? (
            <div className="text-xs text-danger">
              <p>{escalatedError}</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => void loadEscalations()}>
                Retry
              </Button>
            </div>
          ) : !escalated || escalated.length === 0 ? (
            <p className="rounded-lg border border-border bg-secondary/30 px-3 py-6 text-center text-xs text-muted-foreground">
              No active escalations.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {escalated.map((item) => (
                <li key={item.escalation.publicId}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!item.ticket) return
                      setEscalationsOpen(false)
                      openTicket(item.ticket.publicId)
                    }}
                    className="w-full rounded-xl border border-border bg-card px-3 py-2 text-left transition-colors hover:border-warning/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                        {item.ticket?.subject ?? item.escalation.publicId}
                      </span>
                      <span className="shrink-0 rounded-full border border-warning/30 bg-warning/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-warning">
                        {item.escalation.requestedAction}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{item.escalation.reason}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/70">
                      {item.ticket ? `${item.ticket.trader.email} · ` : ''}
                      raised {formatTime(item.escalation.raisedAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={auditOpen} onOpenChange={setAuditOpen}>
        <SheetContent side="right" className="w-[min(28rem,100vw)] overflow-y-auto border-border bg-background p-3">
          <SheetHeader className="px-0">
            <SheetTitle className="text-sm">AI answers · last 24h</SheetTitle>
            <SheetDescription className="text-xs">
              Requests that reached the AI chat, including answers that were blocked or downgraded.
            </SheetDescription>
          </SheetHeader>
          {auditLoading && auditItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : auditError ? (
            <div className="text-xs text-danger">
              <p>{auditError}</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => void loadAudit()}>
                Retry
              </Button>
            </div>
          ) : auditLoaded && auditItems.length === 0 ? (
            <p className="rounded-lg border border-border bg-secondary/30 px-3 py-6 text-center text-xs text-muted-foreground">
              No AI answers in the last 24 hours.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {auditItems.map((item, index) => (
                <li key={`${item.createdAt}-${index}`} className="rounded-xl border border-border bg-card px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                      {formatTime(item.createdAt)} · {item.category}
                    </span>
                    <span className="shrink-0 font-mono text-[9px] uppercase text-warning">{item.grounding}</span>
                  </div>
                  {item.answer ? (
                    <div className="mt-1">
                      <MessageBody text={item.answer} tone="neutral" />
                    </div>
                  ) : (
                    <p className="mt-1 text-[11px] text-muted-foreground">No answer stored (downgraded).</p>
                  )}
                  {item.citations.length > 0 ? (
                    <p className="mt-1 font-mono text-[9px] text-muted-foreground">{item.citations.map((c) => `§${c}`).join(', ')}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
