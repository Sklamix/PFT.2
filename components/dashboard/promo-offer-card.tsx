'use client'

import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

type ActiveOffer = {
  id: string
  title: string
  body: string | null
  ctaLabel: string
  tone: string
}

const TONES: Record<string, string> = {
  blue: 'from-primary/25 to-highlight/10 border-primary/30',
  green: 'from-emerald-500/25 to-emerald-300/10 border-emerald-500/30',
  violet: 'from-nebula-violet/25 to-primary/10 border-nebula-violet/30',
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
      <a
        href={`/api/offers/${offer.id}/click`}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'flex h-24 flex-col justify-between rounded-[12px] border bg-linear-to-br p-3 transition-colors hover:brightness-110',
          TONES[offer.tone] ?? TONES.blue,
        )}
      >
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold text-foreground">{offer.title}</p>
          {offer.body ? <p className="line-clamp-2 text-[11px] text-[#8FA3C4]">{offer.body}</p> : null}
        </div>
        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-foreground">
          {offer.ctaLabel} <ArrowUpRight className="size-3" aria-hidden="true" />
        </span>
      </a>
    </div>
  )
}
