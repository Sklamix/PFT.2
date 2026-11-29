'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { offerStatus } from '@/lib/offers/status'

type OfferRow = {
  id: string
  title: string
  body: string | null
  ctaLabel: string
  targetUrl: string
  tone: string
  startsAt: string | null
  endsAt: string | null
  active: boolean
  sortOrder: number
  archivedAt: string | null
  clicks: number
  purchases: number
  revenue: number
  conversion: number | null
}

type OffersResponse = { offers: OfferRow[] }

const fmt = (value: string | null) =>
  value ? new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export function OffersManagement() {
  const [offers, setOffers] = useState<OfferRow[]>([])
  const [showArchived, setShowArchived] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [ctaLabel, setCtaLabel] = useState('Learn more')
  const [targetUrl, setTargetUrl] = useState('')
  const [tone, setTone] = useState('blue')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [active, setActive] = useState(true)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/offers', { cache: 'no-store' })
      const data = (await response.json().catch(() => ({}))) as OffersResponse & { error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Unable to load offers.')
      setOffers(data.offers)
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load offers.')
    }
  }, [])

  useEffect(() => {
    // Initial data load from the admin offers API (an external system).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch result, not a synchronous render cascade
    void load()
  }, [load])

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    try {
      const response = await fetch('/api/admin/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body, ctaLabel, targetUrl, tone, startsAt, endsAt, active }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Unable to create the offer.')
      setTitle('')
      setBody('')
      setTargetUrl('')
      setActive(true)
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create the offer.')
    }
  }

  async function patch(id: string, input: Record<string, unknown>) {
    setError(null)
    try {
      const response = await fetch(`/api/admin/offers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Unable to update the offer.')
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update the offer.')
    }
  }

  const visible = offers.filter((offer) => showArchived || !offer.archivedAt)
  const hiddenCounts = offers.reduce(
    (counts, offer) => {
      if (offer.archivedAt) counts.archived += 1
      else {
        const status = offerStatus(offer).kind
        if (status === 'draft') counts.drafts += 1
        if (status === 'scheduled') counts.scheduled += 1
      }
      return counts
    },
    { drafts: 0, scheduled: 0, archived: 0 },
  )
  const hiddenTotal = hiddenCounts.drafts + hiddenCounts.scheduled + hiddenCounts.archived
  const hiddenParts = [
    hiddenCounts.drafts ? `${hiddenCounts.drafts} draft${hiddenCounts.drafts === 1 ? '' : 's'}` : null,
    hiddenCounts.scheduled ? `${hiddenCounts.scheduled} scheduled` : null,
    hiddenCounts.archived ? `${hiddenCounts.archived} archived` : null,
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Promo offers</h2>
          <p className="text-xs text-muted-foreground">Sidebar cards with click and purchase statistics.</p>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
          Include archived
        </label>
      </div>
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Period</th>
              <th className="px-3 py-2">Clicks</th>
              <th className="px-3 py-2">Purchases</th>
              <th className="px-3 py-2">Revenue</th>
              <th className="px-3 py-2">CR%</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">
                  No offers yet. Create one below.
                </td>
              </tr>
            ) : (
              visible.map((offer) => (
                <tr key={offer.id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2 font-medium">{offer.title}</td>
                  <td className="px-3 py-2">
                    {offerStatus(offer).label}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                    {fmt(offer.startsAt)} – {fmt(offer.endsAt)}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums">{offer.clicks}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{offer.purchases}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">${offer.revenue.toFixed(2)}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{offer.conversion == null ? '—' : `${offer.conversion}%`}</td>
                  <td className="flex gap-1 px-3 py-2">
                    <Button size="sm" variant="ghost" onClick={() => void patch(offer.id, { active: !offer.active })}>
                      {offer.active ? 'Deactivate' : 'Activate'}
                    </Button>
                    {!offer.archivedAt ? (
                      <Button size="sm" variant="ghost" onClick={() => void patch(offer.id, { archive: true })}>
                        Archive
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {hiddenTotal > 0 ? (
        <p className="text-xs text-muted-foreground">
          {hiddenTotal} offer(s) exist but will not appear in the sidebar: {hiddenParts.join(', ')}.
        </p>
      ) : null}

      <form onSubmit={(event) => void create(event)} className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs">
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} required className={cn('h-9 rounded-md border border-input bg-background px-2 text-sm')} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Body
          <input value={body} onChange={(event) => setBody(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          CTA label
          <input value={ctaLabel} onChange={(event) => setCtaLabel(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Target URL (https://)
          <input value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} required className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Tone
          <select value={tone} onChange={(event) => setTone(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            <option value="blue">Blue</option>
            <option value="green">Green</option>
            <option value="violet">Violet</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Starts at
          <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Ends at
          <input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
        </label>
        <label className="flex items-center gap-2 self-end text-xs">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Publish immediately
        </label>
        <div className="sm:col-span-2">
          <Button type="submit">Create offer</Button>
        </div>
      </form>
    </div>
  )
}
