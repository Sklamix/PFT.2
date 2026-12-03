'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, RefreshCw, ShieldCheck } from 'lucide-react'

import { UpdatePermissionSheet } from '@/components/mobile/UpdatePermissionSheet'
import { useAppUpdate } from '@/lib/mobile/useAppUpdate'

export function UpdateCard() {
  const update = useAppUpdate()
  const { phase, refreshDownload, refreshInstallAllowed, installAllowed, openInstallSettings } = update
  const [permissionOpen, setPermissionOpen] = useState(false)
  const promptedRef = useRef(false)

  useEffect(() => {
    if (phase !== 'downloading') return
    const timer = window.setInterval(() => void refreshDownload(), 700)
    return () => window.clearInterval(timer)
  }, [phase, refreshDownload])

  // Coming back from Android's "install unknown apps" screen must re-read the
  // grant, otherwise the card keeps saying the permission is missing.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshInstallAllowed()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refreshInstallAllowed])

  // The download is done but Android will refuse to install: open the guide at
  // the exact moment it matters, once per download.
  useEffect(() => {
    if (phase === 'ready' && installAllowed === false && !promptedRef.current) {
      promptedRef.current = true
      setPermissionOpen(true)
    }
  }, [phase, installAllowed])

  const requestInstall = useCallback(async () => {
    const allowed = await refreshInstallAllowed()
    if (!allowed) {
      setPermissionOpen(true)
      return
    }
    setPermissionOpen(false)
    void update.install()
  }, [refreshInstallAllowed, update])

  if (!update.supported) return null

  const busy = update.phase === 'checking' || update.phase === 'downloading' || update.phase === 'installing'

  return (
    <section className="m-panel p-4">
      <h2 className="m-eyebrow !mb-2">App update</h2>
      <p className="text-xs leading-relaxed text-[#8fa3c4]">
        {update.native
          ? `Installed version ${update.native.versionName} (${update.native.versionCode}). Updates are installed only after your confirmation.`
          : 'Check for a newer terminal version.'}
      </p>

      {update.native && update.release ? (
        <p className="m-num mt-2 text-[11px] text-[#8fa3c4]">
          Installed {update.native.versionName} ({update.native.versionCode}) · Latest{' '}
          {update.release.versionName} ({update.release.versionCode})
        </p>
      ) : null}

      {installAllowed === false && (phase === 'available' || phase === 'ready' || phase === 'downloading') ? (
        <div className="mt-3 rounded-[11px] border border-[#f5a524]/40 bg-[#f5a524]/10 p-3">
          <p className="text-xs leading-relaxed text-[#f6d79a]">
            Android блокує встановлення з PFT Terminal. Увімкніть «Встановлення невідомих додатків» — покажемо
            як саме.
          </p>
          <button
            type="button"
            onClick={() => setPermissionOpen(true)}
            className="mt-2 min-h-10 w-full rounded-[11px] border border-[#f5a524]/60 text-xs font-semibold text-[#f6d79a]"
          >
            Як дозволити встановлення
          </button>
        </div>
      ) : null}

      {update.phase === 'current' ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-[#7dd3a8]">
          <ShieldCheck aria-hidden className="h-4 w-4" />
          You are on the latest version.
        </p>
      ) : null}

      {update.phase === 'available' && update.release ? (
        <div className="mt-3 rounded-[11px] border border-[#4388ff]/40 bg-[#4388ff]/10 p-3">
          <p className="text-sm font-semibold text-[#f4f7ff]">
            Version {update.release.versionName} is available
          </p>
          <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#a9bcd8]">
            {update.release.changelog.map((line) => (
              <li key={line}>· {line}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void update.startDownload()}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[11px] bg-primary text-sm font-semibold text-background"
          >
            <Download aria-hidden className="h-4 w-4" />
            Download update
          </button>
        </div>
      ) : null}

      {update.phase === 'downloading' ? (
        <div className="mt-3" role="status" aria-live="polite">
          <div className="flex justify-between text-xs text-[#8fa3c4]">
            <span>Downloading…</span>
            <span>{update.progress}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#16223a]">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${update.progress}%` }} />
          </div>
        </div>
      ) : null}

      {update.phase === 'ready' ? (
        <div className="mt-3 rounded-[11px] border border-[#7dd3a8]/40 bg-[#7dd3a8]/10 p-3">
          <p className="text-sm font-semibold text-[#f4f7ff]">Update downloaded</p>
          <p className="mt-1 text-xs leading-relaxed text-[#a9bcd8]">
            {installAllowed === false
              ? 'Щоб завершити, дозвольте встановлення — це один перемикач у налаштуваннях Android.'
              : 'Android will ask you to confirm the installation.'}
          </p>
          <button
            type="button"
            onClick={() => void requestInstall()}
            className="mt-3 min-h-11 w-full rounded-[11px] bg-primary text-sm font-semibold text-background"
          >
            Install update
          </button>
        </div>
      ) : null}

      {update.error ? (
        <p className="mt-3 text-xs leading-relaxed text-[#f43f5e]" role="alert">
          {update.error}
        </p>
      ) : null}

      {update.phase === 'idle' || update.phase === 'error' || update.phase === 'current' ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void update.check()}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[11px] border border-border text-sm font-medium disabled:opacity-40"
        >
          <RefreshCw aria-hidden className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
          {busy ? 'Checking…' : 'Check for updates'}
        </button>
      ) : null}

      <UpdatePermissionSheet
        open={permissionOpen}
        onOpenChange={setPermissionOpen}
        granted={installAllowed === true}
        onOpenSettings={openInstallSettings}
        onRecheck={refreshInstallAllowed}
        onInstall={() => {
          setPermissionOpen(false)
          void update.install()
        }}
      />
    </section>
  )
}
