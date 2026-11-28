'use client'

import dynamic from 'next/dynamic'

/**
 * The realtime demo cannot be server-rendered: `createRealtimeClient` needs a
 * WebSocket URL from NEXT_PUBLIC_NEON_REALTIME_URL, and constructing it during
 * SSR threw on every production request. `ssr: false` keeps it browser-only.
 */
const LiveNotesClient = dynamic(() => import('./live-notes-client'), {
  ssr: false,
  loading: () => <p role="status">Loading live notes…</p>,
})

export default function LiveNotesPage() {
  return (
    <main>
      <h1>Live notes (Neon Realtime)</h1>
      <LiveNotesClient />
    </main>
  )
}
