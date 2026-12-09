'use client'

import { CircleCheck, CircleDashed, CircleX, Clock3, Lock, Wallet } from 'lucide-react'
import type { PayoutProgress, ProgressStep, StepState } from '@/lib/payouts/progress'
import { cn } from '@/lib/utils'

const LABEL = '#94A3B8'
const GREEN = '#22C55E'
const AMBER = '#F59E0B'

const tone: Record<StepState, { color: string; Icon: typeof CircleCheck }> = {
  done: { color: GREEN, Icon: CircleCheck },
  current: { color: AMBER, Icon: CircleDashed },
  locked: { color: LABEL, Icon: Lock },
  blocked: { color: '#EF4444', Icon: CircleX },
}

const usd = (value: number) =>
  `$${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function countdown(target: number | null): string | null {
  if (target == null) return null
  const diff = target - Date.now()
  if (diff <= 0) return 'Window open'
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  return `${days}d ${hours}h`
}

function StepRow({ item }: { item: ProgressStep }) {
  const { color, Icon } = tone[item.state]
  return (
    <li className="flex gap-2.5 py-1.5">
      <Icon className="mt-0.5 size-3.5 shrink-0" style={{ color }} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span
            className={cn(
              'text-[12px] leading-4',
              item.state === 'done' ? 'text-slate-200' : item.state === 'locked' ? 'text-slate-500' : 'text-slate-100',
            )}
          >
            {item.label}
          </span>
          {item.value ? (
            <span className="shrink-0 font-mono text-[11px] tabular-nums" style={{ color: item.state === 'done' ? LABEL : color }}>
              {item.value}
            </span>
          ) : null}
        </div>
        {item.state === 'current' || item.state === 'blocked' ? (
          <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{item.detail}</p>
        ) : (
          <p className="sr-only">{item.detail}</p>
        )}
        {item.ratio != null && item.state === 'current' ? (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full rounded-full" style={{ width: `${Math.round(item.ratio * 100)}%`, backgroundColor: AMBER }} />
          </div>
        ) : null}
      </div>
    </li>
  )
}

export function AccountPayoutProgressCard({
  entry,
  onRequest,
}: {
  entry: PayoutProgress
  onRequest: (accountId: string) => void
}) {
  const pct = Math.round(entry.ratio * 100)
  const remaining = countdown(entry.eligibleAt)
  const ready = entry.stage === 'ready'

  return (
    <section className="rounded-xl border border-slate-800/80 bg-[#0B0F19]/80 p-5 backdrop-blur-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-mono text-sm font-semibold text-slate-100">{entry.label}</h3>
            <span className="rounded border border-slate-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[#94A3B8]">
              {entry.statusLabel}
            </span>
            {entry.firstPayout ? (
              <span className="rounded border border-slate-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[#94A3B8]">
                First payout
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">{entry.displayId}</p>
        </div>
        {entry.stage === 'funded' && remaining ? (
          <span className="flex shrink-0 items-center gap-1.5 rounded-md border border-slate-800 px-2 py-1 font-mono text-[11px] tabular-nums text-slate-300" suppressHydrationWarning>
            <Clock3 className="size-3" style={{ color: LABEL }} aria-hidden="true" />
            {remaining}
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-100">{entry.title}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{entry.subtitle}</p>
        </div>
        <span className="shrink-0 font-mono text-lg font-semibold tabular-nums" style={{ color: ready ? GREEN : AMBER }}>
          {pct}%
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Payout progress for ${entry.label}`}>
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${pct}%`, backgroundColor: ready ? GREEN : AMBER }}
        />
      </div>

      <ul className="mt-3 divide-y divide-slate-800/60">
        {entry.steps.map((item) => (
          <StepRow key={item.id} item={item} />
        ))}
      </ul>

      {entry.stage === 'funded' ? (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
          <span className="text-[11px] text-slate-500">
            Available <span className="font-mono tabular-nums text-slate-300">{usd(entry.available)}</span>
          </span>
          {ready ? (
            <button
              type="button"
              onClick={() => onRequest(entry.accountId)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-600 px-3 text-[11px] text-slate-100 transition-colors hover:bg-slate-800/60"
            >
              <Wallet className="size-3.5" aria-hidden="true" /> Request payout
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

export function PayoutProgressPanel({
  entries,
  onRequest,
}: {
  entries: PayoutProgress[]
  onRequest: (accountId: string) => void
}) {
  if (entries.length === 0) return null
  return (
    <section className="mt-6" aria-labelledby="payout-progress-heading">
      <div className="mb-3">
        <h2 id="payout-progress-heading" className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#94A3B8]">
          Path to your first payout
        </h2>
        <p className="mt-1 text-[11px] text-slate-500">
          Each account is tracked separately. Conditions are checked against the same rules as the payout request.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {entries.map((entry) => (
          <AccountPayoutProgressCard key={entry.accountId} entry={entry} onRequest={onRequest} />
        ))}
      </div>
    </section>
  )
}
