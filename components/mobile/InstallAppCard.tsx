'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { Download } from 'lucide-react'

import { MOBILE_COPY } from '@/lib/mobile/copy'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function subscribeNoop() {
  return () => {}
}

function iosSnapshot() {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function InstallAppCard() {
  const ios = useSyncExternalStore(subscribeNoop, iosSnapshot, () => false)
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  if (!ios && !promptEvent) return null

  return (
    <section className="m-panel p-4">
      <h2 className="m-eyebrow !mb-2">{MOBILE_COPY.more.installTitle}</h2>
      <p className="text-xs leading-relaxed text-[#8fa3c4]">
        {ios ? MOBILE_COPY.more.installIos : MOBILE_COPY.more.installAndroid}
      </p>
      {promptEvent ? (
        <button
          type="button"
          onClick={() => {
            void promptEvent.prompt()
            setPromptEvent(null)
          }}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[11px] border border-[#4388ff] text-sm font-semibold text-[#4388ff]"
        >
          <Download aria-hidden className="h-4 w-4" />
          {MOBILE_COPY.more.installButton}
        </button>
      ) : null}
    </section>
  )
}
