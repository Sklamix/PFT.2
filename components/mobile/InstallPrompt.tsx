'use client'

import { useCallback, useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { trackEvent } from '@/lib/analytics/track'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: string }>
}

const VISITS_KEY = 'pft.install.visits'
const DONE_KEY = 'pft.install.done'
const DISMISSED_KEY = 'pft.install.dismissed'
const SHOW_DELAY_MS = 25_000
const DISMISS_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

/**
 * Install affordance for the /m PWA. Android/Chrome gets the native prompt;
 * iOS Safari has no beforeinstallprompt, so it gets the Share-sheet instruction.
 * No service worker and no offline promise — standalone mode works without one.
 */
export function InstallPrompt() {
  const [ready, setReady] = useState(false)
  const [ios, setIos] = useState(false)
  const [deferred, setDeferred] = useState<InstallEvent | null>(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (window.localStorage.getItem(DONE_KEY) === '1') return
    const dismissedAt = Number(window.localStorage.getItem(DISMISSED_KEY) ?? 0)
    if (dismissedAt > 0 && Date.now() - dismissedAt < DISMISS_WINDOW_MS) return

    const visits = Number(window.localStorage.getItem(VISITS_KEY) ?? 0) + 1
    window.localStorage.setItem(VISITS_KEY, String(visits))

    const ua = window.navigator.userAgent
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1)

    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferred(event as InstallEvent)
    }
    const onInstalled = () => {
      window.localStorage.setItem(DONE_KEY, '1')
      setHidden(true)
      setDeferred(null)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    // Second visit shows it right away; the first waits inside a timer so the
    // effect body never sets state synchronously during mount.
    const timer = window.setTimeout(() => {
      setIos(isIOS)
      setReady(true)
    }, visits >= 2 ? 0 : SHOW_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const dismiss = useCallback(() => {
    trackEvent('terminal_install_dismissed')
    window.localStorage.setItem(DISMISSED_KEY, String(Date.now()))
    setHidden(true)
  }, [])

  const install = useCallback(async () => {
    trackEvent('terminal_install_click')
    if (!deferred) return
    try {
      await deferred.prompt()
      const choice = await deferred.userChoice
      if (choice.outcome === 'accepted') window.localStorage.setItem(DONE_KEY, '1')
    } finally {
      setDeferred(null)
      setHidden(true)
    }
  }, [deferred])

  // On iOS there is no native prompt; the instruction replaces the button.
  if (hidden || !ready || (!ios && !deferred)) return null

  return (
    <div
      role="region"
      aria-label="Install PFT Terminal"
      className="fixed inset-x-3 z-40 mx-auto max-w-md rounded-[14px] border border-border bg-card/95 p-3 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
      style={{ bottom: 'calc(72px + env(safe-area-inset-bottom))' }}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-primary/25 bg-primary/10">
          <Download className="size-4 text-primary" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">Keep the terminal close</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {ios
              ? 'Tap Share, then Add to Home Screen to open it full-screen.'
              : 'Install PFT Terminal for a full-screen view on this device.'}
          </p>
          <div className="mt-2 flex items-center gap-3">
            {!ios && (
              <button
                type="button"
                onClick={() => void install()}
                className="min-h-9 rounded-[10px] bg-primary px-4 text-xs font-semibold text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
              >
                Install
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              className="min-h-9 px-2 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install suggestion"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
