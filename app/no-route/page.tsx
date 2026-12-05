import { notFound } from 'next/navigation'

/**
 * Internal target of the Edge host gate. The proxy rewrites gated paths here
 * while keeping the original URL in the address bar; this route always throws,
 * so Next renders the branded `app/not-found.tsx` with a real 404 status.
 *
 * Visiting /no-route directly does the same thing — it is not a real page.
 */
export default function NoRoute() {
  notFound()
}
