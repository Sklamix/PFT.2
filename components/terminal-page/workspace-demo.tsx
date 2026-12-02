'use client'

import { useRef, useState, type KeyboardEvent } from 'react'
import { Award, BookOpen, Layers, LayoutDashboard, ShieldCheck, type LucideIcon } from 'lucide-react'
import {
  AccountsPanel,
  JournalPanel,
  OrderTicket,
  OverviewPanel,
  PayoutsPanel,
  SettingsPanel,
} from './workspace-panels'

const VIEWS: ReadonlyArray<{ id: string; label: string; short: string; icon: LucideIcon }> = [
  { id: 'overview', label: 'Overview', short: 'Overview', icon: LayoutDashboard },
  { id: 'accounts', label: 'Trading accounts', short: 'Accounts', icon: Layers },
  { id: 'payouts', label: 'Payouts & certificates', short: 'Payouts', icon: Award },
  { id: 'journal', label: 'Trading journal', short: 'Journal', icon: BookOpen },
  { id: 'settings', label: 'Settings & KYC', short: 'Settings', icon: ShieldCheck },
] as const

const PANELS = {
  overview: OverviewPanel,
  accounts: AccountsPanel,
  payouts: PayoutsPanel,
  journal: JournalPanel,
  settings: SettingsPanel,
} as const

type ViewId = keyof typeof PANELS

export function WorkspaceDemo() {
  const [active, setActive] = useState<ViewId>('overview')
  const [side, setSide] = useState<'sell' | 'buy'>('sell')
  const [placed, setPlaced] = useState(false)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const { key } = event
    if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return
    event.preventDefault()
    const next =
      key === 'Home'
        ? 0
        : key === 'End'
          ? VIEWS.length - 1
          : (index + (key === 'ArrowRight' ? 1 : -1) + VIEWS.length) % VIEWS.length
    setActive(VIEWS[next].id as ViewId)
    tabRefs.current[next]?.focus()
  }

  const ActivePanel = PANELS[active]

  return (
    <div className="grid lg:grid-cols-[190px_minmax(0,1fr)_300px]">
      <nav
        role="tablist"
        aria-label="Terminal preview"
        className="flex min-w-0 gap-1 overflow-x-auto border-b border-white/[0.07] bg-black/20 p-3 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0"
      >
        {VIEWS.map((view, index) => {
          const selected = active === view.id
          return (
            <button
              key={view.id}
              ref={(node) => {
                tabRefs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`workspace-tab-${view.id}`}
              aria-controls="workspace-panel"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(view.id as ViewId)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight ${
                selected
                  ? 'border-primary/20 bg-primary/10 font-medium text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              <view.icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="whitespace-nowrap lg:hidden">{view.short}</span>
              <span className="hidden whitespace-nowrap lg:inline">{view.label}</span>
            </button>
          )
        })}
      </nav>

      <div
        id="workspace-panel"
        role="tabpanel"
        aria-labelledby={`workspace-tab-${active}`}
        className="min-w-0 p-4 sm:p-5"
      >
        <ActivePanel />
      </div>

      <aside
        aria-label="Order ticket preview"
        className="min-w-0 border-t border-white/[0.07] bg-black/20 p-4 lg:shrink-0 lg:border-l lg:border-t-0"
      >
        <OrderTicket side={side} onSideChange={setSide} placed={placed} onPlace={() => setPlaced(true)} />
      </aside>
    </div>
  )
}
