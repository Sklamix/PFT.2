'use client'

import { CheckCircle2, ClipboardCopy, UserCheck, UserMinus, XCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { SupportAgentPanel } from '@/components/admin/support-agent-panel'
import type { SupportBrief } from '@/lib/support/brief'
import { initials } from '@/lib/support/desk'
import { cn } from '@/lib/utils'

export type ContextTicket = {
  publicId: string
  subject: string
  category: string
  status: string
  priority: string
  createdAt: string
  trader: { name: string | null; email: string; kycStatus: string }
  assignedTo: { id: string; name: string; email: string } | null
}

const KYC_STYLE: Record<string, string> = {
  APPROVED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  PENDING: 'border-warning/30 bg-warning/10 text-warning',
  REJECTED: 'border-danger/30 bg-danger/10 text-danger',
  NOT_STARTED: 'border-border bg-secondary/60 text-muted-foreground',
}

const KYC_LABEL: Record<string, string> = {
  APPROVED: 'KYC approved',
  PENDING: 'KYC pending',
  REJECTED: 'KYC rejected',
  NOT_STARTED: 'KYC not started',
}

const STATUS_LABEL: Record<string, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_USER: 'Waiting on trader',
  WAITING_FOR_STAFF: 'Needs reply',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
}

function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/**
 * Right-hand context: who the trader is, what the ticket is, and the agent
 * panel. Deliberately read-mostly — the actions that change the ticket live in
 * the thread header so an agent never has to hunt for them in two places.
 */
export function TicketContext({
  ticket,
  brief,
  onInsertReply,
  canAssign,
  onAssignMe,
  onUnassign,
  busy,
}: {
  ticket: ContextTicket | null
  brief: SupportBrief | null
  onInsertReply: (text: string) => void
  canAssign: boolean
  onAssignMe: () => void
  onUnassign: () => void
  busy: boolean
}) {
  if (!ticket) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-border bg-card/60 p-8 text-center">
        <p className="text-sm text-foreground">No ticket selected</p>
        <p className="mt-1 text-xs text-muted-foreground">Trader details and the agent panel appear here.</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-col gap-2.5 overflow-y-auto overscroll-contain pr-0.5">
      <section className="rounded-2xl border border-border bg-card/80 p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 font-mono text-[11px] font-semibold text-primary">
            {initials(ticket.trader.name, ticket.trader.email)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{ticket.trader.name || 'Unnamed trader'}</p>
            <p className="truncate font-mono text-[10px] text-muted-foreground">{ticket.trader.email}</p>
          </div>
        </div>
        <span
          className={cn(
            'mt-2.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide',
            KYC_STYLE[ticket.trader.kycStatus] ?? KYC_STYLE.NOT_STARTED,
          )}
        >
          {ticket.trader.kycStatus === 'APPROVED' ? <CheckCircle2 className="size-3" aria-hidden="true" /> : null}
          {ticket.trader.kycStatus === 'REJECTED' ? <XCircle className="size-3" aria-hidden="true" /> : null}
          {KYC_LABEL[ticket.trader.kycStatus] ?? ticket.trader.kycStatus}
        </span>
      </section>

      <section className="rounded-2xl border border-border bg-card/80 p-3">
        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">Ticket</p>
        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
          <div>
            <dt className="text-muted-foreground">Reference</dt>
            <dd className="mt-0.5 flex items-center gap-1 font-mono text-foreground">
              {ticket.publicId}
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(ticket.publicId).catch(() => undefined)}
                aria-label="Copy ticket reference"
                className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <ClipboardCopy className="size-3" />
              </button>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="mt-0.5 text-foreground">{STATUS_LABEL[ticket.status] ?? ticket.status}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Category</dt>
            <dd className="mt-0.5 font-mono text-foreground">{ticket.category}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Priority</dt>
            <dd className="mt-0.5 font-mono text-foreground">{ticket.priority}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-muted-foreground">Opened</dt>
            <dd className="mt-0.5 text-foreground">{formatDate(ticket.createdAt)}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-muted-foreground">Assignee</dt>
            <dd className="mt-0.5 text-foreground">{ticket.assignedTo ? ticket.assignedTo.name || ticket.assignedTo.email : 'Unassigned'}</dd>
          </div>
        </dl>

        {canAssign ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Button variant="outline" size="xs" className="h-7 gap-1" disabled={busy} onClick={onAssignMe}>
              <UserCheck className="size-3.5" /> Assign to me
            </Button>
            <Button variant="ghost" size="xs" className="h-7 gap-1" disabled={busy || !ticket.assignedTo} onClick={onUnassign}>
              <UserMinus className="size-3.5" /> Unassign
            </Button>
          </div>
        ) : null}
      </section>

      <SupportAgentPanel ticketId={ticket.publicId} brief={brief} onInsertReply={onInsertReply} />
    </div>
  )
}
