'use client'

import { useCallback, useState } from 'react'

import {
  canInstallApk,
  downloadApk,
  getApkDownloadStatus,
  getNativeVersion,
  installApk,
  isApkUpdateAvailable,
  openInstallSettings,
  type AppVersion,
  type DownloadState,
} from '@/lib/mobile/pftUpdater'

export type AppRelease = {
  versionName: string
  versionCode: number
  apkUrl: string
  sha256: string
  size: number
  changelog: string[]
  publishedAt: string
}

export type UpdatePhase = 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'installing' | 'error' | 'current'

/** Native rejections are stable codes; turn them into something a trader can act on. */
function friendlyError(message: string): string {
  if (message.includes('INSTALL_PERMISSION_REQUIRED')) {
    return 'Allow "Install unknown apps" for PFT Terminal, then tap Install again.'
  }
  if (message.includes('CHECKSUM_MISMATCH')) {
    return 'The downloaded file did not match the expected checksum. Download it again.'
  }
  if (message.includes('STORAGE_UNAVAILABLE')) {
    return 'Storage is unavailable. Free up some space and try again.'
  }
  return message
}

export function useAppUpdate() {
  const [phase, setPhase] = useState<UpdatePhase>('idle')
  const [release, setRelease] = useState<AppRelease | null>(null)
  const [native, setNative] = useState<AppVersion | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [downloadId, setDownloadId] = useState<number | null>(null)
  const [installAllowed, setInstallAllowed] = useState<boolean | null>(null)

  const supported = isApkUpdateAvailable()

  const check = useCallback(async () => {
    if (!supported) return
    setPhase('checking')
    setError(null)
    try {
      const current = await getNativeVersion()
      if (!current) throw new Error('Unable to read the installed version')
      setNative(current)
      setInstallAllowed(await canInstallApk())

      const response = await fetch('/api/app/version', { cache: 'no-store' })
      if (!response.ok) throw new Error('No update information available')
      const latest = (await response.json()) as AppRelease
      if (!Number.isInteger(latest.versionCode) || typeof latest.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(latest.sha256)) {
        throw new Error('Update checksum is invalid')
      }
      if (!latest.apkUrl.startsWith('https://professionalfundedtrader.com/')) {
        throw new Error('Update source is not trusted')
      }

      setRelease(latest)
      setPhase(latest.versionCode > current.versionCode ? 'available' : 'current')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to check for updates')
      setPhase('error')
    }
  }, [supported])

  const startDownload = useCallback(async () => {
    if (!release || !supported) return
    setPhase('downloading')
    setError(null)
    setProgress(0)
    try {
      const result = await downloadApk({ apkUrl: release.apkUrl, sha256: release.sha256 })
      setDownloadId(result.downloadId)
    } catch (caught) {
      setError(friendlyError(caught instanceof Error ? caught.message : 'Download failed'))
      setPhase('error')
    }
  }, [release, supported])

  const refreshDownload = useCallback(async () => {
    if (downloadId === null) return false
    try {
      const state: DownloadState = await getApkDownloadStatus(downloadId)
      if (state.total > 0) setProgress(Math.min(100, Math.round((state.downloaded / state.total) * 100)))
      if (state.status === 'FAILED') {
        setError('Download failed. Check your connection and try again.')
        setPhase('error')
        return true
      }
      if (state.complete) {
        setPhase('ready')
        return true
      }
      return false
    } catch {
      return false
    }
  }, [downloadId])

  const install = useCallback(async () => {
    if (downloadId === null || !release) return
    setPhase('installing')
    setError(null)
    try {
      const allowed = await canInstallApk()
      setInstallAllowed(allowed)
      if (!allowed) {
        await openInstallSettings()
        setError('Allow "Install unknown apps" for PFT Terminal, then tap Install again.')
        setPhase('ready')
        return
      }
      await installApk(downloadId, release.sha256)
    } catch (caught) {
      setError(friendlyError(caught instanceof Error ? caught.message : 'Unable to start the installer'))
      setPhase('ready')
    }
  }, [downloadId, release])

  const refreshInstallAllowed = useCallback(async () => {
    const allowed = await canInstallApk()
    setInstallAllowed(allowed)
    return allowed
  }, [])

  return {
    supported,
    phase,
    release,
    native,
    progress,
    error,
    installAllowed,
    check,
    startDownload,
    refreshDownload,
    install,
    refreshInstallAllowed,
    canInstall: canInstallApk,
    openInstallSettings,
  }
}
