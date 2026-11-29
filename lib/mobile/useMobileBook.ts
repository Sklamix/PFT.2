'use client'

import { useCallback, useEffect } from 'react'

import { useTerminalBook } from '@/lib/stores/useTerminalBook'

const SYNC_INTERVAL_MS = 2_000

/**
 * Thin wrapper over the shared book store. The mobile layer adds no calculations:
 * every number comes from the store's server-backed snapshot. Syncing pauses while
 * the WebView is hidden to save battery.
 */
export function useMobileBook() {
  const accountId = useTerminalBook((state) => state.accountId)
  const loadState = useTerminalBook((state) => state.loadState)
  const loadError = useTerminalBook((state) => state.loadError)
  const account = useTerminalBook((state) => state.account)
  const asOf = useTerminalBook((state) => state.asOf)
  const positions = useTerminalBook((state) => state.positions)
  const pending = useTerminalBook((state) => state.pending)
  const history = useTerminalBook((state) => state.history)
  const metrics = useTerminalBook((state) => state.snapshot)
  const init = useTerminalBook((state) => state.init)
  const sync = useTerminalBook((state) => state.sync)

  useEffect(() => {
    if (!accountId) return
    let disposed = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const tick = async () => {
      if (disposed) return
      if (document.visibilityState === 'visible') await sync()
      if (!disposed) timer = setTimeout(() => void tick(), SYNC_INTERVAL_MS)
    }
    timer = setTimeout(() => void tick(), SYNC_INTERVAL_MS)

    return () => {
      disposed = true
      if (timer) clearTimeout(timer)
    }
  }, [accountId, sync])

  const refresh = useCallback(() => sync(), [sync])

  return {
    accountId,
    loadState,
    loadError,
    account,
    asOf,
    positions,
    pending,
    history,
    metrics,
    init,
    refresh,
  }
}
