'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Apple, ChevronDown, Download as DownloadIcon, Smartphone, Sparkles } from 'lucide-react'
import { trackEvent } from '@/lib/analytics/track'

// Published by terminal-app/rebuild-apk.sh together with terminal-release.json.
const APK_URL = '/downloads/pft-terminal.apk'
const APK_AVAILABLE = true

// Native Kotlin/Compose build (terminal-native/). Debug-signed with its own
// application id, so it installs alongside the WebView terminal instead of
// replacing it.
const NATIVE_APK_URL = '/downloads/pft-terminal-native.apk'
const NATIVE_APK_AVAILABLE = true

const IOS_STEPS = ['1. Відкрий у Safari', '2. Натисни Share', '3. Add to Home Screen'] as const

export function DownloadMenu() {
  const [open, setOpen] = useState(false)
  const [iosOpen, setIosOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const nativeRef = useRef<HTMLElement | null>(null)
  const androidRef = useRef<HTMLElement | null>(null)
  const iosRef = useRef<HTMLButtonElement | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    setIosOpen(false)
    triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    nativeRef.current?.focus()

    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, close])

  function toggle() {
    if (open) {
      close()
      return
    }
    setOpen(true)
    trackEvent('terminal_download_open')
  }

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = [nativeRef.current, androidRef.current, iosRef.current].filter(
      (item): item is HTMLElement => item !== null,
    )
    if (items.length === 0) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const index = items.indexOf(document.activeElement as HTMLElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next].focus()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="terminal-download-menu"
        className="home-button inline-flex h-12 items-center gap-2 rounded-full border border-white/15 px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-white/30 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
      >
        <DownloadIcon className="size-4" aria-hidden="true" />
        Download
      </button>

      {open && (
        <div
          id="terminal-download-menu"
          role="menu"
          aria-label="Download the app"
          onKeyDown={onMenuKeyDown}
          className="absolute left-0 top-[calc(100%+0.75rem)] z-50 w-[260px] max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-card/95 p-2 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        >
          {NATIVE_APK_AVAILABLE ? (
            <a
              ref={(node) => {
                nativeRef.current = node
              }}
              role="menuitem"
              href={NATIVE_APK_URL}
              download
              onClick={() => {
                trackEvent('terminal_download_native')
                close()
              }}
              className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
            >
              <Sparkles className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-white">Android</span>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-emerald-300">
                    New
                  </span>
                </span>
                <span className="mt-0.5 block font-mono text-[10px] text-slate-500">Native app · beta</span>
              </span>
            </a>
          ) : null}

          {APK_AVAILABLE ? (
            <a
              ref={(node) => {
                androidRef.current = node
              }}
              role="menuitem"
              href={APK_URL}
              download
              onClick={close}
              className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
            >
              <Smartphone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-white">Android</span>
                <span className="mt-0.5 block font-mono text-[10px] text-slate-500">Web terminal · full</span>
              </span>
            </a>
          ) : (
            <button
              ref={(node) => {
                androidRef.current = node
              }}
              type="button"
              role="menuitem"
              aria-disabled="true"
              className="flex w-full cursor-not-allowed items-start gap-3 rounded-xl px-3 py-2.5 text-left text-slate-500"
            >
              <Smartphone className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold">Android</span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                    Soon
                  </span>
                </span>
                <span className="mt-0.5 block font-mono text-[10px] text-slate-600">Build in review</span>
              </span>
            </button>
          )}

          <button
            ref={(node) => {
              iosRef.current = node
            }}
            type="button"
            role="menuitem"
            aria-expanded={iosOpen}
            onClick={() => {
              if (!iosOpen) trackEvent('terminal_download_ios')
              setIosOpen(!iosOpen)
            }}
            className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
          >
            <Apple className="mt-0.5 size-4 shrink-0 text-slate-200" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-white">iOS</span>
              <span className="mt-0.5 block font-mono text-[10px] text-slate-500">Add to Home Screen</span>
            </span>
            <ChevronDown
              className={`mt-0.5 size-4 shrink-0 text-slate-400 transition-transform ${iosOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {iosOpen && (
            <ol className="mt-1 space-y-1.5 border-t border-white/10 px-3 py-2.5">
              {IOS_STEPS.map((step) => (
                <li key={step} className="font-mono text-[10px] text-slate-400">
                  {step}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  )
}
