'use client'

import { useEffect, useState } from 'react'
import { BrandLogo } from '@/components/brand-logo'

type Status = 'idle' | 'copied' | 'error'

function legacyCopy(value: string): boolean {
  const area = document.createElement('textarea')
  area.value = value
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  try {
    area.select()
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
  }
}

export function CopyClient() {
  const [value, setValue] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>('idle')

  useEffect(() => {
    const hash = window.location.hash
    // The value arrives in the fragment so it never reaches the server, access
    // logs or the Referer header. Clear it from both the URL and history.
    if (!hash.startsWith('#c=')) return

    let raw = hash.slice(3)
    try {
      raw = decodeURIComponent(raw)
    } catch {
      // Keep the raw fragment; it is still the exact string the email encoded.
    }
    if (!raw) return

    setValue(raw)

    let cancelled = false
    const finish = (ok: boolean) => {
      if (cancelled) return
      setStatus(ok ? 'copied' : 'error')
      window.history.replaceState(null, '', '/copy')
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(raw).then(
        () => finish(true),
        () => finish(legacyCopy(raw)),
      )
    } else {
      finish(legacyCopy(raw))
    }

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(37,99,235,0.16),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-50" />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-card/80 p-8 text-center backdrop-blur-md">
        <div className="flex justify-center">
          <BrandLogo href="/" />
        </div>
        <p aria-live="polite" className="mt-8 text-2xl font-semibold text-white">
          {status === 'copied' ? 'Copied' : status === 'error' ? 'Copy failed' : 'Nothing to copy'}
        </p>
        {value ? (
          <>
            <p className="mt-4 break-all font-mono text-sm text-muted-foreground">{value}</p>
            <p className="mt-2 text-xs text-slate-500">
              {status === 'copied'
                ? 'The value is on your clipboard.'
                : 'Select the value above and copy it manually.'}
            </p>
          </>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Open the link from your PFT email to copy a value.</p>
        )}
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className="mt-8 inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:brightness-110"
        >
          Close
        </button>
      </div>
    </main>
  )
}
