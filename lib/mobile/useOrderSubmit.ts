'use client'

import { useCallback, useRef, useState } from 'react'

import { hapticImpact } from '@/lib/mobile/haptics'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useMobileToast } from '@/lib/mobile/useMobileToast'
import { useOrderSheet, type OrderIntent } from '@/lib/mobile/useOrderSheet'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'

const TIMEOUT_MS = 15_000

export type SubmitStatus = 'idle' | 'submitting' | 'unknown' | 'error'

export type OrderDraft = {
  lots: number
  stopLoss: number | null
  takeProfit: number | null
}

export function useOrderSubmit(intent: OrderIntent) {
  const [status, setStatus] = useState<SubmitStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const accountId = useTerminalBook((state) => state.accountId)
  const sync = useTerminalBook((state) => state.sync)
  const close = useOrderSheet((state) => state.close)
  const showToast = useMobileToast((state) => state.show)

  const refresh = useCallback(() => {
    void sync()
  }, [sync])

  const submit = useCallback(
    async (draft: OrderDraft) => {
      if (inFlight.current) return
      inFlight.current = true
      setStatus('submitting')
      setError(null)
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
      try {
        const response = await fetch('/api/trading/order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': intent.idempotencyKey,
          },
          cache: 'no-store',
          body: JSON.stringify({
            accountId,
            symbol: intent.symbol,
            side: intent.side,
            lots: draft.lots,
            stopLoss: draft.stopLoss,
            takeProfit: draft.takeProfit,
            quote: intent.quote,
          }),
          signal: controller.signal,
        })
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string }
          setError(body.error ?? MOBILE_COPY.order.rejected)
          setStatus('error')
          return
        }
        hapticImpact('light')
        await sync()
        close()
        showToast(MOBILE_COPY.order.filled)
        setStatus('idle')
      } catch (caught) {
        if (caught instanceof Error && caught.name === 'AbortError') {
          // No automatic retry: the order may already be on the server.
          setStatus('unknown')
        } else {
          setError(MOBILE_COPY.order.networkError)
          setStatus('error')
        }
      } finally {
        clearTimeout(timeout)
        inFlight.current = false
      }
    },
    [accountId, close, intent.idempotencyKey, intent.quote, intent.side, intent.symbol, showToast, sync],
  )

  return { status, error, submit, refresh }
}
