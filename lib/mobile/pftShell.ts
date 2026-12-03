'use client'

import { Capacitor, registerPlugin } from '@capacitor/core'

type PftUpdaterPlugin = {
  /** Native `finishAffinity()`; present only in the Android APK. */
  exitApp?: () => Promise<void>
}

const PftUpdater = registerPlugin<PftUpdaterPlugin>('PftUpdater')

/**
 * Package 4: native shell exit.
 *
 * Hardware Back is routed from `MainActivity.onBackPressed()` into
 * `window.__pftBackPressed()` (see `MobileGuard`). When the trader presses Back
 * twice within 2s, that handler calls `exitApp()`, which closes the activity.
 * On the website this is a no-op — the browser owns the back gesture.
 */
export async function exitApp(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await PftUpdater.exitApp?.()
  } catch {
    // Older builds exposed the plugin only on the Capacitor global; try that
    // before giving up so a partially-updated shell still exits.
    try {
      const legacy = (
        globalThis as {
          Capacitor?: { Plugins?: Record<string, { exitApp?: () => Promise<void> } | undefined> }
        }
      ).Capacitor
      await legacy?.Plugins?.PftUpdater?.exitApp?.()
    } catch {
      // No native exit method available; nothing more we can do from JS.
    }
  }
}
