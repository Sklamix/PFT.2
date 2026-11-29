'use client'

import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ActiveOffer } from '@/lib/offers/active'

/** Pure presentation: the admin preview renders this exact component. */
export function OfferCardView({ offer, imageSrc }: { offer: ActiveOffer; imageSrc?: string }) {
  const content = (
    <>
      <div className="min-w-0">
        <p className="truncate text-[12px] font-semibold text-foreground">{offer.title}</p>
        {offer.body ? <p className="line-clamp-2 text-[11px] text-[#8FA3C4]">{offer.body}</p> : null}
      </div>
      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-foreground">
        {offer.ctaLabel} <ArrowUpRight className="size-3" aria-hidden="true" />
      </span>
    </>
  )

  return (
    <div
      className={cn(
        'overflow-hidden rounded-[12px] border',
        offer.hasImage
          ? 'border-primary/30'
          : 'flex h-24 flex-col justify-between border-primary/30 bg-linear-to-br from-primary/25 via-nebula-violet/10 to-highlight/10 p-3',
      )}
    >
      {offer.hasImage ? (
        <>
          <div className="aspect-[2/1] w-full overflow-hidden bg-background">
            {/* eslint-disable-next-line @next/next/no-img-element -- banner bytes are served unoptimized by /api/offers */}
            <img
              src={imageSrc ?? `/api/offers/${offer.id}/image?v=${offer.imageUpdatedAt ?? ''}`}
              alt=""
              width={232}
              height={116}
              className="size-full object-cover"
            />
          </div>
          <div className="flex h-24 flex-col justify-between p-3">{content}</div>
        </>
      ) : (
        content
      )}
    </div>
  )
}

/** No skeleton, no retry loop: an unconfigured or unreachable offer renders nothing. */
export function PromoOfferCard() {
  const [offer, setOffer] = useState<ActiveOffer | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/offers/active', { cache: 'no-store', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { offer?: ActiveOffer | null } | null) => setOffer(data?.offer ?? null))
      .catch(() => setOffer(null))
    return () => controller.abort()
  }, [])

  if (!offer) return null

  return (
    <div className="px-3 pb-3">
      <a href={`/api/offers/${offer.id}/click`} target="_blank" rel="noopener noreferrer" className="block transition-colors hover:brightness-110">
        <OfferCardView offer={offer} />
      </a>
    </div>
  )
}
