'use client'

import { ArrowUpRight, BadgeCheck } from 'lucide-react'
import { SectionHeading } from '@/components/section-heading'
import { trackEvent } from '@/lib/analytics/track'
import type { PublicCertificate, PublicPayout } from '@/lib/stats/types'
import { usePublicStats } from '@/lib/stats/use-public-stats'
import { cn } from '@/lib/utils'

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
})

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function PayoutCard({
  payout,
  duplicate,
  fluid,
}: {
  payout: PublicPayout
  duplicate?: boolean
  fluid?: boolean
}) {
  return (
    <li
      aria-hidden={duplicate || undefined}
      className={cn(
        'home-card group relative flex items-center gap-3.5 overflow-hidden rounded-2xl border border-white/10 bg-[#07101c]/70 px-4 py-4 backdrop-blur-xl',
        fluid ? 'w-full' : 'w-[19rem] shrink-0 sm:w-[20rem]',
      )}
    >
      <span className="pointer-events-none absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-primary/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 font-mono text-[11px] text-primary shadow-[inset_0_0_20px_rgba(59,130,246,0.14)]">
        {payout.countryCode}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-sm font-semibold text-white">
          {payout.traderName}
          <BadgeCheck className="size-3.5 text-highlight" aria-label="Verified payout" />
        </p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {compactUsd.format(payout.accountSize)} account · {payout.payoutMethod}
        </p>
      </div>
      <div className="text-right">
        <p className="font-mono text-[15px] font-semibold tabular-nums text-highlight">{usd.format(payout.payoutAmount)}</p>
        {payout.certificateId ? (
          <a
            href={`/verify/${payout.certificateId}`}
            // The marquee duplicates every card for the seamless loop; those copies
            // are aria-hidden, so their links must stay out of the tab order.
            tabIndex={duplicate ? -1 : undefined}
            onClick={() => trackEvent('proof_verify_click', { from: 'card' })}
            className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] uppercase tracking-[0.18em] text-highlight/85 underline-offset-2 transition hover:text-highlight hover:underline"
          >
            Verify
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
        ) : (
          <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground/80">paid</p>
        )}
      </div>
    </li>
  )
}

function CertificateCard({ certificate }: { certificate: PublicCertificate }) {
  return (
    <li className="home-card group relative flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md">
      <span className="pointer-events-none absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-primary/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-10 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary">
          <BadgeCheck className="size-5" aria-hidden="true" />
        </span>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {dateFormat.format(new Date(certificate.achievedAt))}
        </p>
      </div>
      <div>
        <p className="text-sm font-semibold text-white">{certificate.label}</p>
        <p className="mt-1 text-sm text-slate-300">{certificate.displayName}</p>
        {certificate.accountLabel ? (
          <p className="mt-1 font-mono text-xs text-muted-foreground">{certificate.accountLabel}</p>
        ) : null}
      </div>
      <a
        href={`/verify/${certificate.publicId}`}
        onClick={() => trackEvent('proof_verify_click', { from: 'certificate' })}
        className="inline-flex items-center gap-1 self-start text-[11px] uppercase tracking-[0.18em] text-highlight/85 underline-offset-2 transition hover:text-highlight hover:underline"
      >
        Verify certificate
        <ArrowUpRight className="size-3" aria-hidden="true" />
      </a>
    </li>
  )
}

export function PayoutProofs() {
  const { payouts, certificates } = usePublicStats()
  const cards = payouts.slice(0, 12)
  const proofCards = certificates.slice(0, 6)

  // An empty heading above half a screen of nothing is worse than no section.
  if (cards.length === 0 && proofCards.length === 0) return null

  const useMarquee = cards.length >= 5
  const marquee = [...cards, ...cards]
  const showPayouts = cards.length > 0

  return (
    <section
      id="payouts"
      aria-labelledby="payouts-heading"
      data-home-reveal
      className="relative overflow-hidden border-b border-white/5 py-16 sm:py-20"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(37,99,235,0.18),transparent_58%)]" />
      <div className="pointer-events-none absolute -left-48 top-0 size-[28rem] rounded-full bg-primary/10 blur-[110px]" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-60" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <SectionHeading
          id="payouts-heading"
          eyebrow={showPayouts ? 'The PFT standard' : 'Verified achievements'}
          title={showPayouts ? 'Clear terms. No fine print.' : 'Real traders. Verifiable records.'}
          description={
            showPayouts
              ? 'Simulated capital, a transparent profit split, weekly payouts and no time limits — the same conditions for every trader.'
              : 'Every certificate carries a public ID you can open and check in seconds.'
          }
          align="left"
        />

        {showPayouts ? (
          <>
            <div className="mt-10 flex items-center justify-between gap-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Recent payouts</p>
              <p className="hidden items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground/80 sm:flex">
                <span className="size-1.5 rounded-full bg-highlight" />
                Crypto · bank wire
              </p>
            </div>
            {useMarquee ? (
              <div className="relative mt-4 overflow-hidden mask-[linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
                <ul className="animate-marquee flex w-max gap-3.5" aria-label="Recent payouts">
                  {marquee.map((payout, index) => (
                    <PayoutCard key={`${payout.id}-${index}`} payout={payout} duplicate={index >= cards.length} />
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" aria-label="Recent payouts">
                {cards.map((payout) => (
                  <PayoutCard key={payout.id} payout={payout} fluid />
                ))}
              </ul>
            )}
          </>
        ) : (
          <ul className="mt-10 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Verified certificates">
            {proofCards.map((certificate) => (
              <CertificateCard key={certificate.publicId} certificate={certificate} />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
