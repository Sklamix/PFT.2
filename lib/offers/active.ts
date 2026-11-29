import type { PromoOffer } from '@prisma/client'

export type ActiveOffer = Pick<PromoOffer, 'id' | 'title' | 'body' | 'ctaLabel' | 'tone'> & {
  hasImage: boolean
  imageUpdatedAt: string | null
}

/** An offer is visible only when active, not archived and inside its date window. */
export function isOfferVisible(offer: PromoOffer, now: Date = new Date()): boolean {
  if (!offer.active || offer.archivedAt != null) return false
  if (offer.startsAt && offer.startsAt.getTime() > now.getTime()) return false
  if (offer.endsAt && offer.endsAt.getTime() < now.getTime()) return false
  return true
}

/** Earliest sortOrder wins; a newer offer breaks ties. */
export function selectActiveOffer(offers: PromoOffer[], now: Date = new Date()): PromoOffer | null {
  const visible = offers.filter((offer) => isOfferVisible(offer, now))
  visible.sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.getTime() - a.createdAt.getTime())
  return visible[0] ?? null
}

export function toActiveOffer(offer: PromoOffer): ActiveOffer {
  // targetUrl is deliberately omitted: clicks must go through /api/offers/[id]/click.
  return {
    id: offer.id,
    title: offer.title,
    body: offer.body,
    ctaLabel: offer.ctaLabel,
    tone: offer.tone,
    hasImage: Boolean(offer.imageBytes),
    imageUpdatedAt: offer.imageUpdatedAt?.toISOString() ?? null,
  }
}
