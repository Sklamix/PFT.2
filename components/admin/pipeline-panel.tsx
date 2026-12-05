'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { STAGE_ORDER, type PipelineCard, type PipelineReport, type PipelineStageId } from '@/lib/admin/pipeline'

const WINDOWS = [7, 30, 90]

type SortKey = 'stage' | 'created' | 'amount' | 'stalled'
type Sort = { key: SortKey; direction: 'asc' | 'desc' }

/** `lost` sits after every real step so closed orders never lead the follow-up list. */
function stageRank(stage: PipelineStageId): number {
  const index = STAGE_ORDER.indexOf(stage)
  return index === -1 ? STAGE_ORDER.length : index
}

function stageClass(stage: PipelineStageId): string {
  if (stage === 'lost') return 'border-destructive/40 text-destructive'
  if (stage === 'credentials') return 'border-highlight/40 text-highlight'
  if (stage === 'paid' || stage === 'provisioned') return 'border-primary/40 text-primary'
  return 'border-amber-500/40 text-amber-500'
}

function SortHead({
  label,
  column,
  sort,
  onSort,
  className,
}: {
  label: string
  column: SortKey
  sort: Sort
  onSort: (key: SortKey) => void
  className?: string
}) {
  const active = sort.key === column
  return (
    <TableHead className={className}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn('inline-flex items-center gap-1 hover:text-foreground', active && 'text-foreground')}
      >
        {label}
        {active ? (
          sort.direction === 'asc' ? (
            <ArrowUp className="size-3" aria-hidden="true" />
          ) : (
            <ArrowDown className="size-3" aria-hidden="true" />
          )
        ) : null}
      </button>
    </TableHead>
  )
}

function DeliveryCell({ card }: { card: PipelineCard }) {
  const delivery = card.delivery
  return (
    <div className="flex flex-col gap-0.5 font-mono text-[10px]">
      <span className={delivery.invoiceEmail === 'SENT' ? 'text-highlight' : 'text-muted-foreground'}>
        INV {delivery.invoiceEmail ?? '—'}
      </span>
      <span className={delivery.credentialsEmail === 'SENT' ? 'text-highlight' : 'text-muted-foreground'}>
        CRED {delivery.credentialsEmail ?? '—'}
      </span>
      {delivery.accountDisplayId ? <span className="text-primary">{delivery.accountDisplayId}</span> : null}
      {delivery.invoiceEmailError || delivery.credentialsEmailError ? (
        <span className="text-destructive" title={delivery.invoiceEmailError ?? delivery.credentialsEmailError ?? ''}>
          error
        </span>
      ) : null}
    </div>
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
  const [sort, setSort] = useState<Sort>({ key: 'stage', direction: 'asc' })

  const cards = useMemo(() => {
    const filtered = (report?.cards ?? []).filter((card) => stage === 'all' || card.stage === stage)
    const direction = sort.direction === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      switch (sort.key) {
        case 'amount':
          return (a.amount - b.amount) * direction
        case 'created':
          return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * direction
        case 'stalled':
          return (a.stalledHours - b.stalledHours) * direction
        case 'stage': {
          const rank = (stageRank(a.stage) - stageRank(b.stage)) * direction
          // Within one step, the longest-stalled order goes first.
          return rank !== 0 ? rank : b.stalledHours - a.stalledHours
        }
      }
    })
  }, [report, stage, sort])

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'stage' ? 'asc' : 'desc' },
    )
  }

  if (!report) {
    return <p className="text-sm text-muted-foreground">Loading pipeline…</p>
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Sales pipeline</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            One row per order, sorted by the step the customer stopped at.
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
        {[...STAGE_ORDER, 'lost' as const].map((step) => {
          const item = report.byStage.find((entry) => entry.stage === step)
          return (
            <button
              key={step}
              type="button"
              onClick={() => setStage(step)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs',
                stage === step ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted-foreground',
              )}
            >
              {item?.label ?? step} {item?.count ?? 0}
            </button>
          )
        })}
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
        <Table>
          <TableHeader className="bg-secondary/50">
            <TableRow>
              <SortHead label="Step" column="stage" sort={sort} onSort={toggleSort} className="w-36" />
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Product</TableHead>
              <SortHead label="Amount" column="amount" sort={sort} onSort={toggleSort} className="text-right" />
              <TableHead>Delivery</TableHead>
              <SortHead label="Stalled" column="stalled" sort={sort} onSort={toggleSort} />
              <SortHead label="Created" column="created" sort={sort} onSort={toggleSort} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {cards.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  No orders in this window.
                </TableCell>
              </TableRow>
            ) : (
              cards.map((card) => (
                <TableRow key={card.id} className="text-xs">
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide',
                          stageClass(card.stage),
                        )}
                      >
                        {card.stageLabel}
                      </span>
                      {card.stage !== 'lost' && card.stage !== 'created' ? (
                        <span className="font-mono text-[9px] text-muted-foreground">
                          step {stageRank(card.stage) + 1}/{STAGE_ORDER.length}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="font-mono text-[11px] text-foreground">{card.providerOrderId}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">{card.status}</p>
                  </TableCell>
                  <TableCell>
                    <p className="flex items-center gap-1 font-medium text-foreground">
                      <span className="max-w-[180px] truncate">{card.customer.name}</span>
                      {card.customer.abuseFlagged ? (
                        <ShieldAlert className="size-3.5 text-destructive" aria-label="Fraud status" />
                      ) : null}
                    </p>
                    <p className="max-w-[220px] truncate text-[11px] text-muted-foreground">{card.customer.email}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {card.customer.ordersCount} order{card.customer.ordersCount === 1 ? '' : 's'}
                      {card.customer.riskFlagged ? ' · risk' : ''}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-foreground">
                      {card.product.planSize ? `$${card.product.planSize.toLocaleString('en-US')}` : '—'}
                      {card.product.evaluation ? ` · ${card.product.evaluation}` : ''}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {card.product.drawdown ?? '—'}
                      {card.product.frozenBackup ? ' · backup' : ''}
                      {card.product.country ? ` · ${card.product.country}` : ''}
                    </p>
                    {card.product.promo ? (
                      <p className="font-mono text-[10px] text-muted-foreground">{card.product.promo}</p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-foreground">
                    ${card.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell>
                    <DeliveryCell card={card} />
                  </TableCell>
                  <TableCell>
                    {card.stalledHours >= 24 && card.stage !== 'credentials' ? (
                      <span className="inline-flex items-center gap-1 text-amber-500">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        {Math.floor(card.stalledHours / 24)}d
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(card.createdAt).toLocaleDateString('en-GB')}
                    </p>
                    {card.delivery.paymentUrl && card.status === 'PENDING' ? (
                      <a
                        href={card.delivery.paymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline"
                      >
                        Invoice <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
