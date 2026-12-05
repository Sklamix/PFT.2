'use client'

import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { ArrowUpRight, BadgeCheck, MoveHorizontal } from 'lucide-react'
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
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Verify certificate (opens in a new tab)"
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

function CertificateCard({
  certificate,
  duplicate,
  fluid,
}: {
  certificate: PublicCertificate
  duplicate?: boolean
  fluid?: boolean
}) {
  // The real artwork, not a lookalike: the same self-contained SVG that /verify
  // serves. Fonts, signature and QR are data URIs, so it renders inside <img>.
  const renderUrl = `/api/certificates/${encodeURIComponent(certificate.publicId)}/render`

  return (
    <li
      aria-hidden={duplicate || undefined}
      className={cn(
        'home-card group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md',
        // In the grid the card fills its column; in the conveyor it needs a fixed
        // width, otherwise the loop period differs per card and the seam jumps.
        fluid ? 'w-full' : 'w-[19rem] shrink-0 sm:w-[20rem]',
      )}
    >
      <span className="pointer-events-none absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-primary/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="flex min-w-0 flex-1 flex-col gap-4">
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
          {certificate.amountLabel ? (
            // Payout cards answer "how much was actually paid" first; the amount
            // comes from the Payout row, or from the manual issue record.
            <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-highlight">{certificate.amountLabel}</p>
          ) : certificate.accountLabel ? (
            <p className="mt-1 font-mono text-xs text-muted-foreground">{certificate.accountLabel}</p>
          ) : null}
        </div>
        <a
          href={`/verify/${certificate.publicId}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Verify certificate (opens in a new tab)"
          tabIndex={duplicate ? -1 : undefined}
          onClick={() => trackEvent('proof_verify_click', { from: 'certificate' })}
          className="inline-flex items-center gap-1 self-start text-[11px] uppercase tracking-[0.18em] text-highlight/85 underline-offset-2 transition hover:text-highlight hover:underline"
        >
          Verify certificate
          <ArrowUpRight className="size-3" aria-hidden="true" />
        </a>
      </div>

      {/* The empty half of the card, filled with the certificate itself. It
          duplicates the link above, so it is decorative for assistive tech and
          stays out of the tab order. */}
      <a
        href={`/verify/${certificate.publicId}`}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={-1}
        aria-hidden="true"
        className="relative w-[104px] shrink-0 -rotate-2 overflow-hidden rounded-lg border border-white/10 shadow-[0_10px_30px_-16px_rgb(0_0_0/0.9)] transition-transform duration-300 group-hover:rotate-0 lg:w-[132px]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- public SVG render endpoint; the optimiser cannot shrink an SVG */}
        <img
          src={renderUrl}
          alt=""
          width={1500}
          height={1000}
          loading="lazy"
          decoding="async"
          className="h-auto w-full"
        />
      </a>
    </li>
  )
}

type ConveyorDrag = {
  pointerId: number
  startX: number
  startY: number
  lastX: number
  lastAt: number
  lastDx: number
  lastElapsed: number
  axis: 'x' | 'y' | null
}

const CONVEYOR_COPIES = [0, 1, 2] as const

/**
 * Endless horizontal loop. Three copies, one rAF owner of the transform.
 *
 * Two copies are not enough: at the four-certificate threshold the period is
 * ~1320px while the container reaches 1600px on 2xl, which would open a hole on
 * the right at offset ≈ period.
 */
function CertificateConveyor({ certificates }: { certificates: PublicCertificate[] }) {
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const firstCopy = useRef<HTMLUListElement>(null)
  const secondCopy = useRef<HTMLUListElement>(null)

  const offset = useRef(0)
  const velocity = useRef(0)
  const period = useRef(0)
  const paused = useRef(false)
  const dragging = useRef(false)
  const reduced = useRef(false)
  const drag = useRef<ConveyorDrag | null>(null)
  const suppressClick = useRef(false)

  const measure = useCallback(() => {
    if (!firstCopy.current || !secondCopy.current) return
    // Not scrollWidth / copies: that is half a gap short of the real period and
    // the seam jumps ~7px on every lap.
    const length = secondCopy.current.offsetLeft - firstCopy.current.offsetLeft
    if (length > 0) period.current = length
  }, [])

  useEffect(() => {
    offset.current = 0
    measure()
    const observer = new ResizeObserver(measure)
    if (firstCopy.current) observer.observe(firstCopy.current)
    if (secondCopy.current) observer.observe(secondCopy.current)
    return () => observer.disconnect()
  }, [measure, certificates.length])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      reduced.current = media.matches
    }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    let frame = 0
    let last = performance.now()

    const tick = (now: number) => {
      // Clamp dt so a backgrounded tab does not teleport the track on return.
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now

      // 22 px/s is a full lap of six cards (~1990px) in ~90s: slow, but never
      // frozen — a stopped conveyor reads as broken.
      const cruise = dragging.current || reduced.current ? 0 : paused.current ? 5.5 : 22
      offset.current += (velocity.current + cruise) * dt
      velocity.current *= Math.exp(-2.4 * dt)
      if (Math.abs(velocity.current) < 1) velocity.current = 0

      const length = period.current
      // ((x % p) + p) % p, not x % p: dragging right makes offset negative and a
      // plain modulo would snap to the end of the track.
      if (length > 0) offset.current = ((offset.current % length) + length) % length

      if (track.current) track.current.style.transform = `translate3d(${-offset.current}px, 0, 0)`
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastAt: event.timeStamp,
      lastDx: 0,
      lastElapsed: 16,
      axis: null,
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const session = drag.current
    if (!session || session.pointerId !== event.pointerId) return

    if (!session.axis) {
      const totalX = event.clientX - session.startX
      const totalY = event.clientY - session.startY
      if (Math.hypot(totalX, totalY) < 6) return
      // Same axis test as the planet: a vertical gesture belongs to the page.
      session.axis = Math.abs(totalX) >= Math.abs(totalY) ? 'x' : 'y'
      if (session.axis === 'y') return
      dragging.current = true
      velocity.current = 0
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (session.axis !== 'x') return

    const dx = event.clientX - session.lastX
    const elapsed = Math.max(event.timeStamp - session.lastAt, 8)
    offset.current -= dx
    session.lastDx = dx
    session.lastElapsed = elapsed
    session.lastX = event.clientX
    session.lastAt = event.timeStamp
  }

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const session = drag.current
    if (!session || session.pointerId !== event.pointerId) return
    drag.current = null

    const wasDragging = dragging.current
    dragging.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    if (!wasDragging) return

    // A drag that ends on a card must not also open it.
    suppressClick.current = true
    window.setTimeout(() => {
      suppressClick.current = false
    }, 0)

    if (!cancelled) {
      const fling = (-session.lastDx / session.lastElapsed) * 1000
      velocity.current = Math.max(-1600, Math.min(1600, fling))
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    // Nudge through velocity, not offset: the transform is rewritten every frame.
    event.preventDefault()
    velocity.current = event.key === 'ArrowLeft' ? -600 : 600
  }

  return (
    <div className="mt-4">
      <div
        ref={viewport}
        role="group"
        aria-label="Verified certificates — drag or use the arrow keys"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finishDrag(event)}
        onPointerCancel={(event) => finishDrag(event, true)}
        onPointerEnter={() => {
          paused.current = true
        }}
        onPointerLeave={() => {
          paused.current = false
        }}
        onFocusCapture={() => {
          paused.current = true
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) paused.current = false
        }}
        onKeyDown={onKeyDown}
        onClickCapture={(event) => {
          if (!suppressClick.current) return
          event.preventDefault()
          event.stopPropagation()
        }}
        className="relative cursor-grab touch-pan-y overflow-hidden outline-none mask-[linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent)] active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <div ref={track} className="flex w-max will-change-transform">
          {CONVEYOR_COPIES.map((copy) => (
            <ul
              key={copy}
              ref={copy === 0 ? firstCopy : copy === 1 ? secondCopy : undefined}
              className="flex gap-3.5"
            >
              {certificates.map((certificate) => (
                <CertificateCard
                  key={`${certificate.publicId}-${copy}`}
                  certificate={certificate}
                  duplicate={copy > 0}
                />
              ))}
            </ul>
          ))}
        </div>
      </div>

      <p className="mt-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground/70">
        <MoveHorizontal className="size-3.5 text-primary" aria-hidden="true" />
        Drag to browse · hover to slow down
      </p>
    </div>
  )
}

/**
 * Shown when there is nothing published yet. The footer links to `#payouts`, so the anchor must
 * resolve even before the first certificate exists — and the question "how do I actually get
 * paid" deserves an answer on the landing page rather than only in the Help Center.
 */
function PayoutTermsSection() {
  return (
    <section
      id="payouts"
      aria-labelledby="payouts-heading"
      className="relative overflow-hidden border-b border-white/5 py-16 sm:py-20"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(37,99,235,0.18),transparent_58%)]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <SectionHeading
          id="payouts-heading"
          eyebrow="Payouts"
          title="How payouts work"
          description="Funded accounts keep 80% of the profit and can request a withdrawal every 7 days, counted from the first trade on the funded account."
        />
        <ul className="mx-auto mt-10 grid max-w-4xl gap-3 text-sm sm:grid-cols-3">
          {[
            '80% profit split, paid from simulated trading results',
            'Withdrawals requested weekly, no time limit on the evaluation',
            'Conditions published in full — profitable days, consistency, window',
          ].map((line) => (
            <li
              key={line}
              className="rounded-2xl border border-white/10 bg-white/[0.025] px-4 py-4 leading-relaxed text-slate-300"
            >
              {line}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-center text-sm">
          <a
            href="/help"
            className="inline-flex items-center gap-1.5 text-primary underline-offset-4 transition hover:underline"
          >
            Read the payout conditions
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </p>
      </div>
    </section>
  )
}

export function PayoutProofs() {
  const { payouts, certificates } = usePublicStats()
  const cards = payouts.slice(0, 12)
  const proofCards = certificates.slice(0, 6)

  // An empty heading above half a screen of nothing is worse than no section — but the footer
  // links here, so the anchor has to resolve. Fall back to the payout terms, which are true
  // whether or not a single certificate has been published yet.
  if (cards.length === 0 && proofCards.length === 0) return <PayoutTermsSection />

  const useMarquee = cards.length >= 5
  const marquee = [...cards, ...cards]
  const showPayouts = cards.length > 0
  const showConveyor = proofCards.length >= 4

  return (
    <section
      id="payouts"
      aria-labelledby="payouts-heading"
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
        ) : null}

        {/* Certificates are their own block, not the else-branch of the payouts.
            One payout proof used to delete the whole certificate section. */}
        {proofCards.length > 0 ? (
          <div className={showPayouts ? 'mt-14' : 'mt-10'}>
            {showPayouts ? (
              <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                Verified certificates
              </p>
            ) : null}
            {showConveyor ? (
              <CertificateConveyor certificates={proofCards} />
            ) : (
              <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Verified certificates">
                {proofCards.map((certificate) => (
                  <CertificateCard key={certificate.publicId} certificate={certificate} fluid />
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </section>
  )
}
