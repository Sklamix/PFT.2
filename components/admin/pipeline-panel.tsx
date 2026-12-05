'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, ExternalLink, LayoutGrid, List, RefreshCw, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { STAGE_ORDER, type PipelineCard, type PipelineReport, type PipelineStageId } from '@/lib/admin/pipeline'

const WINDOWS = [7, 30, 90]
const COLUMNS: PipelineStageId[] = [...STAGE_ORDER, 'lost']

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

function columnClass(stage: PipelineStageId): string {
  if (stage === 'lost') return 'bg-destructive/5'
  if (stage === 'credentials') return 'bg-highlight/5'
  return 'bg-secondary/25'
}

type ScrollInfo = { left: number; width: number; client: number }

/**
 * Dedicated horizontal control in the empty band above the columns.
 *
 * A long column captures the wheel for its own vertical scroll, so wheeling the
 * board itself is not a reliable way to reach the columns on the right. This
 * strip always scrolls the board sideways: wheel, drag the thumb, or click the
 * track.
 */
function ScrollStrip({
  info,
  onScrollTo,
  onWheelDelta,
}: {
  info: ScrollInfo
  onScrollTo: (left: number) => void
  onWheelDelta: (delta: number) => void
}) {
  const stripRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      onWheelDelta(event.deltaY)
    }
    strip.addEventListener('wheel', onWheel, { passive: false })
    return () => strip.removeEventListener('wheel', onWheel)
  }, [onWheelDelta])

  const max = Math.max(1, info.width - info.client)
  const thumbWidth = Math.min(100, Math.max(8, (info.client / Math.max(info.width, 1)) * 100))
  const thumbLeft = (info.left / max) * (100 - thumbWidth)

  function moveTo(clientX: number) {
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    onScrollTo(ratio * Math.max(0, info.width - info.client))
  }

  return (
    <div
      ref={stripRef}
      className="hidden min-w-[160px] flex-1 cursor-grab select-none px-3 lg:block"
      title="Mouse wheel, drag or click here to scroll the columns sideways"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        setDragging(true)
        moveTo(event.clientX)
      }}
      onPointerMove={(event) => {
        if (dragging) moveTo(event.clientX)
      }}
      onPointerUp={(event) => {
        setDragging(false)
        event.currentTarget.releasePointerCapture(event.pointerId)
      }}
    >
      <div ref={trackRef} className="relative h-2 rounded-full bg-muted">
        <div
          className="absolute top-0 h-2 rounded-full bg-primary shadow-[0_0_12px_-2px_rgba(59,130,246,0.9)]"
          style={{ left: `${thumbLeft}%`, width: `${thumbWidth}%` }}
        />
      </div>
      <p className="mt-1.5 text-center font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
        scroll ← →
      </p>
    </div>
  )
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

/** Compact order card used inside a pipeline column. */
function BoardCard({ card }: { card: PipelineCard }) {
  const stalled = card.stalledHours >= 24 && card.stage !== 'credentials'
  return (
    <article className="rounded-lg border border-border bg-card p-3 shadow-sm transition hover:border-primary/40">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
          ${card.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}
          {card.product.planSize ? (
            <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">
              ${card.product.planSize.toLocaleString('en-US')} · {card.product.evaluation ?? '—'}
            </span>
          ) : null}
        </p>
        <span className={cn('rounded-full border px-1.5 py-0.5 font-mono text-[9px] uppercase', stageClass(card.stage))}>
          {card.status}
        </span>
      </div>

      <p className="mt-2 flex items-center gap-1 truncate text-xs font-medium text-foreground">
        <span className="truncate">{card.customer.name}</span>
        {card.customer.abuseFlagged ? <ShieldAlert className="size-3 shrink-0 text-destructive" aria-label="Fraud status" /> : null}
      </p>
      <p className="truncate font-mono text-[10px] text-muted-foreground">{card.customer.email}</p>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
        <span>{card.delivery.invoiceEmail ? `inv ${card.delivery.invoiceEmail.toLowerCase()}` : 'inv —'}</span>
        <span>{card.delivery.credentialsEmail ? `cred ${card.delivery.credentialsEmail.toLowerCase()}` : 'cred —'}</span>
        {card.product.country ? <span>{card.product.country}</span> : null}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          {new Date(card.createdAt).toLocaleDateString('en-GB')}
        </span>
        <div className="flex items-center gap-2">
          {stalled ? (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-500">
              <AlertTriangle className="size-3" aria-hidden="true" />
              {Math.floor(card.stalledHours / 24)}d
            </span>
          ) : null}
          {card.delivery.paymentUrl && card.status === 'PENDING' ? (
            <a
              href={card.delivery.paymentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[10px] text-primary hover:underline"
              title="Open invoice"
            >
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  )
}

function Board({
  cards,
  byStage,
  boardRef,
}: {
  cards: PipelineCard[]
  byStage: PipelineReport['byStage']
  boardRef: RefObject<HTMLDivElement | null>
}) {
  // Wheel over a column scrolls that column vertically; everywhere else on the
  // board (headers, gaps, empty columns) it scrolls the whole board sideways.
  // A native non-passive listener is needed because preventDefault() cannot be
  // called from a passive React wheel handler.
  useEffect(() => {
    const board = boardRef.current
    if (!board) return
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      const target = event.target as HTMLElement | null
      const column = target?.closest<HTMLElement>('[data-pipeline-column]') ?? null
      if (column) {
        const canScroll = column.scrollHeight > column.clientHeight + 1
        const atTop = column.scrollTop <= 0
        const atBottom = column.scrollTop + column.clientHeight >= column.scrollHeight - 1
        if (canScroll && ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom))) return
      }
      event.preventDefault()
      board.scrollLeft += event.deltaY
    }
    board.addEventListener('wheel', onWheel, { passive: false })
    return () => board.removeEventListener('wheel', onWheel)
  }, [boardRef])

  return (
    <div
      ref={boardRef}
      className="mt-4 flex h-[min(72vh,780px)] min-h-[420px] gap-3 overflow-x-auto overflow-y-hidden pb-3"
    >
      {COLUMNS.map((step) => {
        const label = byStage.find((entry) => entry.stage === step)?.label ?? step
        const inColumn = cards.filter((card) => card.stage === step)
        return (
          <section
            key={step}
            className={cn(
              'flex h-full w-[280px] shrink-0 flex-col rounded-xl border border-border p-2',
              columnClass(step),
            )}
          >
            <header className="mb-2 flex shrink-0 items-center justify-between gap-2 px-1">
              <h3 className={cn('text-[11px] font-semibold uppercase tracking-wide', stageClass(step))}>{label}</h3>
              <span className="rounded-full bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">
                {inColumn.length}
              </span>
            </header>
            <div
              data-pipeline-column
              className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain pr-1"
            >
              {inColumn.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-[11px] text-muted-foreground">
                  Empty
                </p>
              ) : (
                inColumn.map((card) => <BoardCard key={card.id} card={card} />)
              )}
            </div>
          </section>
        )
      })}
    </div>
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

function TableView({
  cards,
  sort,
  onSort,
}: {
  cards: PipelineCard[]
  sort: Sort
  onSort: (key: SortKey) => void
}) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
      <Table>
        <TableHeader className="bg-secondary/50">
          <TableRow>
            <SortHead label="Step" column="stage" sort={sort} onSort={onSort} className="w-36" />
            <TableHead>Order</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Product</TableHead>
            <SortHead label="Amount" column="amount" sort={sort} onSort={onSort} className="text-right" />
            <TableHead>Delivery</TableHead>
            <SortHead label="Stalled" column="stalled" sort={sort} onSort={onSort} />
            <SortHead label="Created" column="created" sort={sort} onSort={onSort} />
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
  const [view, setView] = useState<'board' | 'table'>('board')
  const [stage, setStage] = useState<PipelineStageId | 'all'>('all')
  const [sort, setSort] = useState<Sort>({ key: 'stage', direction: 'asc' })
  const boardRef = useRef<HTMLDivElement>(null)
  const [scrollInfo, setScrollInfo] = useState<ScrollInfo>({ left: 0, width: 0, client: 0 })

  useEffect(() => {
    const element = boardRef.current
    if (!element) return
    const update = () =>
      setScrollInfo({ left: element.scrollLeft, width: element.scrollWidth, client: element.clientWidth })
    update()
    element.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => {
      element.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [view])

  // The strip owns the interaction, the panel owns the DOM ref. Keeping the
  // mutation here also keeps the ref out of the strip's props.
  const scrollBoardTo = useCallback((left: number) => {
    const element = boardRef.current
    if (element) element.scrollLeft = left
  }, [])
  const scrollBoardBy = useCallback((delta: number) => {
    const element = boardRef.current
    if (element) element.scrollLeft += delta
  }, [])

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
            Orders grouped by the step the customer stopped at — longest-stalled first.
          </p>
        </div>
        {view === 'board' ? (
          <ScrollStrip info={scrollInfo} onScrollTo={scrollBoardTo} onWheelDelta={scrollBoardBy} />
        ) : null}
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border p-0.5">
            <button
              type="button"
              onClick={() => setView('board')}
              aria-pressed={view === 'board'}
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs',
                view === 'board' ? 'bg-primary/15 text-primary' : 'text-muted-foreground',
              )}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" /> Board
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              aria-pressed={view === 'table'}
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs',
                view === 'table' ? 'bg-primary/15 text-primary' : 'text-muted-foreground',
              )}
            >
              <List className="size-3.5" aria-hidden="true" /> Table
            </button>
          </div>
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

      {view === 'board' ? (
        <Board cards={cards} byStage={report.byStage} boardRef={boardRef} />
      ) : (
        <>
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
            {COLUMNS.map((step) => {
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
          <TableView cards={cards} sort={sort} onSort={toggleSort} />
        </>
      )}
    </section>
  )
}
