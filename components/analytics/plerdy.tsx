'use client'

import { useSyncExternalStore } from 'react'
import Script from 'next/script'
import { hasOptionalConsent, readConsentCookie, subscribeToConsent } from '@/lib/consent'

/**
 * Plerdy behavioural analytics (heatmaps, session replay, conversion funnels).
 *
 * Loaded only on public marketing pages — never on the terminal, dashboard,
 * admin, auth or certificate pages. A session replay of the trading terminal
 * would capture balances, positions and personal data, and Plerdy has no place
 * on an authenticated surface.
 *
 * Kept out of development builds so local browsing does not land in the real
 * account's recordings.
 */
const PLERDY_SNIPPET = `
(function(w,d){
if(w.__plerdyCode)return;
w.__plerdyCode=1;
w._protocol=w.location.protocol=="https:"?"https://":"http://";
w._site_hash_code="fda6c6526f3bb28d11c0ae536a60d4a0";
w._suid=83295;
var s=d.createElement("script");
s.async=true;
s.referrerPolicy="strict-origin-when-cross-origin";
s.src="https://a.plerdy.com/public/js/click/main.js?v="+Math.random();
d.head.appendChild(s);
})(window,document);
`

const getAllowed = () => hasOptionalConsent(readConsentCookie())
const getServerAllowed = () => false

export function PlerdyScript() {
  // Session replay is non-essential: the provider script must not even be
  // requested before the visitor accepts. The banner's CONSENT_EVENT updates
  // this snapshot, so accepting starts replay in the same page view.
  const allowed = useSyncExternalStore(subscribeToConsent, getAllowed, getServerAllowed)

  if (process.env.NODE_ENV !== 'production' || !allowed) return null

  return (
    <Script
      id="plerdy"
      strategy="afterInteractive"
      data-plerdy_code="1"
      dangerouslySetInnerHTML={{ __html: PLERDY_SNIPPET }}
    />
  )
}
