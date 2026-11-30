'use client'

import { Inbox, Loader2, RefreshCw, Search, X } from 'lucide-react'
import type { RefObject } from 'react'

import { Button } from '@/components/ui/button'
import { DESK_VIEWS, DESK_VIEW_LABEL, ageLabel, initials, type DeskView } from '@/lib/support/desk'
import { cn } from '@/lib/utils'

export type QueueTicket = {
  publicId: string
  subject: string
  category: string
  status: string
  priority: string
  createdAt: string
  updatedAt: string
  messageCount: number
  trader: { name: string | null; email: string }
  assignedTo: { id: string; name: string; email: string } | null
}

const PRIORITY_DOT: Record<string, string> = {
  URGENT: 'bg-danger shadow-[0_0_8px_1px_rgba(244,63,94,0.55)]',
  HIGH: 'bg-warning shadow-[0_0_8px_1px_rgba(245,158,11,0.45)]',
  NORMAL: 'bg-primary/60',
  LOW: 'bg-muted-foreground/40',
}

const STATUS_CHIP: Record<string, string> = {
  OPEN: 'border-primary/30 bg-primary/10 text-primary',
  IN_PROGRESS: 'border-highlight/30 bg-highlight/10 text-highlight',
  WAITING_FOR_USER: 'border-warning/30 bg-warning/10 text-warning',
  WAITING_FOR_STAFF: 'border-primary/25 bg-primary/[0.07] text-primary',
  RESOLVED: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  CLOSED: 'border-border bg-secondary/60 text-muted-foreground',
}

const STATUS_TEXT: Record<string, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_USER: 'Waiting on trader',
  WAITING_FOR_STAFF: 'Needs reply',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
}

export function DeskQueue({
  tickets,
  selectedId,
  onSelect,
  loading,
  error,
  onRetry,
  view,
  onView,
  needsReplyCount,
  query,
  onQuery,
  searchRef,
  unreadIds,
  page,
  totalPages,
  onPrev,
  onNext,
}: {
  tickets: QueueTicket[]
  selectedId: string | null
  onSelect: (publicId: string) => void
  loading: boolean
  error: string | null
  onRetry: () => void
  view: DeskView
  onView: (view: DeskView) => void
  needsReplyCount: number | null
  query: string
  onQuery: (value: string) => void
  searchRef: RefObject<HTMLInputElement | null>
  unreadIds: ReadonlySet<string>
  page: number
  totalPages: number
  onPrev: () => void
  onNext: () => void
}) {
  return (
    <section
      aria-label="Ticket queue"
      className={cn(
        'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card/80 shadow-[inset_0_1px_0_rgba(231,237,255,0.04)]',
        selectedId ? 'hidden lg:flex' : 'flex',
      )}
    >
      <div className="border-b border-border/70 px-3 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Queue
          </h2>
          <span className="rounded-full border border-border bg-secondary/60 px-1.5 font-mono text-[10px] tabular-nums text-muted-foreground">
            {tickets.length}
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            className="ml-auto"
            onClick={onRetry}
            disabled={loading}
            aria-label="Refresh queue"
          >
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          </Button>
        </div>

        <div className="-mx-1 mt-2 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {DESK_VIEWS.map((item) => {
            const active = view === item
            return (
              <button
                key={item}
                type="button"
                onClick={() => onView(item)}
                aria-pressed={active}
                className={cn(
                  'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'border-primary/40 bg-primary/15 text-primary'
                    : 'border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                )}
              >
                {DESK_VIEW_LABEL[item]}
                {item === 'needs_reply' && needsReplyCount !== null && needsReplyCount > 0 ? (
                  <span className="ml-1.5 rounded-full bg-primary/20 px-1 font-mono text-[10px] tabular-nums text-primary">
                    {needsReplyCount}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        <div className="relative mt-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search subject, trader, ID…"
            aria-label="Search tickets"
            className="h-8 w-full rounded-lg border border-input bg-background/60 pr-8 pl-8 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-border px-1 font-mono text-[9px] text-muted-foreground/70">
              /
            </kbd>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
        {loading && tickets.length === 0 ? (
          <div className="space-y-1 p-2" aria-busy="true" aria-label="Loading queue">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-14 animate-skeleton rounded-xl border border-border/60 bg-secondary/20" aria-hidden="true" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4 text-xs text-danger">
            <p>{error}</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
              Retry
            </Button>
          </div>
        ) : tickets.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <Inbox className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="mt-2 text-xs text-muted-foreground">
              {query ? 'No ticket matches this search.' : view === 'needs_reply' ? 'Queue is clear. Nothing is waiting for a reply.' : 'No tickets in this view.'}
            </p>
          </div>
        ) : (
          <ul className="p-1.5">
            {tickets.map((ticket) => {
              const selected = selectedId === ticket.publicId
              const isNew = unreadIds.has(ticket.publicId)
              return (
                <li key={ticket.publicId}>
                  <button
                    type="button"
                    onClick={() => onSelect(ticket.publicId)}
                    aria-current={selected ? 'true' : undefined}
                    className={cn(
                      'group relative flex w-full items-start gap-2.5 rounded-xl px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
                      selected ? 'bg-primary/[0.09]' : 'hover:bg-secondary/50',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute inset-y-2 left-0 w-[2px] rounded-full bg-primary transition-opacity',
                        selected ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <span className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 font-mono text-[10px] font-semibold text-primary">
                      {initials(ticket.trader.name, ticket.trader.email)}
                      {isNew ? (
                        <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full border border-card bg-highlight" aria-label="New" />
                      ) : null}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span
                          className={cn(
                            'min-w-0 flex-1 truncate text-[13px] leading-5',
                            isNew ? 'font-semibold text-foreground' : 'font-medium text-foreground/90',
                          )}
                        >
                          {ticket.subject}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                          {ageLabel(ticket.updatedAt)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span className={cn('size-1.5 shrink-0 rounded-full', PRIORITY_DOT[ticket.priority] ?? PRIORITY_DOT.NORMAL)} aria-hidden="true" />
                        <span className="truncate">{ticket.trader.name || ticket.trader.email}</span>
                        <span className="text-muted-foreground/50">·</span>
                        <span className="shrink-0 font-mono text-[10px] uppercase tracking-wide">{ticket.category}</span>
                      </span>
                    </span>

                    <span className="mt-0.5 flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={cn(
                          'rounded-full border px-1.5 py-px font-mono text-[9px] uppercase tracking-wide',
                          STATUS_CHIP[ticket.status] ?? STATUS_CHIP.CLOSED,
                        )}
                      >
                        {STATUS_TEXT[ticket.status] ?? ticket.status}
                      </span>
                      {ticket.assignedTo ? (
                        <span className="font-mono text-[9px] text-muted-foreground/70">{initials(ticket.assignedTo.name, ticket.assignedTo.email)}</span>
                      ) : null}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border/70 px-2 py-1.5 text-[10px] text-muted-foreground">
        <Button variant="ghost" size="xs" disabled={page <= 1 || loading} onClick={onPrev}>
          Previous
        </Button>
        <span className="font-mono tabular-nums">
          {page} / {totalPages}
        </span>
        <Button variant="ghost" size="xs" disabled={page >= totalPages || loading} onClick={onNext}>
          Next
        </Button>
      </div>
    </section>
  )
}
