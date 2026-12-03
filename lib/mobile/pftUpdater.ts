import { Capacitor, registerPlugin } from '@capacitor/core'

type DownloadStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'SUCCESSFUL' | 'FAILED' | string

export type AppVersion = {
  versionName: string
  versionCode: number
  canInstall: boolean
}

export type DownloadState = {
  status: DownloadStatus
  reason: number
  total: number
  downloaded: number
  complete: boolean
}

type PftUpdaterInterface = {
  getVersion(): Promise<AppVersion>
  canInstall(): Promise<{ allowed: boolean }>
  openInstallSettings(): Promise<void>
  download(options: { url: string; sha256: string }): Promise<{ downloadId: number; sha256: string }>
  getDownloadStatus(options: { downloadId: number }): Promise<DownloadState>
  install(options: { downloadId: number; sha256: string }): Promise<void>
}

const PftUpdater = registerPlugin<PftUpdaterInterface>('PftUpdater')

export function isApkUpdateAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export async function getNativeVersion(): Promise<AppVersion | null> {
  if (!isApkUpdateAvailable()) return null
  try {
    return await PftUpdater.getVersion()
  } catch {
    return null
  }
}

export async function canInstallApk(): Promise<boolean> {
  if (!isApkUpdateAvailable()) return false
  try {
    const result = await PftUpdater.canInstall()
    return result.allowed === true
  } catch {
    return false
  }
}

export async function openInstallSettings(): Promise<void> {
  if (!isApkUpdateAvailable()) return
  await PftUpdater.openInstallSettings()
}

export async function downloadApk(release: {
  apkUrl: string
  sha256: string
}): Promise<{ downloadId: number; sha256: string }> {
  if (!isApkUpdateAvailable()) throw new Error('APK updates available only in the Android app')
  return PftUpdater.download({ url: release.apkUrl, sha256: release.sha256 })
}

export async function getApkDownloadStatus(downloadId: number): Promise<DownloadState> {
  return PftUpdater.getDownloadStatus({ downloadId })
}

export async function installApk(downloadId: number, sha256: string): Promise<void> {
  await PftUpdater.install({ downloadId, sha256 })
}

export type { PftUpdaterInterface }
