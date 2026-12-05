'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { PipelineCard, PipelineReport, PipelineStageId } from '@/lib/admin/pipeline'

const WINDOWS = [7, 30, 90]

const STEPS: { id: PipelineStageId; short: string }[] = [
  { id: 'created', short: 'Created' },
  { id: 'invoice', short: 'Invoice' },
  { id: 'paid', short: 'Paid' },
  { id: 'provisioned', short: 'Provisioned' },
  { id: 'credentials', short: 'Delivered' },
]

function stalledLabel(hours: number): string | null {
  if (hours < 24) return null
  const days = Math.floor(hours / 24)
  return days >= 1 ? `${days}d` : `${hours}h`
}

function StageBar({ stage }: { stage: PipelineStageId }) {
  const lost = stage === 'lost'
  const currentIndex = lost ? -1 : STEPS.findIndex((step) => step.id === stage)

  return (
    <div className="mt-3">
      <div className="flex items-center gap-1" aria-hidden="true">
        {STEPS.map((step, index) => {
          const reached = !lost && index <= currentIndex
          return (
            <span
              key={step.id}
              className={cn(
                'h-1 flex-1 rounded-full',
                reached ? 'bg-primary' : 'bg-muted',
                lost && 'bg-destructive/40',
              )}
            />
          )
        })}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
        <span className={lost ? 'text-destructive' : undefined}>{lost ? 'Closed' : STEPS[0].short}</span>
        <span className={!lost && currentIndex === STEPS.length - 1 ? 'text-highlight' : undefined}>
          {STEPS[STEPS.length - 1].short}
        </span>
      </div>
    </div>
  )
}

function Card({ card }: { card: PipelineCard }) {
  const stalled = card.stage === 'credentials' ? null : stalledLabel(card.stalledHours)
  const paid = card.status === 'PAID'
  const isLost = card.stage === 'lost'

  return (
    <article
      className={cn(
        'flex flex-col rounded-xl border bg-card p-4',
        isLost ? 'border-destructive/30' : paid ? 'border-highlight/30' : 'border-border',
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
            ${card.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}
            <span className="ml-1 text-[10px] font-normal uppercase tracking-wider text-muted-foreground">{card.currency}</span>
          </p>
          <p className="truncate font-mono text-[10px] text-muted-foreground">{card.providerOrderId}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className={cn(
              'rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide',
              isLost
                ? 'border-destructive/40 text-destructive'
                : paid
                  ? 'border-highlight/40 text-highlight'
                  : 'border-amber-500/40 text-amber-500',
            )}
          >
            {card.status}
          </span>
          {stalled ? (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-500">
              <AlertTriangle className="size-3" aria-hidden="true" /> stalled {stalled}
            </span>
          ) : null}
        </div>
      </header>

      <div className="mt-3 border-t border-border/60 pt-3">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-foreground">
          {card.customer.name}
          {card.customer.abuseFlagged ? <ShieldAlert className="size-3.5 text-destructive" aria-label="Fraud status" /> : null}
        </p>
        <p className="truncate text-xs text-muted-foreground">{card.customer.email}</p>
        <p className="mt-0.5 text-[10px] text-muted-foreground">
          registered {new Date(card.customer.registeredAt).toLocaleDateString('en-GB')} ·{' '}
          {card.customer.ordersCount} order{card.customer.ordersCount === 1 ? '' : 's'}
          {card.customer.riskFlagged ? ' · risk review' : ''}
        </p>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
        <div>
          <dt className="text-muted-foreground">Product</dt>
          <dd className="text-foreground">
            {card.product.planSize ? `$${card.product.planSize.toLocaleString('en-US')}` : '—'}
            {card.product.evaluation ? ` · ${card.product.evaluation}` : ''}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Drawdown</dt>
          <dd className="text-foreground">{card.product.drawdown ?? '—'}{card.product.frozenBackup ? ' · backup' : ''}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Country</dt>
          <dd className="text-foreground">{card.product.country ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Promo</dt>
          <dd className="font-mono text-foreground">{card.product.promo ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Invoice email</dt>
          <dd className="font-mono text-foreground">{card.delivery.invoiceEmail ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Credentials</dt>
          <dd className="font-mono text-foreground">{card.delivery.credentialsEmail ?? '—'}</dd>
        </div>
      </dl>

      {card.delivery.accountDisplayId ? (
        <p className="mt-2 font-mono text-[10px] text-muted-foreground">account {card.delivery.accountDisplayId}</p>
      ) : null}
      {card.delivery.invoiceEmailError ? (
        <p className="mt-1 line-clamp-2 text-[10px] text-destructive">{card.delivery.invoiceEmailError}</p>
      ) : null}
      {card.delivery.credentialsEmailError ? (
        <p className="mt-1 line-clamp-2 text-[10px] text-destructive">{card.delivery.credentialsEmailError}</p>
      ) : null}

      <StageBar stage={card.stage} />

      <footer className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          {new Date(card.createdAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
        </span>
        {card.delivery.paymentUrl && card.status === 'PENDING' ? (
          <a
            href={card.delivery.paymentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
          >
            Invoice <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        ) : null}
      </footer>
    </article>
  )
}

export function PipelinePanel({
  report,
  days,
  onDaysChange,
  onRefresh,
}: {
  report: PipelineReport | null
  days: number
  onDaysChange: (days: number) => void
  onRefresh: () => void
}) {
  const [stage, setStage] = useState<PipelineStageId | 'all'>('all')

  const cards = useMemo(
    () => (report?.cards ?? []).filter((card) => stage === 'all' || card.stage === stage),
    [report, stage],
  )

  if (!report) {
    return <p className="text-sm text-muted-foreground">Loading pipeline…</p>
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Sales pipeline</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Every order as a card, with the stage it stopped at and the customer behind it.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {WINDOWS.map((window) => (
            <button
              key={window}
              type="button"
              onClick={() => onDaysChange(window)}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs',
                days === window ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted-foreground',
              )}
            >
              {window}d
            </button>
          ))}
          <Button size="sm" variant="outline" onClick={onRefresh}>
            <RefreshCw className="size-3.5" aria-hidden="true" /> Refresh
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStage('all')}
          className={cn(
            'rounded-full border px-3 py-1 text-xs',
            stage === 'all' ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted-foreground',
          )}
        >
          All {report.cards.length}
        </button>
        {report.byStage.map((item) => (
          <button
            key={item.stage}
            type="button"
            onClick={() => setStage(item.stage)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs',
              stage === item.stage ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted-foreground',
            )}
          >
            {item.label} {item.count}
          </button>
        ))}
      </div>

      {cards.length === 0 ? (
        <p className="mt-6 rounded-lg border border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No orders in this window.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <Card key={card.id} card={card} />
          ))}
        </div>
      )}
    </section>
  )
}
