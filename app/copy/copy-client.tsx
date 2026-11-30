'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BrandLogo } from '@/components/brand-logo'

type Status = 'idle' | 'copying' | 'copied' | 'manual'

const COPY_TIMEOUT_MS = 1200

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
  const valueRef = useRef<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const finish = useCallback((ok: boolean) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setStatus(ok ? 'copied' : 'manual')
    window.history.replaceState(null, '', '/copy')
  }, [])

  const copyNow = useCallback(() => {
    const raw = valueRef.current
    if (!raw) return
    setStatus('copying')
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => finish(false), COPY_TIMEOUT_MS)
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(raw).then(
        () => finish(true),
        () => finish(legacyCopy(raw)),
      )
    } else {
      finish(legacyCopy(raw))
    }
  }, [finish])

  useEffect(() => {
    const hash = window.location.hash
    // The value arrives in the fragment so it never reaches the server, access
    // logs or the Referer header. Clear it from both the URL and history once read.
    if (!hash.startsWith('#c=')) return

    let raw = hash.slice(3)
    try {
      raw = decodeURIComponent(raw)
    } catch {
      // Keep the raw fragment; it is still the exact string the email encoded.
    }
    if (!raw) return

    valueRef.current = raw
    setValue(raw)
    copyNow()

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [copyNow])

  useEffect(() => {
    if (status === 'manual') inputRef.current?.select()
  }, [status])

  const heading =
    value === null ? 'Nothing to copy' : status === 'copied' ? 'Copied' : status === 'manual' ? 'Copy' : 'Copying…'

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(37,99,235,0.16),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-50" />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-card/80 p-8 text-center backdrop-blur-md">
        <div className="flex justify-center">
          <BrandLogo href="/" />
        </div>
        <p aria-live="polite" className="mt-8 text-2xl font-semibold text-white">
          {heading}
        </p>
        {value !== null ? (
          <>
            <input
              ref={inputRef}
              readOnly
              value={value}
              onFocus={(event) => event.currentTarget.select()}
              aria-label="Value to copy"
              className="mt-4 w-full break-all rounded-lg border border-white/10 bg-background px-3 py-2 text-center font-mono text-sm text-white outline-none focus:border-primary/50"
            />
            <p className="mt-2 text-xs text-slate-500">
              {status === 'copied'
                ? 'The value is on your clipboard.'
                : status === 'manual'
                  ? 'Select the value and press Ctrl/Cmd+C.'
                  : 'Copying the value…'}
            </p>
            {status === 'manual' ? (
              <button
                type="button"
                onClick={() => void copyNow()}
                className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:brightness-110"
              >
                Copy
              </button>
            ) : null}
          </>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Open the link from your PFT email to copy a value.</p>
        )}
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className="mt-8 inline-flex h-11 w-full items-center justify-center rounded-lg border border-white/15 px-6 text-sm font-medium text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
        >
          Close
        </button>
      </div>
    </main>
  )
}
