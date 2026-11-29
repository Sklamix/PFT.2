/** Truthful status for the admin offers table. The old code called every inactive offer "Scheduled". */

type OfferTiming = {
  active: boolean
  archivedAt: Date | string | null
  startsAt: Date | string | null
  endsAt: Date | string | null
}

export type OfferStatusKind = 'live' | 'draft' | 'scheduled' | 'archived'
export type OfferStatus = { kind: OfferStatusKind; label: string }

const dateValue = (value: Date | string | null): number | null => {
  if (value == null) return null
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

export function offerStatus(offer: OfferTiming, now: Date = new Date()): OfferStatus {
  if (offer.archivedAt != null) return { kind: 'archived', label: 'Archived' }
  if (!offer.active) return { kind: 'draft', label: 'Draft (not published)' }
  const start = dateValue(offer.startsAt)
  const end = dateValue(offer.endsAt)
  if (start != null && start > now.getTime()) {
    const text = new Date(start).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
    return { kind: 'scheduled', label: `Scheduled (starts ${text})` }
  }
  if (end != null && end < now.getTime()) return { kind: 'draft', label: 'Draft (not published)' }
  return { kind: 'live', label: 'Live' }
}
