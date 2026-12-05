'use client'

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import {
  CONSENT_EVENT,
  parseConsent,
  readConsentCookie,
  subscribeToConsent,
  writeConsentCookie,
  type ConsentChoice,
} from '@/lib/consent'

/**
 * Consent gate for non-essential storage and third-party analytics.
 *
 * Strictly necessary cookies (trader/admin sessions, Cloudflare Access) are
 * never touched here and keep working regardless of the choice. The banner
 * renders nothing on the server and appears only when no choice has been
 * recorded, so there is no hydration mismatch and no flash for returning users.
 */
export function ConsentBanner() {
  const [dismissed, setDismissed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  // The server cannot see document.cookie, so its snapshot says "choice made".
  // After hydration the real cookie decides; CONSENT_EVENT updates it in place.
  const hasChoice = useSyncExternalStore(subscribeToConsent, getHasChoice, getServerHasChoice)
  const visible = !hasChoice && !dismissed

  if (!visible) return null

  const choose = (choice: ConsentChoice) => {
    writeConsentCookie(choice)
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: choice }))
    setDismissed(true)
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="pft-consent-title"
      className="fixed inset-x-0 bottom-4 z-[80] flex justify-center px-4"
    >
      <section className="w-full max-w-2xl rounded-2xl border border-border/80 bg-card/95 p-5 shadow-[0_24px_70px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="pft-consent-title" className="text-sm font-semibold tracking-tight text-foreground">
              Your privacy, your call.
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
              We use essential cookies to keep you signed in. With your permission we also run
              behaviour analytics and remember a few preferences. Nothing is sold or shared for
              advertising. Read the{' '}
              <Link href="/legal/privacy" className="text-primary underline underline-offset-2 hover:brightness-110">
                privacy policy
              </Link>
              .
            </p>
          </div>
        </div>

        {expanded ? (
          <ul className="mt-4 space-y-1.5 rounded-lg border border-border/60 bg-background/40 p-3 text-xs text-muted-foreground">
            <li><span className="font-medium text-foreground">Essential:</span> sign-in sessions for traders and staff, Cloudflare Access.</li>
            <li><span className="font-medium text-foreground">Analytics:</span> anonymous first-party events and Plerdy session replay on public pages.</li>
            <li><span className="font-medium text-foreground">Preferences:</span> timezone, intro animation and offer attribution.</li>
            <li><span className="font-medium text-foreground">Never:</span> advertising cookies, cross-site tracking, form-field recording.</li>
          </ul>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => choose('all')}
            className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_0_35px_-14px_rgba(67,136,255,0.9)] transition hover:brightness-110"
          >
            Accept all
          </button>
          <button
            type="button"
            onClick={() => choose('necessary')}
            className="inline-flex h-10 items-center rounded-lg border border-border px-5 text-sm font-medium text-foreground transition hover:border-primary/50 hover:bg-primary/10"
          >
            Essential only
          </button>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
            className="ml-auto inline-flex h-10 items-center gap-1 text-xs text-muted-foreground transition hover:text-foreground"
          >
            {expanded ? 'Less' : 'Details'}
            <ChevronDown className={`size-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  )
}

const getHasChoice = () => parseConsent(readConsentCookie()) !== null
const getServerHasChoice = () => true
