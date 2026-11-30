'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { detectNewTickets } from '@/lib/support/desk'

/**
 * New-ticket alerts for the staff support desk.
 *
 * The desk already polls its queue; this hook turns consecutive snapshots into
 * an alert list without a second request. Three signals fire together, because
 * an agent is not always looking at the tab:
 *
 *  - an in-app toast (always, while the tab is visible),
 *  - a browser notification (only when the tab is hidden and permission was
 *    granted — a visible tab already has the toast),
 *  - the unread count in the document title, so the tab strip shows it.
 *
 * Nothing is alerted on the first snapshot: a reload must not replay the
 * backlog. The `since` floor covers a slow first poll that lands after mount.
 */

export type DeskAlert = {
  publicId: string
  subject: string
  trader: string
  at: number
}

type AlertTicket = {
  publicId: string
  subject: string
  createdAt: string
  trader: { name: string | null; email: string }
}

const SOUND_KEY = 'pft:support-alert-sound'
const MAX_ALERTS = 4
const FIRST_POLL_GRACE_MS = 60_000

type PermissionState = NotificationPermission | 'unsupported'

let audioContext: AudioContext | null = null

/** Two short tones. Best-effort: autoplay policy or a missing API must never throw. */
function playChime() {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    audioContext ??= new Ctor()
    if (audioContext.state === 'suspended') void audioContext.resume()
    const start = audioContext.currentTime
    for (const [index, frequency] of [880, 1174].entries()) {
      const oscillator = audioContext.createOscillator()
      const gain = audioContext.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, start + index * 0.12)
      gain.gain.exponentialRampToValueAtTime(0.07, start + index * 0.12 + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + index * 0.12 + 0.14)
      oscillator.connect(gain)
      gain.connect(audioContext.destination)
      oscillator.start(start + index * 0.12)
      oscillator.stop(start + index * 0.12 + 0.16)
    }
  } catch {
    // Sound is a nicety; the toast is the actual signal.
  }
}

function readSoundPreference(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) === '1'
  } catch {
    return false
  }
}

export function useDeskAlerts(tickets: readonly AlertTicket[], enabled = true) {
  const [alerts, setAlerts] = useState<DeskAlert[]>([])
  const [unseen, setUnseen] = useState(0)
  const [soundOn, setSoundOn] = useState(false)
  const [permission, setPermission] = useState<PermissionState>('unsupported')

  const seenRef = useRef<Set<string> | null>(null)
  const mountedAtRef = useRef(0)
  const originalTitleRef = useRef('')
  const soundOnRef = useRef(false)

  useEffect(() => {
    mountedAtRef.current = Date.now()
    originalTitleRef.current = document.title
    // Read after mount, not in a lazy initialiser: these values exist only in
    // the browser, and reading them during render would break SSR hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSoundOn(readSoundPreference())
    setPermission(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  }, [])

  useEffect(() => {
    soundOnRef.current = soundOn
  }, [soundOn])

  useEffect(() => {
    if (!enabled || tickets.length === 0) return

    if (seenRef.current === null) {
      seenRef.current = new Set(tickets.map((ticket) => ticket.publicId))
      return
    }

    const since = mountedAtRef.current - FIRST_POLL_GRACE_MS
    const fresh = detectNewTickets(seenRef.current, tickets, since)
    for (const ticket of tickets) seenRef.current.add(ticket.publicId)
    if (fresh.length === 0) return

    setAlerts((current) => {
      const incoming: DeskAlert[] = fresh.map((ticket) => ({
        publicId: ticket.publicId,
        subject: ticket.subject,
        trader: ticket.trader.name || ticket.trader.email,
        at: Date.now(),
      }))
      const merged = [...incoming, ...current]
      const deduped = merged.filter(
        (alert, index) => merged.findIndex((candidate) => candidate.publicId === alert.publicId) === index,
      )
      return deduped.slice(0, MAX_ALERTS)
    })
    setUnseen((count) => count + fresh.length)

    if (soundOnRef.current) playChime()

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
      for (const ticket of fresh.slice(0, 3)) {
        try {
          new Notification('New support ticket', {
            body: `${ticket.trader.name || ticket.trader.email}: ${ticket.subject}`,
            tag: ticket.publicId,
          })
        } catch {
          // Some browsers reject notifications from a background tab; the toast still fires.
        }
      }
    }
  }, [tickets, enabled])

  // Tab-strip counter. Restores the original title on unmount so leaving the
  // desk does not leave a stale "(3)" on every other page.
  useEffect(() => {
    if (!originalTitleRef.current) return
    document.title = unseen > 0 ? `(${unseen}) ${originalTitleRef.current}` : originalTitleRef.current
  }, [unseen])

  useEffect(() => {
    const original = originalTitleRef.current
    return () => {
      if (original) document.title = original
    }
  }, [])

  const dismiss = useCallback((publicId: string) => {
    setAlerts((current) => current.filter((alert) => alert.publicId !== publicId))
    setUnseen((count) => Math.max(0, count - 1))
  }, [])

  const dismissAll = useCallback(() => {
    setAlerts([])
    setUnseen(0)
  }, [])

  const toggleSound = useCallback(async () => {
    const next = !soundOnRef.current
    soundOnRef.current = next
    setSoundOn(next)
    try {
      window.localStorage.setItem(SOUND_KEY, next ? '1' : '0')
    } catch {
      // Private mode: the preference just does not survive a reload.
    }
    if (!next) return

    playChime()
    if (typeof Notification === 'undefined') return
    if (Notification.permission === 'default') {
      try {
        const result = await Notification.requestPermission()
        setPermission(result)
      } catch {
        setPermission(Notification.permission)
      }
    } else {
      setPermission(Notification.permission)
    }
  }, [])

  return { alerts, unseen, dismiss, dismissAll, soundOn, toggleSound, permission }
}
