'use client'

import { Banknote, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNow } from '@/hooks/use-now'
import { formatDuration, formatUsd, getMetrics, nextPayoutAt, type TradingAccount } from '@/lib/dashboard-data'

export function PayoutCard({ account, onRequestPayout }: { account: TradingAccount; onRequestPayout: () => void }) {
  const now = useNow()
  const metrics = getMetrics(account)
  const isFunded = account.status === 'funded'
  const countdown = now === null ? '-- -- --' : formatDuration(nextPayoutAt(now) - now, false)

  return (
    <section aria-labelledby="payout-title" className="relative flex flex-col gap-4 overflow-hidden rounded-xl border border-border bg-card p-5">
      <div className="pointer-events-none absolute -bottom-24 -right-16 size-56 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
      <header className="relative flex items-center justify-between">
        <h2 id="payout-title" className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Banknote className="size-4 text-primary" aria-hidden="true" />
          Payout Cycle
        </h2>
        <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Weekly</span>
      </header>

      {isFunded ? (
        <div className="relative rounded-lg border border-primary/25 bg-primary/5 p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Eligible for disbursement in</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">{countdown}</p>
        </div>
      ) : (
        <div className="relative flex items-start gap-3 rounded-lg border border-border bg-background/60 p-4">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            {account.status === 'breached'
              ? 'This account is closed. Payouts are unavailable after a hard breach.'
              : 'Payouts unlock on the Funded stage. Complete Phase 2 to start your weekly payout cycle.'}
          </p>
        </div>
      )}

      <dl className="relative grid grid-cols-2 gap-3 font-mono text-xs">
        <div>
          <dt className="text-muted-foreground">Revenue share</dt>
          <dd className="mt-0.5 text-lg font-semibold text-foreground">{account.profitSplit}%</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{isFunded ? 'Est. payout' : 'Projected share'}</dt>
          <dd className="mt-0.5 text-lg font-semibold text-primary tabular-nums">{formatUsd(metrics.traderShare, { compact: true })}</dd>
        </div>
      </dl>

      <div className="relative mt-auto flex flex-col gap-2">
        {isFunded && (
          <Button onClick={onRequestPayout}>
            <Banknote className="size-4" aria-hidden="true" />
            Request Payout
          </Button>
        )}
      </div>
    </section>
  )
}
