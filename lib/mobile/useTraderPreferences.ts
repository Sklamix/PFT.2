'use client'

import { useEffect } from 'react'

import { useOrderTicketStore } from '@/lib/stores/useOrderTicketStore'

/**
 * Package 2: hydrate `advancedOrderTypes` once after login so the order-type
 * tabs show 3 (default) or 7. Not duplicated across components.
 */
export function useTraderPreferences(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    let disposed = false
    async function load() {
      try {
        const response = await fetch('/api/settings/preferences', { cache: 'no-store' })
        if (!response.ok || disposed) return
        const data = (await response.json()) as { preferences?: { advancedOrderTypes?: boolean } }
        if (!disposed && typeof data.preferences?.advancedOrderTypes === 'boolean') {
          useOrderTicketStore.getState().setAdvancedOrderTypes(data.preferences.advancedOrderTypes)
        }
      } catch {
        // Best-effort; fall back to the cached/default value.
      }
    }
    void load()
    return () => { disposed = true }
  }, [enabled])
}
