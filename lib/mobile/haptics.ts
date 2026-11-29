import { Capacitor } from '@capacitor/core'

type HapticsBridge = {
  impact?: (options?: { style?: 'light' | 'medium' | 'heavy' }) => Promise<void>
  selection?: () => Promise<void>
}

/** No-op outside a native Capacitor WebView. The plugin ships in terminal-app/, not in the web bundle. */
function bridge(): HapticsBridge | null {
  if (!Capacitor.isNativePlatform()) return null
  const plugins = (Capacitor as unknown as { Plugins?: Record<string, HapticsBridge> }).Plugins
  return plugins?.Haptics ?? null
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light') {
  void Promise.resolve(bridge()?.impact?.({ style })).catch(() => undefined)
}

export function hapticSelection() {
  void Promise.resolve(bridge()?.selection?.()).catch(() => undefined)
}
