'use client'

import { Filter } from 'lucide-react'

/** Mirrors the server-side funnel payload without importing Prisma types into the client bundle. */
export type FunnelSummary = {
  generatedAt: string
  windowDays: number
  since: string
  behaviour: {
    id: string
    label: string
    count: number
    stepRate: number | null
    overallRate: number | null
  }[]
  commerce: {
    id: string
    label: string
    count: number
    stepRate: number | null
    overallRate: number | null
  }[]
  internal: { orders: number; paidOrders: number; revenue: number }
  external: { orders: number; paidOrders: number; revenue: number }
  orderStatus: { status: string; count: number; amount: number }[]
  caveats: { id: string; label: string; detail: string; severity: 'warning' | 'info' }[]
}

type Stage = FunnelSummary['behaviour'][number]

const WINDOWS = [7, 30, 90]

function percent(value: number | null): string {
  // A zero denominator is not a zero conversion rate.
  return value === null ? '—' : `${value}%`
}

function StageRow({ stage, diagnostic = false }: { stage: Stage; diagnostic?: boolean }) {
  return (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className={diagnostic ? 'text-xs text-amber-500' : 'text-xs text-foreground'}>{stage.label}</span>
        <span className="ml-auto shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
          {stage.count}
          {!diagnostic ? <span className="ml-3 text-foreground">{percent(stage.stepRate)}</span> : null}
        </span>
      </div>
      {!diagnostic ? (
        <div role="presentation" className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${stage.overallRate ?? 0}%` }} />
        </div>
      ) : null}
    </li>
  )
}

export function FunnelPanel({
  report,
  onWindowChange,
}: {
  report: FunnelSummary | null
  onWindowChange: (days: number) => void
}) {
  if (!report) return null

  const totalOrders = report.internal.orders + report.external.orders
  const empty = report.external.paidOrders === 0 && report.external.orders === 0

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <Filter className="size-4 text-primary" aria-hidden="true" />
          Checkout funnel
        </h2>
        <div className="flex items-center gap-1" role="group" aria-label="Window">
          {WINDOWS.map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={report.windowDays === days}
              onClick={() => onWindowChange(days)}
              className={
                report.windowDays === days
                  ? 'rounded-md bg-primary/15 px-2 py-1 text-xs font-medium text-primary'
                  : 'rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground'
              }
            >
              {days} days
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {report.windowDays} days · since {new Date(report.since).toLocaleDateString('en-GB')}
      </p>

      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold text-foreground">Behaviour (anonymous sessions)</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Distinct tab sessions. No email is recorded, so the operator's own browsing cannot be removed here.
          </p>
          <ul className="mt-2 divide-y divide-border">
            {report.behaviour.map((stage) => (
              <StageRow key={stage.id} stage={stage} diagnostic={stage.id === 'refused'} />
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold text-foreground">Commerce (orders, external only)</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Rows, not customers. Internal owner/test addresses are excluded from this column.
          </p>
          <ul className="mt-2 divide-y divide-border">
            {report.commerce.map((stage) => (
              <StageRow key={stage.id} stage={stage} />
            ))}
          </ul>
        </div>
      </div>

      {empty ? (
        <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
          No external traffic in this window. The funnel is not broken — it has not been exercised yet. Next step is traffic, not conversion tuning.
        </p>
      ) : null}

      <p className="mt-3 text-xs text-muted-foreground">
        {report.internal.orders} of {totalOrders} orders in this window are internal (owner test purchases).
        {' · '}External revenue ${report.external.revenue.toFixed(2)}.
      </p>

      {report.orderStatus.length > 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">
          All orders by status:{' '}
          {report.orderStatus.map((row, index) => (
            <span key={row.status}>
              {index > 0 ? ' · ' : ''}
              <span className="font-mono tabular-nums">{row.status}</span> {row.count}
            </span>
          ))}
        </p>
      ) : null}

      <ul className="mt-3 divide-y divide-border border-t border-border">
        {report.caveats.map((caveat) => (
          <li key={caveat.id} className="py-2">
            <p className={caveat.severity === 'warning' ? 'text-xs font-medium text-amber-500' : 'text-xs font-medium text-muted-foreground'}>
              {caveat.label}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{caveat.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
