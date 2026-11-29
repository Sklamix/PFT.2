'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ImageOff, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { offerStatus } from '@/lib/offers/status'
import { detectOfferImage, needsAspectWarning, readOfferImageDimensions } from '@/lib/offers/image'
import type { ActiveOffer } from '@/lib/offers/active'
import { OfferCardView } from '@/components/dashboard/promo-offer-card'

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
  hasImage: boolean
  imageUpdatedAt: string | null
  clicks: number
  purchases: number
  revenue: number
  conversion: number | null
}

type OffersResponse = { offers: OfferRow[] }

const fmt = (value: string | null) =>
  value ? new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

const ratioLabel = (width: number, height: number) => {
  const ratio = width / height
  const known = [[16, 9], [4, 3], [1, 1], [3, 2]] as const
  const match = known.find(([w, h]) => Math.abs(w / h - ratio) < 0.02)
  return match ? `${match[0]}:${match[1]}` : `${width}:${height}`
}

export function OffersManagement() {
  const [offers, setOffers] = useState<OfferRow[]>([])
  const [showArchived, setShowArchived] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [ctaLabel, setCtaLabel] = useState('Learn more')
  const [targetUrl, setTargetUrl] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [active, setActive] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [aspectWarning, setAspectWarning] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<OfferRow | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch result, not a synchronous render cascade
    void load()
  }, [load])

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  async function chooseFile(selected: File | null) {
    setFile(selected)
    setAspectWarning(null)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(selected ? URL.createObjectURL(selected) : null)
    if (!selected) return
    const mime = detectOfferImage(new Uint8Array(await selected.arrayBuffer()))
    if (!mime) {
      setError('Only PNG, JPEG and WebP images are allowed.')
      return
    }
    const dims = readOfferImageDimensions(new Uint8Array(await selected.arrayBuffer()), mime)
    if (dims && needsAspectWarning(dims.width, dims.height)) {
      setAspectWarning(`Your image is ${ratioLabel(dims.width, dims.height)} — it will be cropped to 2:1 in the sidebar.`)
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    try {
      const response = await fetch('/api/admin/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body, ctaLabel, targetUrl, startsAt, endsAt, active }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string; offer?: { id: string } }
      if (!response.ok) throw new Error(data.error ?? 'Unable to create the offer.')
      if (file && data.offer) {
        const upload = new FormData()
        upload.append('file', file)
        const imageResponse = await fetch(`/api/admin/offers/${data.offer.id}/image`, { method: 'POST', body: upload })
        const imageData = (await imageResponse.json().catch(() => ({}))) as { error?: string }
        if (!imageResponse.ok) throw new Error(imageData.error ?? 'Offer created, but the image upload failed.')
      }
      setTitle('')
      setBody('')
      setTargetUrl('')
      setActive(true)
      await chooseFile(null)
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

  async function removeImage(id: string) {
    setError(null)
    try {
      const response = await fetch(`/api/admin/offers/${id}/image`, { method: 'DELETE' })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error ?? 'Unable to remove the image.')
      }
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to remove the image.')
    }
  }

  async function removeOffer() {
    if (!deleteTarget) return
    setDeleteError(null)
    try {
      const response = await fetch(`/api/admin/offers/${deleteTarget.id}`, { method: 'DELETE' })
      const data = (await response.json().catch(() => ({}))) as { error?: string; clicks?: number; purchases?: number; hint?: string }
      if (!response.ok) {
        setDeleteError(
          `${data.error ?? 'Unable to delete this offer.'} ${data.hint ?? ''} (${data.clicks ?? 0} clicks, ${data.purchases ?? 0} purchases)`,
        )
        return
      }
      setDeleteTarget(null)
      await load()
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : 'Unable to delete the offer.')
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

  const previewOffer: ActiveOffer = {
    id: 'preview',
    title,
    body: body || null,
    ctaLabel: ctaLabel || 'Learn more',
    tone: 'blue',
    hasImage: Boolean(previewUrl),
    imageUpdatedAt: null,
  }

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
        <table className="w-full min-w-[900px] text-left text-xs">
          <thead className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Photo</th>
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
                <td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">
                  No offers yet. Create one below.
                </td>
              </tr>
            ) : (
              visible.map((offer) => (
                <tr key={offer.id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2">
                    {offer.hasImage ? (
                      // eslint-disable-next-line @next/next/no-img-element -- thumbnail of API-served bytes
                      <img
                        src={`/api/offers/${offer.id}/image?v=${offer.imageUpdatedAt ?? ''}`}
                        alt=""
                        className="h-5 w-10 rounded-sm object-cover"
                      />
                    ) : (
                      <ImageOff className="size-4 text-muted-foreground" aria-label="No image" />
                    )}
                  </td>
                  <td className="px-3 py-2 font-medium">{offer.title}</td>
                  <td className="px-3 py-2">{offerStatus(offer).label}</td>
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
                    {offer.hasImage ? (
                      <Button size="sm" variant="ghost" onClick={() => void removeImage(offer.id)}>
                        Remove image
                      </Button>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${offer.title}`}
                      onClick={() => { setDeleteTarget(offer); setDeleteError(null) }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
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

      <div className="grid gap-3 rounded-lg border border-border p-3 lg:grid-cols-[minmax(0,1fr)_232px]">
        <form onSubmit={(event) => void create(event)} className="grid gap-3 sm:grid-cols-2">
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
            Starts at
            <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            Ends at
            <input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-xs sm:col-span-2">
            Photo (2:1 banner)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => void chooseFile(event.target.files?.[0] ?? null)}
              className="text-xs"
            />
            <span className="text-[11px] text-muted-foreground">
              2:1 · export 928 × 464 px · minimum 464 × 232 px · max 2 MB · PNG, JPEG or WebP (no SVG).
            </span>
            {aspectWarning ? <span className="text-[11px] text-warning">{aspectWarning}</span> : null}
          </label>
          <label className="flex items-center gap-2 self-end text-xs sm:col-span-2">
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
            Publish immediately
          </label>
          <div className="sm:col-span-2">
            <Button type="submit">Create offer</Button>
          </div>
        </form>

        <aside className="sticky top-4 h-fit rounded-lg border border-border p-3">
          <p className="mb-2 text-[10px] uppercase tracking-widest text-muted-foreground">Preview</p>
          <div className="w-[232px]"><OfferCardView offer={previewOffer} imageSrc={previewUrl ?? undefined} /></div>
          <p className="mt-2 text-[11px] text-muted-foreground">This is exactly what traders see.</p>
          <p className="mt-2 text-xs">Visibility: {offerStatus({
            active,
            archivedAt: null,
            startsAt: startsAt || null,
            endsAt: endsAt || null,
          }).label}</p>
        </aside>
      </div>

      <Dialog open={deleteTarget != null} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete &quot;{deleteTarget?.title ?? ''}&quot;? This cannot be undone.</DialogTitle></DialogHeader>
          {deleteError ? <p role="alert" className="text-xs text-danger">{deleteError}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void removeOffer()}>Delete</Button>
            {deleteError ? (
              <Button
                variant="outline"
                onClick={() => {
                  if (!deleteTarget) return
                  void patch(deleteTarget.id, { archive: true }).then(() => setDeleteTarget(null))
                }}
              >
                Archive instead
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
