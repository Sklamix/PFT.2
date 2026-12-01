'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { getSymbol } from '@/lib/constants/symbols'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import { useTradingStore } from '@/lib/stores/useTradingStore'

export const LAST_SYMBOL_KEY = 'pft.terminal.lastSymbol'

function resolveSymbol(): string {
  try {
    const remembered = window.localStorage.getItem(LAST_SYMBOL_KEY) ?? ''
    if (remembered && getSymbol(remembered).available) return remembered
  } catch {
    // Storage can be unavailable; fall through to the book/store defaults.
  }
  const openPosition = useTerminalBook.getState().positions.find((position) => position.status === 'OPEN')
  if (openPosition && getSymbol(openPosition.symbol).available) return openPosition.symbol
  const selected = useTradingStore.getState().selectedSymbol
  return getSymbol(selected).available ? selected : 'EURUSD'
}

/** `/m/chart` must always land on a real chart, never on a 404. */
export default function MobileChartIndexPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace(`/m/chart/${encodeURIComponent(resolveSymbol())}`)
  }, [router])

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#070b16] px-6 text-[#f4f7ff]">
      <p className="m-eyebrow">Loading chart…</p>
    </div>
  )
}
