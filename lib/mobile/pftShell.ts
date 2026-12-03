'use client'

import { Capacitor } from '@capacitor/core'

type NativeShellPlugin = { exitApp?: () => void | Promise<void> }

function nativePlugin(name: string): NativeShellPlugin | null {
  const cap = (globalThis as { Capacitor?: { Plugins?: Record<string, NativeShellPlugin> } }).Capacitor
  return cap?.Plugins?.[name] ?? null
}

/**
 * Package 4: native shell exit.
 *
 * `exitApp()` calls `finishAffinity()` natively. The native side is a
 * `@CapacitorPlugin(name = "PftShell")`/`PftUpdater` exposing `exitApp`.
 *
 * NOTE: per worker-prompt hard rule, `terminal-app/android/**` is NOT modified
 * here; this wrapper degrades to a no-op on web / when no native plugin exists.
 */
export async function exitApp(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return // web: no-op
  const plugin = nativePlugin('PftShell') ?? nativePlugin('PftUpdater') ?? null
  try {
    await plugin?.exitApp?.()
  } catch {
    // No native exit method available; nothing more we can do from JS.
  }
}
