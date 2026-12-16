'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  BarChart3, CalendarClock, Check, ChevronDown, Crosshair, KeyRound,
  Pencil, Plus, RotateCcw, Sparkles, Terminal, Target, X, type LucideIcon,
} from 'lucide-react'
import { useAccounts, type AccountRow, type AccountTrade } from '@/lib/stores/useAccounts'
import { ResetAccountDialog } from '@/components/terminal/ResetAccountDialog'
import { CopyValue } from '@/components/ui/copy-value'
import { SpaceBackground } from './space-background'
import { densityFor, type AccountCardDensity } from '@/lib/dashboard/account-card-view'
import { AccountPayoutProgressCard } from './payout-progress'
import { DemoAccountDialog } from './demo-account-dialog'
import type { PayoutProgress } from '@/lib/payouts/progress'
import { cn } from '@/lib/utils'

const LABEL = '#94A3B8'
const GREEN = '#22C55E'
const RED = '#EF4444'

const FILTERS = [
  { id: 'all', label: 'Current' },
  { id: 'active', label: 'Active' },
  { id: 'funded', label: 'Funded' },
  { id: 'archived', label: 'Archived / Breached' },
] as const

const usd = (n: number) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const signedUsd = (n: number) =>
  `${n >= 0 ? '+' : '-'}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const signedPct = (n: number) => `${n >= 0 ? '+' : '-'}${Math.abs(n).toFixed(2)}%`

const pnlColor = (n: number) => (n >= 0 ? GREEN : RED)

type DensityStyle = {
  padding: string
  id: string
  value: string
  spark: { width: number; height: number } | null
  barsCompact: boolean
  fullActionLabels: boolean
  clampBreach: boolean
}

const DENSITY: Record<AccountCardDensity, DensityStyle> = {
  hero: {
    padding: 'p-6', id: 'text-xl font-semibold font-mono', value: 'text-[26px]',
    spark: { width: 240, height: 64 }, barsCompact: false, fullActionLabels: true, clampBreach: false,
  },
  standard: {
    padding: 'p-5', id: 'text-base', value: 'text-[16px]',
    spark: { width: 120, height: 36 }, barsCompact: false, fullActionLabels: true, clampBreach: false,
  },
  compact: {
    padding: 'p-4', id: 'text-sm', value: 'text-[15px]',
    spark: null, barsCompact: true, fullActionLabels: false, clampBreach: true,
  },
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-xl border border-border/70 bg-[#0C1220]/85 backdrop-blur-md',
        className,
      )}
    >
      {children}
    </section>
  )
}

function Sparkline({
  accountId,
  trades,
  startingBalance,
  width,
  height,
}: {
  accountId: string
  trades: AccountTrade[]
  startingBalance: number
  width: number
  height: number
}) {
  const values = trades.length > 0
    ? [startingBalance, ...trades.reduce<number[]>((list, trade) => [...list, (list[list.length - 1] ?? startingBalance) + trade.pnl], [])]
    : [startingBalance, startingBalance]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const scale = max - min || 1
  const points = values.map((value, index) => {
    const x = (index / Math.max(1, values.length - 1)) * width
    const y = height - 4 - ((value - min) / scale) * (height - 8)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const last = points[points.length - 1].split(',').map(Number)
  const gradient = `spark-${accountId.replace(/[^a-zA-Z0-9]/g, '')}`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true" className="max-w-full">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4388ff" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#4388ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${height} ${points.join(' ')} ${width},${height}`} fill={`url(#${gradient})`} />
      <polyline points={points.join(' ')} fill="none" stroke="#4388ff" strokeWidth="2" strokeLinejoin="round" />
      {trades.length > 0 ? <circle cx={last[0]} cy={last[1]} r="3" fill="#55d6e8" /> : null}
    </svg>
  )
}

function Bar({
  value,
  label,
  detail,
  danger = false,
  inverse = false,
  compact = false,
  icon: Icon,
}: {
  value: number
  label: string
  detail: string
  danger?: boolean
  inverse?: boolean
  compact?: boolean
  icon?: LucideIcon
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)))
  const color = inverse ? (pct < 25 ? RED : LABEL) : danger ? RED : LABEL
  return (
    <div title={compact ? `${label}: ${detail}` : undefined}>
      {compact ? null : (
        <div className="mb-1 flex justify-between text-[11px] text-[#94A3B8]">
          <span className="inline-flex items-center gap-1.5">
            {Icon ? <Icon className="size-3.5 text-[#94A3B8]" aria-hidden="true" /> : null}
            {label}
          </span>
          <span className="font-mono tabular-nums" style={{ color: inverse && pct < 25 ? RED : LABEL }}>
            {inverse ? `${pct}% remaining` : `${pct}%`}
          </span>
        </div>
      )}
      <div className={cn('w-full overflow-hidden rounded-full bg-slate-800', compact ? 'h-0.5' : 'h-1')}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      {compact ? null : <p className="mt-1 text-[10px] text-slate-600">{detail}</p>}
    </div>
  )
}

function Badge({
  children,
  tone = 'neutral',
  dot = false,
}: {
  children: ReactNode
  tone?: 'neutral' | 'live' | 'breach' | 'demo'
  dot?: boolean
}) {
  const color = tone === 'breach' ? RED : tone === 'live' ? GREEN : tone === 'demo' ? '#F59E0B' : LABEL
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide"
      style={{ color }}
    >
      {dot ? <span className={cn('size-1.5 rounded-full', tone === 'live' && 'animate-pulse motion-reduce:animate-none')} style={{ backgroundColor: color }} aria-hidden="true" /> : null}
      {children}
    </span>
  )
}

function CredentialsModal({ account, onClose }: { account: AccountRow; onClose: () => void }) {
  const [resetStep, setResetStep] = useState<'idle' | 'confirm'>('idle')
  const [resetting, setResetting] = useState(false)
  const [resetMessage, setResetMessage] = useState<string | null>(null)
  const [resetError, setResetError] = useState<string | null>(null)
  const [traderEmail, setTraderEmail] = useState('')
  const [reveal, setReveal] = useState<
    | { phase: 'idle' }
    | { phase: 'shown'; password: string }
    | { phase: 'unavailable'; reason: 'legacy' | 'not_configured' | 'unreadable' }
  >({ phase: 'idle' })
  const [revealing, setRevealing] = useState(false)
  const [revealError, setRevealError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal })
      .then((response) => response.json())
      .then((data: { trader?: { email?: string } }) => setTraderEmail(data.trader?.email ?? ''))
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  async function showPassword() {
    if (revealing) return
    setRevealing(true)
    setRevealError(null)
    try {
      const response = await fetch(`/api/accounts/${encodeURIComponent(account.id)}/terminal-password`, {
        cache: 'no-store',
      })
      const body = (await response.json().catch(() => null)) as {
        available?: boolean
        password?: string
        reason?: 'legacy' | 'not_configured' | 'unreadable'
        error?: string
      } | null
      if (!response.ok) {
        setRevealError(body?.error ?? 'Unable to load the trading password.')
        return
      }
      if (body?.available && typeof body.password === 'string') {
        setReveal({ phase: 'shown', password: body.password })
      } else {
        setReveal({ phase: 'unavailable', reason: body?.reason ?? 'legacy' })
      }
    } catch {
      setRevealError('Network error. Try again.')
    } finally {
      setRevealing(false)
    }
  }

  async function resetPassword(force = false) {
    if (!force && resetStep !== 'confirm') return
    if (resetting) return
    setResetting(true)
    setResetError(null)
    setResetMessage(null)
    try {
      const response = await fetch(`/api/accounts/${encodeURIComponent(account.id)}/terminal-password`, {
        method: 'POST',
      })
      const body = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        setResetError(body?.error ?? 'Unable to update the trading password.')
        return
      }
      setResetMessage(`New password sent to ${traderEmail || 'your email'}`)
      setResetStep('idle')
      setReveal({ phase: 'idle' })
    } catch {
      setResetError('Network error. Try again.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-slate-800/60 p-6"
        style={{ backgroundColor: '#0C1220' }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Trading credentials</h3>
          <button type="button" onClick={onClose} className="text-xs text-[#94A3B8] hover:text-slate-200">
            Close ✕
          </button>
        </div>
        <dl className="mt-5 space-y-3 text-sm">
          {[
            ['Account ID', account.displayId],
            ['Account Login', account.mt5Login],
            ['Server', account.mt5Server],
            ['Platform', account.platform],
            ['Leverage', '1:100'],
          ].map(([term, value]) => (
            <div key={term} className="flex items-center justify-between gap-3 border-b border-slate-800/60 pb-2">
              <dt className="text-[#94A3B8]">{term}</dt>
              <dd>
                <CopyValue value={value} label={term} />
              </dd>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 border-b border-slate-800/60 pb-2">
            <dt className="text-[#94A3B8]">Terminal password</dt>
            <dd>
              {reveal.phase === 'shown' ? (
                <CopyValue value={reveal.password} label="Terminal password" />
              ) : reveal.phase === 'unavailable' ? (
                <span className="font-mono text-xs text-muted-foreground">Not stored</span>
              ) : (
                <button
                  type="button"
                  onClick={() => void showPassword()}
                  disabled={revealing}
                  className="rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:border-primary/50 disabled:opacity-50"
                >
                  {revealing ? 'Loading…' : 'Show'}
                </button>
              )}
            </dd>
          </div>
        </dl>
        {reveal.phase === 'unavailable' ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="flex-1 text-[11px] leading-relaxed text-[#94A3B8]">
              This account was created before password storage. Rotate it to get a new one by email.
            </p>
            <button
              type="button"
              disabled={resetting}
              onClick={() => void resetPassword(true)}
              className="rounded-md border border-primary/50 px-2 py-1 text-xs text-primary hover:bg-primary/10 disabled:opacity-50"
            >
              Rotate &amp; email
            </button>
          </div>
        ) : null}
        {revealError ? <p role="alert" className="mt-2 text-xs text-red-400">{revealError}</p> : null}
        <p className="mt-4 text-[11px] leading-relaxed text-[#94A3B8]">
          Sign in to the PFT Terminal app with this login, server and the trading password shown above or sent by email.
          It is not your PFT account password.
        </p>
        <div className="mt-3 border-t border-slate-800/60 pt-3">
          <button
            type="button"
            disabled={resetting}
            onClick={() => {
              if (resetStep === 'idle') setResetStep('confirm')
              else void resetPassword()
            }}
            className="min-h-10 rounded-md border border-slate-700 px-3 text-xs text-[#94A3B8] hover:text-slate-200 disabled:opacity-50"
          >
            {resetStep === 'idle' ? 'Reset trading password' : 'Send new password?'}
          </button>
          {resetMessage && <p role="status" className="mt-2 text-xs text-emerald-400">{resetMessage}</p>}
          {resetError && <p role="alert" className="mt-2 text-xs text-red-400">{resetError}</p>}
        </div>
      </div>
    </div>
  )
}

function AccountName({ account, density }: { account: AccountRow; density: AccountCardDensity }) {
  if (!account.customName?.trim()) {
    return <span className={cn('font-mono text-slate-100', DENSITY[density].id)}>#{account.displayId}</span>
  }
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className={cn('truncate font-semibold text-slate-100', DENSITY[density].id)}>{account.customName}</span>
      <span className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8]">
        #{account.displayId}
      </span>
    </span>
  )
}

function RenameControl({
  account,
  density,
  onRenamed,
}: {
  account: AccountRow
  density: AccountCardDensity
  onRenamed: (customName: string | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = () => {
    setValue(account.customName ?? '')
    setError(null)
    setEditing(true)
  }

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/accounts/${encodeURIComponent(account.id)}/rename`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customName: value }),
      })
      const body = (await response.json().catch(() => null)) as { error?: string; customName?: string | null } | null
      if (!response.ok) {
        setError(body?.error ?? 'Unable to rename account.')
      } else {
        setEditing(false)
        onRenamed(body?.customName ?? null)
      }
    } catch {
      setError('Network error. Try again.')
    }
    setBusy(false)
  }

  if (editing) {
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={40}
          autoFocus
          placeholder="e.g. Main Challenge 10k"
          className="h-8 w-52 rounded-md border border-slate-800 bg-[#080C14] px-2 text-sm text-slate-200 outline-none focus:border-slate-600"
          aria-label="Custom account name"
          onKeyDown={(event) => {
            if (event.key === 'Enter') void save()
            if (event.key === 'Escape') setEditing(false)
          }}
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          className="inline-flex h-8 items-center rounded-md border border-slate-700 px-2 text-slate-200 hover:border-slate-500 disabled:opacity-50"
          aria-label="Save name"
        >
          <Check className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="inline-flex h-8 items-center rounded-md px-2 text-[#94A3B8] hover:text-slate-200"
          aria-label="Cancel rename"
        >
          <X className="size-3.5" />
        </button>
        {error ? <span className="w-full text-[11px]" style={{ color: RED }}>{error}</span> : null}
      </span>
    )
  }

  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <AccountName account={account} density={density} />
      <button
        type="button"
        onClick={start}
        className="rounded p-0.5 text-slate-600 transition-colors hover:text-slate-300"
        aria-label="Rename account"
      >
        <Pencil className="size-3.5" />
      </button>
    </span>
  )
}

function AccountCard({
  account,
  trades,
  progress,
  density,
  expanded,
  onToggleExpand,
  onShowCredentials,
  onReset,
  onGoToPayouts,
}: {
  account: AccountRow
  trades: AccountTrade[]
  progress: PayoutProgress | null
  density: AccountCardDensity
  expanded: boolean
  onToggleExpand: () => void
  onShowCredentials: () => void
  onReset: () => void
  onGoToPayouts: () => void
}) {
  const style = DENSITY[density]
  const labels = style.fullActionLabels
  const money: [string, ReactNode][] = [
    ['INITIAL CAPITAL', usd(account.startingBalance)],
    ['BALANCE', usd(account.balance)],
    ['EQUITY', usd(account.equity)],
    [
      'NET PNL',
      <span key="pnl" style={{ color: pnlColor(account.netPnl) }}>
        {signedUsd(account.netPnl)}
        <span className="block text-[11px] opacity-75">({signedPct(account.netPnlPct)})</span>
      </span>,
    ],
  ]

  return (
    <Card
      className={cn(
        style.padding,
        expanded && density !== 'hero' && 'sm:col-span-2 xl:col-span-3',
      )}
    >
      {/* Row 1 — identity */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <RenameControl
            account={account}
            density={density}
            onRenamed={(customName) => {
              useAccounts.setState((state) => ({
                data: state.data
                  ? {
                      ...state.data,
                      accounts: state.data.accounts.map((item) =>
                        item.id === account.id
                          ? { ...item, customName, primaryLabel: customName?.trim() || item.displayId }
                          : item,
                      ),
                    }
                  : state.data,
              }))
              void useAccounts.getState().load()
            }}
          />
          <Badge tone="live" dot>{account.platform}</Badge>
          {account.isDemo ? <Badge tone="demo" dot>DEMO · SIMULATED</Badge> : null}
          <Badge tone={account.isBreached ? 'breach' : account.phase === 'FUNDED' ? 'live' : 'neutral'} dot>
            {account.phaseLabel}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {account.profitProgress != null ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2 py-1 text-[11px] text-foreground">
              <Target className="size-3.5 text-primary" aria-hidden="true" />
              {Math.round(account.profitProgress * 100)}% to target
            </span>
          ) : null}
          {progress && !account.isDemo ? (
            <button
              type="button"
              onClick={onToggleExpand}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-2 py-1 text-[11px] text-slate-300 transition-colors hover:border-slate-500"
              title={progress.title}
            >
              {progress.completed}/{progress.total} to payout
            </button>
          ) : null}
        </div>
      </div>

      {/* Row 2 — money. Non-hero cards get at most four columns; the sparkline
          moves to its own row so a long balance can never share a narrow track. */}
      <div className={cn(
        'mt-4 grid items-center gap-x-6 gap-y-3 border-t border-border/60 pt-4',
        density === 'hero'
          ? 'grid-cols-2 sm:grid-cols-[repeat(4,minmax(0,1fr))_240px]'
          : 'grid-cols-2 sm:grid-cols-2 xl:grid-cols-4',
      )}>
        {money.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#94A3B8]">{label}</p>
            <p className={cn(
              'mt-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono tabular-nums text-slate-100',
              style.value,
            )}>{value}</p>
          </div>
        ))}
        {style.spark ? (
          <div className={cn(
            density === 'hero'
              ? 'justify-self-end'
              : 'mt-3 flex justify-end sm:col-span-2 xl:col-span-4',
          )}>
            <Sparkline
              accountId={account.id}
              trades={trades}
              startingBalance={account.startingBalance}
              width={style.spark.width}
              height={style.spark.height}
            />
          </div>
        ) : null}
      </div>

      {/* Row 3 — limits */}
      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border/60 pt-4 sm:grid-cols-4">
        <Bar
          label="Profit Target"
          value={account.profitProgress ?? 0}
          detail={`Target +${(account.profitTargetPct * 100).toFixed(0)}% · ${usd(account.startingBalance * account.profitTargetPct)}`}
          compact={style.barsCompact}
          icon={Crosshair}
        />
        <Bar
          label="Daily Drawdown Limit"
          value={account.dailyRemaining}
          inverse
          detail={`Limit −${account.dailyLossLimitPct.toFixed(0)}% · used ${account.dailyDrawdownPct.toFixed(2)}%`}
          compact={style.barsCompact}
          icon={CalendarClock}
        />
        <Bar
          label="Max Trailing Loss"
          value={account.maxDdRemaining}
          inverse
          detail={`Limit −${account.maxDdLimitPct.toFixed(0)}% · used ${account.maxDrawdownPct.toFixed(2)}%`}
          compact={style.barsCompact}
          icon={BarChart3}
        />
        <div className="flex items-start gap-2">
          <BarChart3 className="mt-0.5 size-4 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          <div>
            <p className="text-[11px] text-[#94A3B8]">Status</p>
            <Badge tone={account.isBreached ? 'breach' : 'neutral'}>{account.statusLabel}</Badge>
          </div>
        </div>
      </div>

      {account.isBreached && account.breachReason ? (
        <p className={cn('mt-3 rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger', style.clampBreach && 'line-clamp-2')}>
          {account.breachReason}
        </p>
      ) : null}

      {account.riskReview || account.unresolvedFx > 0 || account.openValuationRisk ? (
        <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {account.unresolvedFx > 0 ? `${account.unresolvedFx} unresolved FX close(s). ` : ''}
          {account.riskReviewReason ?? 'Valuation is under conservative review; new exposure is disabled.'}
        </p>
      ) : null}

      {/* Row 4 — actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
        {account.status === 'ARCHIVED' ? (
          <span className="inline-flex h-8 items-center gap-2 rounded-md border border-border px-3 text-xs text-muted-foreground">
            Archived — trading disabled
          </span>
        ) : (
          <Link
            href={`/dashboard/terminal?account=${encodeURIComponent(account.id)}`}
            className="inline-flex h-8 items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 text-xs text-foreground transition-colors hover:bg-primary/20"
            aria-label="Open in Terminal"
            title="Open in Terminal"
          >
            <Terminal className="size-3.5 text-primary" /> {labels ? 'Open in Terminal' : null}
          </Link>
        )}
        <button
          type="button"
          onClick={onShowCredentials}
          className="inline-flex h-8 items-center gap-2 rounded-md border border-border px-3 text-xs text-foreground transition-colors hover:border-muted-foreground"
          aria-label="Credentials"
          title="Credentials"
        >
          <KeyRound className="size-3.5" /> {labels ? 'Credentials' : null}
        </button>
        <button
          type="button"
          onClick={onToggleExpand}
          className="inline-flex h-8 items-center gap-2 rounded-md border border-border px-3 text-xs text-foreground transition-colors hover:border-muted-foreground"
          aria-label="View Analytics"
          title="View Analytics"
          aria-expanded={expanded}
        >
          <BarChart3 className="size-3.5" /> {labels ? 'View Analytics' : null}
          <ChevronDown className={cn('size-3.5 transition-transform', expanded && 'rotate-180')} />
        </button>
        {account.isDemo ? (
          <span className="inline-flex h-8 items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 text-xs text-amber-300">
            Demo · simulated funds, not withdrawable
          </span>
        ) : null}
        {account.isBreached && !account.isDemo ? (
          <button
            type="button"
            onClick={onReset}
            disabled={!account.reset.eligible}
            title={
              !account.reset.eligible
                ? 'Reset is not available for this account.'
                : account.reset.discountPct > 0 && account.reset.discountValidUntil
                  ? `${account.reset.discountPct}% breach discount ends ${new Date(account.reset.discountValidUntil).toLocaleDateString()}`
                  : 'Standard price — no breach discount applies'
            }
            aria-label={`Reset${account.reset.discountPct > 0 ? ` minus ${account.reset.discountPct} percent` : ''}`}
            className="inline-flex h-8 items-center gap-2 rounded-md border border-green-500/35 bg-green-500/10 px-3 text-xs font-medium text-green-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" /> {labels ? (account.reset.discountPct > 0 ? `Reset −${account.reset.discountPct}%` : 'Reset') : null}
          </button>
        ) : null}
      </div>

      {/* Payout progress for this account only (demo accounts have no payout path) */}
      {expanded && progress && !account.isDemo ? (
        <div className="mt-4 border-t border-border/60 pt-4">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#94A3B8]">
            Payout progress · {account.primaryLabel}
          </p>
          <AccountPayoutProgressCard entry={progress} onRequest={onGoToPayouts} />
        </div>
      ) : null}

      {/* Expanded trade history */}
      {expanded ? (
        <div className="mt-4 border-t border-border/60 pt-4">
          {trades.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No closed trades yet on this account.</p>
          ) : (
            <ul className="divide-y divide-border/60 text-xs">
              {trades.map((trade) => (
                <li key={trade.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="font-mono text-slate-200">{trade.symbol}</span>
                  <span className="text-[#94A3B8]">
                    {trade.side} · {trade.sizeLots.toFixed(2)} lots
                  </span>
                  <span className="font-mono tabular-nums" style={{ color: pnlColor(trade.pnl) }}>
                    {signedUsd(trade.pnl)}
                    {trade.pnlBasis && trade.pnlBasis !== 'NET' ? (
                      <span className="ml-1 text-[9px] uppercase text-slate-600">
                        {trade.pnlBasis === 'GROSS_LEGACY' ? 'gross' : trade.pnlBasis.toLowerCase()}
                      </span>
                    ) : null}
                    {trade.valuationStatus && trade.valuationStatus !== 'RESOLVED_CURRENT' ? (
                      <span className="ml-1 text-[9px] uppercase text-amber-500">{trade.valuationStatus.toLowerCase()}</span>
                    ) : null}
                    {trade.fxStale ? <span className="ml-1 text-[9px] uppercase text-amber-500">fx stale</span> : null}
                    {trade.fxUnresolved ? <span className="ml-1 text-[9px] uppercase text-amber-500">fx unresolved</span> : null}
                    {trade.priceStale ? <span className="ml-1 text-[9px] uppercase text-amber-500">stale price</span> : null}
                  </span>
                  <span className="font-mono text-[10px] text-slate-600">
                    {new Date(trade.closedAt).toLocaleString('en-GB', {
                      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </Card>
  )
}

export function AccountsView() {
  const data = useAccounts((state) => state.data)
  const loadState = useAccounts((state) => state.loadState)
  const error = useAccounts((state) => state.error)
  const filter = useAccounts((state) => state.filter)
  const expandedId = useAccounts((state) => state.expandedId)
  const load = useAccounts((state) => state.load)
  const setFilter = useAccounts((state) => state.setFilter)
  const toggleExpanded = useAccounts((state) => state.toggleExpanded)
  const [credentialsId, setCredentialsId] = useState<string | null>(null)
  const [resetId, setResetId] = useState<string | null>(null)
  const [demoOpen, setDemoOpen] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const resetParam = searchParams.get('reset')

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 10_000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    if (!resetParam || !data) return
    if (data.accounts.some((account) => account.id === resetParam)) setResetId(resetParam)
  }, [resetParam, data])

  const accounts = data?.accounts ?? []
  const trades = data?.trades ?? {}
  const payoutProgress = data?.progress ?? []
  // Archived accounts are history, not part of the trader's current working set.
  const current = accounts.filter((account) => account.category !== 'archived')
  const visible = filter === 'all' ? current : accounts.filter((account) => account.category === filter)
  const counts = {
    all: current.length,
    active: accounts.filter((account) => account.category === 'active').length,
    funded: accounts.filter((account) => account.category === 'funded').length,
    archived: accounts.filter((account) => account.category === 'archived').length,
  }
  const credentialsAccount = accounts.find((account) => account.id === credentialsId) ?? null
  const density = densityFor(visible.length)
  const gridClass = density === 'hero'
    ? 'grid-cols-1'
    : density === 'standard'
      ? 'sm:grid-cols-1 lg:grid-cols-2'
      : 'sm:grid-cols-2 xl:grid-cols-3'

  return (
    <div className="min-h-dvh">
      <SpaceBackground variant="planet" />
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-100">Trading Accounts</h1>
          <div className="flex items-center gap-4">
            <nav className="flex items-center gap-1" aria-label="Filter accounts">
              {FILTERS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  aria-pressed={filter === tab.id}
                  className={cn(
                    'h-8 rounded-md px-3 text-xs transition-colors',
                    filter === tab.id
                      ? 'bg-slate-800/60 text-slate-100'
                      : 'text-[#94A3B8] hover:text-slate-200',
                  )}
                >
                  {tab.label} <span className="font-mono text-[10px] opacity-60">{counts[tab.id]}</span>
                </button>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => setDemoOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-3 text-sm text-amber-200 transition-colors hover:bg-amber-500/20"
            >
              <Sparkles className="size-4" /> Create Demo Account
            </button>
            <Link
              href="/dashboard/terminal"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm text-slate-200 transition-colors hover:border-muted-foreground"
            >
              <Plus className="size-4" /> Buy New Challenge
            </Link>
          </div>
        </header>

        {/* Account grid */}
        <div className={cn('mt-6 grid gap-4', gridClass)}>
          {loadState === 'error' ? (
            <p className="text-sm text-[#94A3B8]">{error ?? 'Unable to load trading accounts.'}</p>
          ) : loadState !== 'ready' ? (
            <p className="text-sm text-[#94A3B8]">Loading accounts…</p>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-border/70 bg-[#0C1220]/85 p-10 text-center backdrop-blur-md">
              <p className="text-sm text-[#94A3B8]">
                {filter === 'all'
                  ? 'No trading accounts yet — buy a challenge to get started.'
                  : `No ${filter} accounts.`}
              </p>
              <Link
                href="/dashboard/terminal"
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-border px-4 text-sm text-slate-200 hover:border-muted-foreground"
              >
                <Plus className="size-4" /> Buy New Challenge
              </Link>
              {filter === 'all' ? (
                <button
                  type="button"
                  onClick={() => setDemoOpen(true)}
                  className="ml-2 mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-4 text-sm text-amber-200 hover:bg-amber-500/20"
                >
                  <Sparkles className="size-4" /> Create Demo Account
                </button>
              ) : null}
            </div>
          ) : (
            visible.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                trades={trades[account.id] ?? []}
                progress={payoutProgress.find((entry) => entry.accountId === account.id) ?? null}
                density={density}
                expanded={expandedId === account.id}
                onToggleExpand={() => toggleExpanded(account.id)}
                onShowCredentials={() => setCredentialsId(account.id)}
                onReset={() => setResetId(account.id)}
                onGoToPayouts={() => router.push('/dashboard/payouts')}
              />
            ))
          )}
        </div>
      </div>

      {credentialsAccount ? (
        <CredentialsModal account={credentialsAccount} onClose={() => setCredentialsId(null)} />
      ) : null}
      {resetId ? <ResetAccountDialog accountId={resetId} open onOpenChange={(open) => !open && setResetId(null)} /> : null}
      <DemoAccountDialog
        open={demoOpen}
        onOpenChange={setDemoOpen}
        onCreated={() => {
          setDemoOpen(false)
          setFilter('all')
          void load()
        }}
      />
    </div>
  )
}
