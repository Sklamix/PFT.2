'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Star } from 'lucide-react'

import { AccountStrip } from '@/components/mobile/AccountStrip'
import { SymbolRow, type LiveQuote } from '@/components/mobile/SymbolRow'
import {
  FOREX_MAJORS,
  SYMBOL_GROUPS,
  getSymbol,
  type MarketSymbol,
} from '@/lib/constants/symbols'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useOrderSheet } from '@/lib/mobile/useOrderSheet'
import { loadStoredFavorites, useFavoritesStore } from '@/lib/stores/useFavoritesStore'
import { useTradingStore } from '@/lib/stores/useTradingStore'

const SCROLL_KEY = 'pft.mobile.quotes.scroll'
const POLL_MS = 1_000

type QuotesResponse = { quotes?: Array<{ symbol: string; bid: number; ask: number; providerTime: string }> }

export default function MobileQuotesPage() {
  const router = useRouter()
  const openOrder = useOrderSheet((state) => state.open)
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol)
  const favorites = useFavoritesStore((state) => state.favorites)
  const [quotes, setQuotes] = useState<Record<string, LiveQuote>>({})
  const [loaded, setLoaded] = useState(false)
  const [query, setQuery] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    void loadStoredFavorites()
    const saved = Number(window.sessionStorage.getItem(SCROLL_KEY) ?? 0)
    if (Number.isFinite(saved) && listRef.current) listRef.current.scrollTop = saved
  }, [])

  useEffect(() => {
    let disposed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let controller: AbortController | undefined

    const poll = async () => {
      if (disposed) return
      if (document.visibilityState === 'hidden') {
        timer = setTimeout(() => void poll(), POLL_MS)
        return
      }
      controller = new AbortController()
      try {
        const response = await fetch('/api/trading/quotes', { cache: 'no-store', signal: controller.signal })
        if (!response.ok) throw new Error(`Quotes returned ${response.status}`)
        const data = (await response.json()) as QuotesResponse
        const next: Record<string, LiveQuote> = {}
        for (const item of data.quotes ?? []) {
          if (item && typeof item.bid === 'number' && typeof item.ask === 'number') {
            next[item.symbol] = { bid: item.bid, ask: item.ask, providerTime: item.providerTime }
          }
        }
        if (!disposed) setQuotes(next)
      } catch (error) {
        if (!disposed && !(error instanceof Error && error.name === 'AbortError')) {
          // Keep the last snapshot; the connection banner reports the outage.
        }
      } finally {
        if (!disposed) {
          setLoaded(true)
          timer = setTimeout(() => void poll(), POLL_MS)
        }
      }
    }

    void poll()
    return () => {
      disposed = true
      if (timer) clearTimeout(timer)
      controller?.abort()
    }
  }, [])

  const groups = useMemo(() => {
    const majors = new Set<string>(FOREX_MAJORS)
    const matches = (symbol: MarketSymbol) => {
      const needle = query.trim().toLowerCase()
      if (!needle) return true
      return (
        symbol.symbol.toLowerCase().includes(needle) ||
        symbol.name.toLowerCase().includes(needle) ||
        symbol.displayName.toLowerCase().includes(needle)
      )
    }
    const favSet = new Set(favorites)
    const ordered: Array<{ id: string; label: string; symbols: MarketSymbol[] }> = []
    const forForex = SYMBOL_GROUPS.find((group) => group.id === 'forex')
    if (forForex) {
      const all = forForex.symbols.map((id) => getSymbol(id) as MarketSymbol)
      ordered.push(
        { id: 'fx-majors', label: 'FX Majors', symbols: all.filter((s) => majors.has(s.symbol) && matches(s)) },
        { id: 'fx-crosses', label: 'FX Crosses', symbols: all.filter((s) => !majors.has(s.symbol) && matches(s)) },
      )
    }
    for (const group of SYMBOL_GROUPS) {
      if (group.id === 'forex') continue
      ordered.push({
        id: group.id,
        label: group.label,
        symbols: group.symbols.map((id) => getSymbol(id) as MarketSymbol).filter(matches),
      })
    }
    const favoritesGroup = {
      id: 'favorites',
      label: MOBILE_COPY.quotes.favorites,
      symbols: ordered
        .flatMap((group) => group.symbols)
        .filter((symbol) => favSet.has(symbol.id)),
    }
    return favoritesOnly ? [favoritesGroup] : [favoritesGroup, ...ordered]
  }, [favorites, favoritesOnly, query])

  const allVisible = groups.flatMap((group) => group.symbols)

  function openChart(symbol: string) {
    setSelectedSymbol(symbol)
    router.push(`/m/chart/${symbol}`)
  }

  return (
    <div className="flex h-[calc(100dvh-56px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] flex-col">
      <AccountStrip />

      <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <div>
            <p className="m-eyebrow">{MOBILE_COPY.tabs.quotes}</p>
            <h1 className="mt-0.5 text-[17px] font-semibold tracking-tight text-[#f4f7ff]">Markets</h1>
          </div>
          <span className="m-badge">
            <span className="m-live-dot" aria-hidden />
            {allVisible.length} symbols
          </span>
        </div>
        <div className="flex gap-2 px-4 pb-2.5">
        <div className="relative flex-1">
          <Search aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            aria-label={MOBILE_COPY.quotes.search}
            className="h-11 w-full rounded-[10px] border border-border bg-card pl-9 pr-3 text-sm text-foreground outline-none focus:border-primary"
            placeholder={MOBILE_COPY.quotes.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={() => setFavoritesOnly((value) => !value)}
          aria-pressed={favoritesOnly}
          className={`flex min-w-[80px] items-center justify-center gap-1.5 rounded-[10px] border px-3 text-xs font-medium transition-colors ${
            favoritesOnly ? 'border-[#4388ff]/50 bg-[#4388ff]/15 text-[#9dc0ff]' : 'border-border text-muted-foreground'
          }`}
        >
          <Star aria-hidden className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-[#4388ff]' : ''}`} />
          {MOBILE_COPY.quotes.favorites}
        </button>
        </div>
      </div>

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        onScroll={(event) => {
          const top = event.currentTarget.scrollTop
          try {
            window.sessionStorage.setItem(SCROLL_KEY, String(top))
          } catch {
            // Scroll restoration is best-effort.
          }
        }}
      >
        {!loaded ? (
          <div aria-busy="true" className="space-y-2 px-4 py-3">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-[10px] bg-card" />
            ))}
          </div>
        ) : allVisible.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {MOBILE_COPY.quotes.noMatches(query)}
          </p>
        ) : (
          groups.map((group) =>
            group.symbols.length > 0 ? (
              <section key={group.id}>
                <h2 className="m-section-title sticky top-0 z-[5] bg-background/95 backdrop-blur-sm">
                  {group.label}
                </h2>
                {group.symbols.map((symbol) => (
                  <SymbolRow
                    key={symbol.symbol}
                    symbol={symbol}
                    quote={quotes[symbol.symbol]}
                    onTap={() => openChart(symbol.symbol)}
                    onLongPress={() => {
                      const quote = quotes[symbol.symbol]
                      openOrder({
                        symbol: symbol.symbol,
                        side: 'BUY',
                        quote: quote ? { bid: quote.bid, ask: quote.ask } : null,
                      })
                    }}
                  />
                ))}
              </section>
            ) : null,
          )
        )}
      </div>
    </div>
  )
}
