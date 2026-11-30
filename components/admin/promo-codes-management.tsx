'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'

type PromoRow = {
  id: string
  code: string
  kind: string
  value: number
  maxRedemptions: number | null
  redeemedCount: number
  perUserLimit: number
  accountSizes: number[]
  challengeTypes: string[]
  dailyLossTypes: number[]
  startsAt: string | null
  endsAt: string | null
  active: boolean
  archivedAt: string | null
  totalDiscount: number
  revenue: number
}

const SIZES = [1_000, 3_000, 5_000, 10_000, 25_000]
const inputClass =
  'h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none focus:border-primary/50'

export function PromoCodesManagement() {
  const [codes, setCodes] = useState<PromoRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [kind, setKind] = useState<'PERCENT' | 'FIXED'>('PERCENT')
  const [value, setValue] = useState('10')
  const [maxRedemptions, setMaxRedemptions] = useState('')
  const [perUserLimit, setPerUserLimit] = useState('1')
  const [sizes, setSizes] = useState<number[]>([])
  const [challengeType, setChallengeType] = useState<'both' | '1-STEP' | '2-STEP'>('both')
  const [dailyLoss, setDailyLoss] = useState<'both' | 3 | 5>('both')
  const [appliesToBackup, setAppliesToBackup] = useState(true)
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/promo-codes', { cache: 'no-store' })
      const data = (await response.json().catch(() => ({}))) as { codes?: PromoRow[]; error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Unable to load codes.')
      setCodes(data.codes ?? [])
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load codes.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function create(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      const response = await fetch('/api/admin/promo-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          kind,
          value: Number(value),
          maxRedemptions: maxRedemptions === '' ? null : Number(maxRedemptions),
          perUserLimit: Number(perUserLimit),
          accountSizes: sizes,
          challengeTypes: challengeType === 'both' ? [] : [challengeType],
          dailyLossTypes: dailyLoss === 'both' ? [] : [dailyLoss],
          appliesToBackup,
          startsAt: startsAt || null,
          endsAt: endsAt || null,
          active: true,
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Unable to create code.')
      setCode('')
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create code.')
    } finally {
      setBusy(false)
    }
  }

  async function action(id: string, name: 'deactivate' | 'archive' | 'activate' | 'duplicate') {
    setBusy(true)
    try {
      const response = await fetch(`/api/admin/promo-codes/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: name }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Action failed.')
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action failed.')
    } finally {
      setBusy(false)
    }
  }

  const scope = (row: PromoRow) => {
    const size = row.accountSizes.length ? row.accountSizes.map((s) => `$${s / 1000}k`).join(', ') : 'all sizes'
    const type = row.challengeTypes.length ? row.challengeTypes.join(', ') : 'all types'
    return `${size} · ${type}`
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Promo codes</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Archived codes stay in this list with their statistics but are rejected at checkout.
        </p>
      </div>

      <form onSubmit={create} className="grid gap-3 rounded-xl border border-border bg-card/50 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs text-muted-foreground">Code<input className={inputClass} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="PFT-LAUNCH" /></label>
        <label className="text-xs text-muted-foreground">Type
          <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as 'PERCENT' | 'FIXED')}>
            <option value="PERCENT">Percent</option>
            <option value="FIXED">Fixed USD</option>
          </select>
        </label>
        <label className="text-xs text-muted-foreground">Value<input className={inputClass} type="number" min="0" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        <label className="text-xs text-muted-foreground">Max redemptions<input className={inputClass} type="number" min="1" value={maxRedemptions} onChange={(e) => setMaxRedemptions(e.target.value)} placeholder="unlimited" /></label>
        <label className="text-xs text-muted-foreground">Per-user limit<input className={inputClass} type="number" min="1" value={perUserLimit} onChange={(e) => setPerUserLimit(e.target.value)} /></label>
        <label className="text-xs text-muted-foreground">Challenge type
          <select className={inputClass} value={challengeType} onChange={(e) => setChallengeType(e.target.value as 'both' | '1-STEP' | '2-STEP')}>
            <option value="both">Both</option><option value="1-STEP">1-Step</option><option value="2-STEP">2-Step</option>
          </select>
        </label>
        <label className="text-xs text-muted-foreground">Daily loss
          <select className={inputClass} value={String(dailyLoss)} onChange={(e) => setDailyLoss(e.target.value === 'both' ? 'both' : Number(e.target.value) as 3 | 5)}>
            <option value="both">Both</option><option value="3">3%</option><option value="5">5%</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={appliesToBackup} onChange={(e) => setAppliesToBackup(e.target.checked)} />
          Applies to Frozen Backup
        </label>
        <div className="text-xs text-muted-foreground">Account sizes
          <div className="mt-1 flex flex-wrap gap-2">
            {SIZES.map((size) => (
              <label key={size} className="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={sizes.includes(size)}
                  onChange={(e) => setSizes((current) => e.target.checked ? [...current, size] : current.filter((s) => s !== size))}
                />
                ${size / 1000}k
              </label>
            ))}
          </div>
        </div>
        <label className="text-xs text-muted-foreground">Starts at<input className={inputClass} type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></label>
        <label className="text-xs text-muted-foreground">Ends at<input className={inputClass} type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></label>
        <div className="flex items-end"><Button type="submit" disabled={busy}>Create code</Button></div>
      </form>

      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[900px] text-left text-xs">
          <thead className="bg-white/[0.03] text-muted-foreground">
            <tr>
              {['Code', 'Type', 'Value', 'Used / limit', 'Scope', 'Window', 'Status', 'Discount', 'Revenue', 'Actions'].map((h) => (
                <th key={h} className="whitespace-nowrap px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {codes.map((row) => (
              <tr key={row.id}>
                <td className="px-3 py-2 font-mono text-foreground">{row.code}</td>
                <td className="px-3 py-2">{row.kind}</td>
                <td className="px-3 py-2 font-mono">{row.kind === 'PERCENT' ? `${row.value}%` : `$${row.value}`}</td>
                <td className="px-3 py-2 font-mono">{row.redeemedCount} / {row.maxRedemptions ?? '∞'}</td>
                <td className="px-3 py-2">{scope(row)}</td>
                <td className="px-3 py-2">{row.startsAt ? new Date(row.startsAt).toLocaleDateString() : '—'} → {row.endsAt ? new Date(row.endsAt).toLocaleDateString() : '—'}</td>
                <td className="px-3 py-2">{row.archivedAt ? 'Archived' : row.active ? 'Active' : 'Inactive'}</td>
                <td className="px-3 py-2 font-mono">${row.totalDiscount.toFixed(2)}</td>
                <td className="px-3 py-2 font-mono">${row.revenue.toFixed(2)}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void action(row.id, row.active ? 'deactivate' : 'activate')}>
                      {row.active ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" disabled={busy || Boolean(row.archivedAt)} onClick={() => void action(row.id, 'archive')}>Archive</Button>
                    <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void action(row.id, 'duplicate')}>Duplicate</Button>
                  </div>
                </td>
              </tr>
            ))}
            {codes.length === 0 ? <tr><td colSpan={10} className="px-3 py-6 text-center text-muted-foreground">No codes yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
