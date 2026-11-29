'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type ConnectionState = 'LIVE' | 'STALE' | 'OFFLINE'

const STALE_AFTER_MS = 3_000
const BACKOFF_MS = [1_000, 2_000, 4_000, 8_000, 15_000]
const POLL_MS = 2_000

type QuotesResponse = {
  asOf?: string | number
  quotes?: Array<{ symbol: string; bid: number; ask: number; providerTime: string }>
}

/** Feed freshness and reconnect policy shared by the chart header and the global banner. */
export function useConnection() {
  const [state, setState] = useState<ConnectionState>('STALE')
  const [consecutiveErrors, setConsecutiveErrors] = useState(0)
  const attemptRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const controllerRef = useRef<AbortController | undefined>(undefined)
  const pollRef = useRef<() => Promise<void>>(async () => undefined)

  const schedule = useCallback((delay: number) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => void pollRef.current(), delay)
  }, [])

  const poll = useCallback(async () => {
    if (document.visibilityState === 'hidden') {
      schedule(POLL_MS)
      return
    }
    controllerRef.current = new AbortController()
    try {
      const response = await fetch('/api/trading/quotes', {
        cache: 'no-store',
        signal: controllerRef.current.signal,
      })
      if (!response.ok) throw new Error(`Quotes returned ${response.status}`)
      const data = (await response.json()) as QuotesResponse
      const times = (data.quotes ?? [])
        .map((quote) => Date.parse(quote.providerTime))
        .filter((value) => Number.isFinite(value))
      const quoted = data.asOf != null ? Date.parse(String(data.asOf)) : NaN
      const newest = Math.max(...times, Number.isFinite(quoted) ? quoted : 0, 0)
      const age = newest > 0 ? Date.now() - newest : Number.POSITIVE_INFINITY
      attemptRef.current = 0
      setConsecutiveErrors(0)
      setState(age < STALE_AFTER_MS ? 'LIVE' : 'STALE')
      schedule(POLL_MS)
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      const next = consecutiveErrors + 1
      setConsecutiveErrors(next)
      if (next >= 2) {
        setState('OFFLINE')
        const index = Math.min(attemptRef.current, BACKOFF_MS.length - 1)
        attemptRef.current += 1
        schedule(BACKOFF_MS[index])
      } else {
        setState('STALE')
        schedule(POLL_MS)
      }
    }
  }, [consecutiveErrors, schedule])

  useEffect(() => {
    pollRef.current = poll
  }, [poll])

  useEffect(() => {
    void pollRef.current()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void pollRef.current()
    }
    const onOnline = () => {
      attemptRef.current = 0
      void pollRef.current()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
      if (timerRef.current) clearTimeout(timerRef.current)
      controllerRef.current?.abort()
    }
  }, [])

  return { state, consecutiveErrors }
}
