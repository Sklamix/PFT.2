'use client'

import { ArrowUpRight, BellRing, X } from 'lucide-react'

import type { DeskAlert } from '@/hooks/use-desk-alerts'
import { cn } from '@/lib/utils'

/**
 * Toast stack for tickets that arrived while the desk was open.
 *
 * Rendered in the bottom-right corner, above the panels, so a new ticket never
 * shifts the queue the agent is reading. Each toast is a real button target:
 * clicking the body opens the ticket, the ✕ dismisses it.
 */
export function NewTicketToasts({
  alerts,
  onOpen,
  onDismiss,
  onDismissAll,
}: {
  alerts: DeskAlert[]
  onOpen: (publicId: string) => void
  onDismiss: (publicId: string) => void
  onDismissAll: () => void
}) {
  if (alerts.length === 0) return null

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-[80] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {alerts.length > 1 ? (
        <button
          type="button"
          onClick={onDismissAll}
          className="pointer-events-auto self-end rounded-full border border-border bg-card/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground backdrop-blur transition-colors hover:text-foreground"
        >
          Dismiss all
        </button>
      ) : null}

      {alerts.map((alert) => (
        <div
          key={alert.publicId}
          className={cn(
            'pointer-events-auto animate-step-in overflow-hidden rounded-xl border border-primary/30 bg-card/95 shadow-[0_24px_60px_-24px_rgba(67,136,255,0.7)] backdrop-blur-xl',
          )}
        >
          <div className="flex items-start gap-2.5 p-3">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <BellRing className="size-3.5" aria-hidden="true" />
            </span>
            <button type="button" onClick={() => onOpen(alert.publicId)} className="min-w-0 flex-1 text-left">
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-primary">New ticket</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-foreground">{alert.subject}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{alert.trader}</p>
            </button>
            <button
              type="button"
              onClick={() => onDismiss(alert.publicId)}
              aria-label={`Dismiss alert for ${alert.subject}`}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpen(alert.publicId)}
            className="flex w-full items-center justify-between border-t border-primary/15 bg-primary/[0.06] px-3 py-1.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
          >
            Open ticket
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}
