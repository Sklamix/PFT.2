'use client'

import { useState } from 'react'

type PushState = 'unknown' | 'on' | 'off' | 'unsupported'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const normalized = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(normalized)
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

/** Keeps Web Push available in the Capacitor staff app after the desk redesign. */
export function StaffPushToggle() {
  const [state, setState] = useState<PushState>('unknown')
  const [busy, setBusy] = useState(false)

  async function enable() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setState('unsupported')
      return
    }
    setBusy(true)
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setState('off')
        return
      }
      const registration = await navigator.serviceWorker.register('/staff-sw.js')
      await navigator.serviceWorker.ready
      const { publicKey } = await (await fetch('/api/support/push/subscribe', { cache: 'no-store' })).json()
      if (!publicKey) {
        setState('unsupported')
        return
      }
      const existing = await registration.pushManager.getSubscription()
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }))
      const response = await fetch('/api/support/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      })
      setState(response.ok ? 'on' : 'off')
    } catch {
      setState('off')
    } finally {
      setBusy(false)
    }
  }

  const label =
    state === 'on'
      ? 'Push увімкнено ✓'
      : state === 'unsupported'
        ? 'Push недоступний'
        : state === 'off'
          ? 'Push вимкнено — увімкнути'
          : 'Увімкнути push про нові тікети'

  return (
    <button
      type="button"
      onClick={() => void enable()}
      disabled={busy || state === 'on' || state === 'unsupported'}
      className="rounded-full border border-border bg-card px-3 py-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground disabled:cursor-default disabled:opacity-60"
    >
      {busy ? 'Підключення…' : label}
    </button>
  )
}
