'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { DemoPlansPayload } from '@/lib/accounts/demo'
import { cn } from '@/lib/utils'

const AMBER = '#F59E0B'

type CreatedAccount = { id: string; displayId: string; isDemo?: boolean }

/**
 * Free demo challenge picker. Every option comes from the server (`GET
 * /api/accounts/demo`), and creation is validated again server-side — the
 * browser never decides what plans exist or how many demo accounts are allowed.
 */
export function DemoAccountDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (account: CreatedAccount) => void
}) {
  const [plans, setPlans] = useState<DemoPlansPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [planSize, setPlanSize] = useState(10_000)
  const [challengeType, setChallengeType] = useState<'1-Step' | '2-Step'>('1-Step')
  const [drawdownMode, setDrawdownMode] = useState<'trailing' | 'static'>('trailing')
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    setSubmitError(null)
    fetch('/api/accounts/demo', { cache: 'no-store' })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as (DemoPlansPayload & { error?: string }) | null
        if (!response.ok || !body) throw new Error(body?.error ?? 'Unable to load demo account options.')
        if (cancelled) return
        setPlans(body)
        if (!body.sizes.some((item) => item.size === planSize)) {
          setPlanSize(body.sizes[0]?.size ?? 10_000)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Unable to load demo account options.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const selectedType = plans?.challengeTypes.find((item) => item.id === challengeType) ?? null
  const limitReached = plans != null && plans.active >= plans.limit

  async function submit() {
    if (busy || limitReached) return
    setBusy(true)
    setSubmitError(null)
    try {
      const response = await fetch('/api/accounts/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planSize, challengeType, drawdownMode }),
      })
      const body = (await response.json().catch(() => null)) as { account?: CreatedAccount; error?: string } | null
      if (!response.ok || !body?.account) {
        setSubmitError(body?.error ?? 'Unable to create the demo account.')
        return
      }
      onCreated(body.account)
    } catch {
      setSubmitError('Network error. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-full max-w-[calc(100%-2rem)] overflow-y-auto border border-border bg-[#0C1220] p-6 text-slate-200 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold text-slate-100">
            Create demo account
            <span
              className="rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide"
              style={{ color: AMBER, borderColor: `${AMBER}55` }}
            >
              Demo
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-[#94A3B8]">
            A free full Challenge on simulated funds: the same targets, drawdown rules and progression
            to Funded status as a paid account. Demo money cannot be withdrawn.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-[#94A3B8]">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading options…
          </div>
        ) : loadError ? (
          <div className="space-y-3 py-4">
            <p className="text-sm text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-md border border-border px-3 text-sm text-slate-200 hover:border-muted-foreground"
            >
              Close
            </button>
          </div>
        ) : plans ? (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#94A3B8]">Account size</p>
              <div className="flex flex-wrap gap-2">
                {plans.sizes.map((item) => (
                  <button
                    key={item.size}
                    type="button"
                    onClick={() => setPlanSize(item.size)}
                    aria-pressed={planSize === item.size}
                    className={cn(
                      'h-9 rounded-md border px-3 font-mono text-sm tabular-nums transition-colors',
                      planSize === item.size
                        ? 'border-primary/60 bg-primary/15 text-slate-100'
                        : 'border-border text-[#94A3B8] hover:border-muted-foreground hover:text-slate-200',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#94A3B8]">Challenge type</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {plans.challengeTypes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setChallengeType(item.id)}
                    aria-pressed={challengeType === item.id}
                    className={cn(
                      'rounded-lg border p-3 text-left transition-colors',
                      challengeType === item.id
                        ? 'border-primary/60 bg-primary/10'
                        : 'border-border hover:border-muted-foreground',
                    )}
                  >
                    <p className="text-sm font-medium text-slate-100">{item.label}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                      Target +{item.profitTargetPct}%
                      {item.phase2TargetPct != null ? ` then +${item.phase2TargetPct}%` : ''} · Daily −{item.dailyDrawdownPct}% · Max −{item.overallDrawdownPct}% · Min {item.minTradingDays} days
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#94A3B8]">Drawdown mode</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {plans.drawdownModes.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setDrawdownMode(mode.id)}
                    aria-pressed={drawdownMode === mode.id}
                    className={cn(
                      'h-10 rounded-lg border px-3 text-left text-sm transition-colors',
                      drawdownMode === mode.id
                        ? 'border-primary/60 bg-primary/10 text-slate-100'
                        : 'border-border text-[#94A3B8] hover:border-muted-foreground hover:text-slate-200',
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedType ? (
              <p className="rounded-md border border-border/70 bg-[#080C14] px-3 py-2 text-[11px] leading-relaxed text-[#94A3B8]">
                {selectedType.label} · ${planSize.toLocaleString('en-US')} simulated capital ·{' '}
                {drawdownMode === 'static' ? 'static' : 'trailing'} max drawdown. Pass the evaluation to reach
                Funded status; payouts stay disabled on demo accounts.
              </p>
            ) : null}

            <p className="text-[11px] text-[#94A3B8]">
              Active demo accounts: <span className="font-mono tabular-nums text-slate-200">{plans.active}/{plans.limit}</span>
              {limitReached ? ' — limit reached. Close or breach an existing demo account to create another.' : ''}
            </p>
            {submitError ? <p role="alert" className="text-xs text-red-400">{submitError}</p> : null}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-4">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                disabled={busy}
                className="h-9 rounded-md border border-border px-3 text-sm text-slate-300 transition-colors hover:border-muted-foreground disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={busy || limitReached}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-primary/50 bg-primary/15 px-4 text-sm font-medium text-slate-100 transition-colors hover:bg-primary/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                {busy ? 'Creating…' : 'Create demo account'}
              </button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
