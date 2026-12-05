'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Award, ExternalLink, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CERTIFICATE_TYPES, type CertificateType } from '@/lib/certificates/types'

type Row = {
  publicId: string
  type: string
  status: string
  issuedAt: string
  manual: boolean
  displayName: string
  accountLabel: string | null
  amountLabel: string | null
  revokeReason: string | null
  renderUrl: string
  verifyUrl: string
}

/** The value used by `lib/stats/public-stats.ts` for the homepage feed. */
const HOMEPAGE_LIMIT = 6

export function HomepageAchievementsPanel() {
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [trader, setTrader] = useState('')
  const [type, setType] = useState<CertificateType>('FUNDED')
  const [accountId, setAccountId] = useState('')
  const [amount, setAmount] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/certificates?limit=100', { cache: 'no-store' })
      const data = (await response.json().catch(() => ({}))) as { error?: string; certificates?: Row[] }
      if (!response.ok) throw new Error(data.error ?? 'Unable to load certificates.')
      setRows(data.certificates ?? [])
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load certificates.')
    }
  }, [])

  useEffect(() => {
    // Deferred so the first fetch does not synchronously set state in the
    // effect body (which React warns about as a cascading render).
    queueMicrotask(() => void load())
  }, [load])

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('issue')
    setError(null)
    try {
      const response = await fetch('/api/admin/certificates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trader: trader.trim(),
          type,
          accountId: accountId.trim() || undefined,
          amount: amount.trim() ? Number(amount) : undefined,
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Unable to issue the certificate.')
      setTrader('')
      setAccountId('')
      setAmount('')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to issue the certificate.')
    } finally {
      setBusy(null)
    }
  }

  async function changeStatus(row: Row, action: 'revoke' | 'restore') {
    if (action === 'revoke') {
      const reason = window.prompt(`Why revoke ${row.publicId}? This removes it from the homepage.`)
      if (!reason) return
      setBusy(row.publicId)
      try {
        const response = await fetch(`/api/admin/certificates/${encodeURIComponent(row.publicId)}/revoke`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        })
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string }
          throw new Error(data.error ?? 'Unable to revoke the certificate.')
        }
        await load()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Unable to revoke the certificate.')
      } finally {
        setBusy(null)
      }
      return
    }

    if (!window.confirm(`Restore ${row.publicId} to the public homepage?`)) return
    setBusy(row.publicId)
    try {
      const response = await fetch(`/api/admin/certificates/${encodeURIComponent(row.publicId)}/restore`, {
        method: 'POST',
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error ?? 'Unable to restore the certificate.')
      }
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to restore the certificate.')
    } finally {
      setBusy(null)
    }
  }

  async function editAmount(row: Row) {
    const current = row.amountLabel ? row.amountLabel.replace(/[^0-9.]/g, '') : ''
    const input = window.prompt(`Amount paid on ${row.publicId} in USD. Leave empty to clear it.`, current)
    if (input === null) return
    const trimmed = input.trim()
    const value = trimmed === '' ? null : Number(trimmed)
    if (value !== null && (!Number.isFinite(value) || value <= 0)) {
      setError('Enter a positive number, or leave the field empty to clear the amount.')
      return
    }
    setBusy(row.publicId)
    try {
      const response = await fetch(`/api/admin/certificates/${encodeURIComponent(row.publicId)}/amount`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: value }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error ?? 'Unable to update the amount.')
      }
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update the amount.')
    } finally {
      setBusy(null)
    }
  }

  const verified = rows.filter((row) => row.status === 'VERIFIED')
  const onHomepage = new Set(verified.slice(0, HOMEPAGE_LIMIT).map((row) => row.publicId))

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Award className="size-4 text-primary" aria-hidden="true" /> Homepage achievements
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            The homepage shows the {HOMEPAGE_LIMIT} newest VERIFIED certificates. Issuing puts a card at the top;
            revoking removes it everywhere, including <code>/verify/{'{id}'}</code>. Nothing is hard-deleted — every
            change is audited.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()}>
          <RefreshCw className="size-3.5" aria-hidden="true" /> Refresh
        </Button>
      </div>

      <p className="mt-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {verified.length} verified · {rows.length - verified.length} revoked ·{' '}
        {onHomepage.size} on homepage
      </p>

      {error ? <p role="alert" className="mt-3 text-xs text-destructive">{error}</p> : null}

      <form onSubmit={(event) => void issue(event)} className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs">
          Trader email
          <input value={trader} onChange={(event) => setTrader(event.target.value)} required className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Type
          <select value={type} onChange={(event) => setType(event.target.value as CertificateType)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            {CERTIFICATE_TYPES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Account ID (optional)
          <input value={accountId} onChange={(event) => setAccountId(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Amount (optional)
          <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" size="sm" disabled={busy === 'issue' || !trader.trim()}>
            {busy === 'issue' ? 'Issuing…' : 'Add certificate to homepage'}
          </Button>
        </div>
      </form>

      <div className="mt-4 overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Trader</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Account</th>
              <th className="px-3 py-2">Amount</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Issued</th>
              <th className="px-3 py-2">Links</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">No certificates yet.</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={row.publicId} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2 font-medium">
                    {row.displayName}
                    {row.manual ? <span className="ml-2 rounded-full border border-primary/40 px-1.5 py-0.5 text-[10px] text-primary">manual</span> : null}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px]">{row.type}</td>
                  <td className="px-3 py-2">{row.accountLabel ?? '—'}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">
                    {row.amountLabel ?? (row.type === 'PAYOUT' ? <span className="text-amber-500">not set</span> : '—')}
                  </td>
                  <td className="px-3 py-2">
                    <span className={row.status === 'VERIFIED' ? 'text-highlight' : 'text-muted-foreground'}>
                      {row.status}
                    </span>
                    {onHomepage.has(row.publicId) ? (
                      <span className="ml-2 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">homepage</span>
                    ) : null}
                    {row.revokeReason ? <span className="mt-0.5 block text-[10px] text-muted-foreground">{row.revokeReason}</span> : null}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px]">{new Date(row.issuedAt).toLocaleDateString('en-GB')}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <a href={row.verifyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                        Verify <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                      <a href={row.renderUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline">
                        Image <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      {row.type === 'PAYOUT' ? (
                        <Button size="sm" variant="ghost" disabled={busy === row.publicId} onClick={() => void editAmount(row)}>
                          Amount
                        </Button>
                      ) : null}
                      <Button size="sm" variant={row.status === 'VERIFIED' ? 'destructive' : 'outline'} disabled={busy === row.publicId} onClick={() => void changeStatus(row, row.status === 'VERIFIED' ? 'revoke' : 'restore')}>
                        {busy === row.publicId ? 'Working…' : row.status === 'VERIFIED' ? 'Remove' : 'Restore'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
