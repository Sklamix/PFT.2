'use client'

import { useEffect } from 'react'

/** Registers the terminal-only service worker. Login works without a session too. */
export function MobilePwa() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    void navigator.serviceWorker.register('/m-sw.js', { scope: '/m/' }).catch(() => {
      // Offline support is best-effort; the terminal still works online.
    })
  }, [])

  return null
}
