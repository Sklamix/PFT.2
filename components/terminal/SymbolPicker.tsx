'use client'

import { useState } from 'react'
import { Check, ChevronDown, Plus, Star } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SYMBOL_GROUPS, getSymbol, type TerminalSymbolId } from '@/lib/constants/symbols'
import { useFavoritesStore } from '@/lib/stores/useFavoritesStore'
import { cn } from '@/lib/utils'

type PickerProps = {
  selectedSymbol: TerminalSymbolId | string
  onSelect: (symbol: string) => void
}

function useSymbolPicker(selectedSymbol: TerminalSymbolId | string, onSelect: (symbol: string) => void) {
  const [query, setQuery] = useState('')
  const favorites = useFavoritesStore((state) => state.favorites)
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite)
  const normalized = query.trim().toLowerCase()
  const matches = (id: TerminalSymbolId) => {
    if (!normalized) return true
    const item = getSymbol(id)
    return (
      id.toLowerCase().includes(normalized) ||
      item.displayName.toLowerCase().includes(normalized) ||
      item.name.toLowerCase().includes(normalized)
    )
  }
  const groups = SYMBOL_GROUPS.map((group) => ({ ...group, symbols: group.symbols.filter(matches) })).filter(
    (group) => group.symbols.length > 0,
  )
  function select(id: TerminalSymbolId) {
    if (!getSymbol(id).available) return
    if (!favorites.includes(id)) toggleFavorite(id)
    onSelect(id)
  }
  return { query, setQuery, favorites, toggleFavorite, normalized, groups, select }
}

function PickerContent({
  selectedSymbol,
  query,
  setQuery,
  favorites,
  toggleFavorite,
  normalized,
  groups,
  select,
}: ReturnType<typeof useSymbolPicker> & { selectedSymbol: TerminalSymbolId | string }) {
  return (
    <DropdownMenuContent align="start" className="w-80 p-0">
      <div className="border-b border-border p-2">
        <label className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5">
          <Plus className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') event.stopPropagation()
            }}
            placeholder="Add symbols"
            aria-label="Add symbols"
            className="h-8 w-full bg-transparent font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
          />
        </label>
      </div>

      <div className="max-h-80 overflow-y-auto p-1">
        {!normalized && favorites.length > 0 && (
          <DropdownMenuGroup>
            <DropdownMenuLabel className="font-mono text-[10px] uppercase tracking-widest text-highlight">
              Favorites
            </DropdownMenuLabel>
            {favorites.map((id) => (
              <SymbolRow
                key={id}
                id={id}
                selected={selectedSymbol === id}
                favorite
                onSelect={select}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </DropdownMenuGroup>
        )}

        {!normalized && favorites.length === 0 && (
          <div className="px-3 py-8 text-center">
            <Plus className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-foreground">Add symbols</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Search above and tap the star to build your terminal list.
            </p>
          </div>
        )}

        {normalized &&
          groups.map((group, index) => (
            <DropdownMenuGroup key={group.id}>
              <DropdownMenuLabel className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {group.label}
              </DropdownMenuLabel>
              {group.symbols.map((id) => (
                <SymbolRow
                  key={id}
                  id={id}
                  selected={selectedSymbol === id}
                  favorite={favorites.includes(id)}
                  onSelect={select}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
              {index < groups.length - 1 && <DropdownMenuSeparator />}
            </DropdownMenuGroup>
          ))}

        {normalized && groups.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">No assets match “{query.trim()}”.</p>
        )}
      </div>
    </DropdownMenuContent>
  )
}

function SymbolRow({
  id,
  selected,
  favorite,
  onSelect,
  onToggleFavorite,
}: {
  id: TerminalSymbolId
  selected: boolean
  favorite: boolean
  onSelect: (symbol: TerminalSymbolId) => void
  onToggleFavorite: (symbol: TerminalSymbolId) => void
}) {
  const item = getSymbol(id)
  return (
    <DropdownMenuItem
      aria-disabled={!item.available}
      onClick={() => {
        if (item.available) onSelect(id)
      }}
      className={cn(
        'flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-2 font-mono',
        selected && 'bg-primary/10',
        !item.available && 'cursor-not-allowed opacity-60',
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2 text-sm text-foreground">
          {item.displayName}
          {!item.available && (
            <span className="rounded-full border border-border bg-muted/70 px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-wide text-muted-foreground">
              Soon
            </span>
          )}
        </span>
        <span className="truncate text-[10px] text-muted-foreground">{item.name}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {selected && <Check className="size-3.5 text-primary" aria-hidden="true" />}
        <button
          type="button"
          aria-label={favorite ? `Remove ${item.displayName} from favorites` : `Add ${item.displayName} to favorites`}
          aria-pressed={favorite}
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onToggleFavorite(id)
          }}
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-highlight focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Star className={cn('size-3.5', favorite && 'fill-highlight text-highlight')} aria-hidden="true" />
        </button>
      </span>
    </DropdownMenuItem>
  )
}

/** Full 210x52 picker kept for compatibility. */
export function SymbolPicker({ selectedSymbol, onSelect }: PickerProps) {
  const state = useSymbolPicker(selectedSymbol, onSelect)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="flex h-[52px] w-[210px] shrink-0 items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0B1224] px-3.5 text-left transition-colors hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#307DFD]/50"
          />
        }
        aria-label={`Symbol ${getSymbol(selectedSymbol).displayName}. Change symbol`}
      >
        <span className="flex min-w-0 flex-col leading-none">
          <span className="text-[10px] uppercase tracking-[0.08em] text-[#8FA3C4]">Symbol</span>
          <span className="mt-1 truncate text-[15px] font-semibold text-[#F4F7FF]">{getSymbol(selectedSymbol).displayName}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-[#8FA3C4]" aria-hidden="true" />
      </DropdownMenuTrigger>
      <PickerContent {...state} selectedSymbol={selectedSymbol} />
    </DropdownMenu>
  )
}

/** Compact 210x32 picker for the chart toolbar. */
export function SymbolPickerCompact({ selectedSymbol, onSelect }: PickerProps) {
  const state = useSymbolPicker(selectedSymbol, onSelect)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="flex h-8 w-[210px] shrink-0 items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0B1224] px-3 text-left transition-colors hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#307DFD]/50"
          />
        }
        aria-label={`Symbol ${getSymbol(selectedSymbol).displayName}. Change symbol`}
      >
        <span className="truncate text-[13px] font-semibold text-[#F4F7FF]">{getSymbol(selectedSymbol).displayName}</span>
        <ChevronDown className="size-3.5 shrink-0 text-[#8FA3C4]" aria-hidden="true" />
      </DropdownMenuTrigger>
      <PickerContent {...state} selectedSymbol={selectedSymbol} />
    </DropdownMenu>
  )
}
