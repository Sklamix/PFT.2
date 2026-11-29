'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Award } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CERTIFICATE_TYPES, type CertificateType } from '@/lib/certificates/types'

type IssuedCertificate = {
  publicId: string
  type: string
  status: string
  issuedAt: string
  manual: boolean
  renderUrl: string
}

export function CertificatesPanel() {
  const [trader, setTrader] = useState('')
  const [type, setType] = useState<CertificateType>('FUNDED')
  const [accountId, setAccountId] = useState('')
  const [amount, setAmount] = useState('')
  const [certificates, setCertificates] = useState<IssuedCertificate[]>([])
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    const query = trader.trim()
    if (!query) {
      setCertificates([])
      return
    }
    try {
      const response = await fetch(`/api/admin/certificates?trader=${encodeURIComponent(query)}`, { cache: 'no-store' })
      const data = (await response.json().catch(() => ({}))) as { error?: string; certificates?: IssuedCertificate[] }
      if (!response.ok) throw new Error(data.error ?? 'Unable to load certificates.')
      setCertificates(data.certificates ?? [])
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load certificates.')
    }
  }, [trader])

  useEffect(() => {
    void load()
  }, [load])

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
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
      const data = (await response.json().catch(() => ({}))) as { error?: string; renderUrl?: string }
      if (!response.ok) throw new Error(data.error ?? 'Unable to issue the certificate.')
      setPreview(data.renderUrl ?? null)
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to issue the certificate.')
    } finally {
      setLoading(false)
    }
  }

  async function revoke(publicId: string) {
    const reason = window.prompt('Reason for revoking this certificate?')
    if (!reason) return
    setError(null)
    try {
      const response = await fetch(`/api/admin/certificates/${encodeURIComponent(publicId)}/revoke`, {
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
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
        <Award className="size-4 text-primary" aria-hidden="true" /> Certificates
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">Issue any certificate type to a trader for testing.</p>
      {error ? <p role="alert" className="mt-3 text-xs text-danger">{error}</p> : null}

      <form onSubmit={(event) => void issue(event)} className="mt-4 grid gap-3 sm:grid-cols-2">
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
          <Button type="submit" disabled={loading || !trader.trim()}>{loading ? 'Issuing…' : 'Issue certificate'}</Button>
          <p className="mt-1 text-[11px] text-muted-foreground">PAYOUT without a payout record renders the generic body text.</p>
        </div>
      </form>

      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- public SVG render endpoint
        <img src={preview} alt="Issued certificate preview" className="mt-4 w-full max-w-xl rounded-lg border border-border" />
      ) : null}

      <div className="mt-5 overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
            <tr><th className="px-3 py-2">Type</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Manual</th><th className="px-3 py-2">Actions</th></tr>
          </thead>
          <tbody>
            {certificates.length === 0 ? (
              <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">No certificates for this trader yet.</td></tr>
            ) : (
              certificates.map((cert) => (
                <tr key={cert.publicId} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2 font-medium">{cert.type}</td>
                  <td className="px-3 py-2">{cert.status}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">{new Date(cert.issuedAt).toLocaleDateString('en-GB')}</td>
                  <td className="px-3 py-2">{cert.manual ? <span className="rounded-full border border-primary/40 px-2 py-0.5 text-[10px] text-primary">manual</span> : '—'}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setPreview(cert.renderUrl)}>Preview</Button>
                      {cert.status === 'VERIFIED' ? (
                        <Button size="sm" variant="ghost" onClick={() => void revoke(cert.publicId)}>Revoke</Button>
                      ) : null}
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
