'use client'

import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, Search, Star, X } from 'lucide-react'

import { Sheet, SheetContent, SheetOverlay } from '@/components/ui/sheet'
import { getSymbol, SYMBOL_GROUPS, type TerminalSymbolId } from '@/lib/constants/symbols'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useFavoritesStore } from '@/lib/stores/useFavoritesStore'
import { useTradingStore } from '@/lib/stores/useTradingStore'

function subscribeViewport(callback: () => void) {
  const viewport = window.visualViewport
  viewport?.addEventListener('resize', callback)
  window.addEventListener('resize', callback)
  return () => {
    viewport?.removeEventListener('resize', callback)
    window.removeEventListener('resize', callback)
  }
}

function viewportSnapshot() {
  return window.visualViewport?.height ?? window.innerHeight
}

function viewportServerSnapshot() {
  return 0
}

export function MobileSymbolPicker({ symbol }: { symbol: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const favorites = useFavoritesStore((state) => state.favorites)
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite)
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol)
  const closeRef = useRef<HTMLButtonElement>(null)
  const viewportHeight = useSyncExternalStore(subscribeViewport, viewportSnapshot, viewportServerSnapshot)

  useEffect(() => {
    if (!open) return
    const onBack = () => setOpen(false)
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [open])

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const matches = (id: TerminalSymbolId) => {
      if (!needle) return true
      const meta = getSymbol(id)
      return (
        id.toLowerCase().includes(needle) ||
        meta.displayName.toLowerCase().includes(needle) ||
        meta.name.toLowerCase().includes(needle)
      )
    }
    const all = SYMBOL_GROUPS.map((group) => ({
      ...group,
      symbols: group.symbols.filter(matches),
    })).filter((group) => group.symbols.length > 0)
    if (needle) return all
    const favoriteSymbols = favorites.filter(matches)
    return favoriteSymbols.length > 0
      ? [{ id: 'favorites', label: MOBILE_COPY.quotes.favorites, symbols: favoriteSymbols }, ...all]
      : all
  }, [favorites, query])

  function select(id: TerminalSymbolId) {
    if (!getSymbol(id).available) return
    setSelectedSymbol(id)
    setOpen(false)
    router.replace(`/m/chart/${encodeURIComponent(id)}`)
  }

  function selectFirstAvailable() {
    for (const group of groups) {
      const candidate = group.symbols.find((id) => getSymbol(id).available)
      if (candidate) {
        select(candidate)
        return
      }
    }
  }

  // visualViewport shrinks when the Android keyboard opens: the sheet and its
  // scroll area follow instead of being covered.
  const sheetHeight = viewportHeight > 0 ? Math.max(240, Math.round(viewportHeight * 0.7)) : undefined

  return (
    <>
      <button
        type="button"
        aria-label={MOBILE_COPY.chart.chooseSymbol}
        onClick={() => setOpen(true)}
        className="flex h-8 shrink-0 items-center gap-1 rounded-md px-1 text-[#e7edff] active:bg-[#172239]"
      >
        <span className="m-num text-[13px] font-semibold tracking-wide">{symbol}</span>
        <ChevronDown aria-hidden className="h-3.5 w-3.5 text-[#8fa3c4]" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetOverlay className="bg-[#02040a]/75 backdrop-blur-sm" />
        <SheetContent
          side="bottom"
          showCloseButton={false}
          initialFocus={closeRef}
          style={sheetHeight ? { height: sheetHeight } : undefined}
          className="flex max-h-[70dvh] flex-col rounded-t-[22px] border-t border-[#223052] bg-[#0b1122] p-0 text-foreground"
        >
          <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#223052]" />
          <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-2">
            <h2 className="m-eyebrow">{MOBILE_COPY.chart.chooseSymbol}</h2>
            <button
              ref={closeRef}
              type="button"
              aria-label={MOBILE_COPY.chart.close}
              onClick={() => setOpen(false)}
              className="m-sheet-close"
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          </div>
          <div className="relative shrink-0 px-4 pb-2">
            <Search aria-hidden className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8fa3c4]" />
            <input
              aria-label={MOBILE_COPY.quotes.search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  selectFirstAvailable()
                }
              }}
              placeholder={MOBILE_COPY.quotes.search}
              className="h-11 w-full rounded-[11px] border border-[#223052] bg-[#02040a]/55 pl-9 pr-3 text-sm text-[#f4f7ff] outline-none focus:border-[#4388ff]"
            />
          </div>
          <div className="m-sheet-scroll px-0 pb-[env(safe-area-inset-bottom)]">
            {groups.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[#8fa3c4]">
                {MOBILE_COPY.quotes.noMatches(query)}
              </p>
            ) : (
              groups.map((group) => (
                <section key={group.id}>
                  <h3 className="m-section-title">{group.label}</h3>
                  {group.symbols.map((id) => {
                    const meta = getSymbol(id)
                    const favorite = favorites.includes(id)
                    return (
                      <div key={id} className="flex min-h-14 items-center gap-2 border-b border-[#223052]/50 px-4">
                        <button
                          type="button"
                          aria-label={favorite ? `Remove ${id} from favorites` : `Add ${id} to favorites`}
                          onClick={() => toggleFavorite(id)}
                          className="flex h-12 w-8 shrink-0 items-center justify-center"
                        >
                          <Star aria-hidden className={`h-4 w-4 ${favorite ? 'fill-[#4388ff] text-[#4388ff]' : 'text-[#526485]'}`} />
                        </button>
                        <button
                          type="button"
                          disabled={!meta.available}
                          onClick={() => select(id)}
                          className="flex min-h-12 flex-1 items-center justify-between gap-2 text-left disabled:opacity-40"
                        >
                          <span>
                            <span className="m-num block text-sm font-semibold text-[#f4f7ff]">{id}</span>
                            <span className="block truncate text-[10px] text-[#8fa3c4]">{meta.name}</span>
                          </span>
                          <span className="m-num text-[10px] text-[#526485]">{meta.available ? '' : 'Soon'}</span>
                        </button>
                      </div>
                    )
                  })}
                </section>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
