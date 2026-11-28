'use client'

import Link from 'next/link'
import { PanelLeftClose, PanelLeftOpen, LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DASHBOARD_VIEWS, TERMINAL_NAV, type DashboardView, type DeskNavId } from './nav-config'
import { PromoOfferCard } from './promo-offer-card'

type SidebarContentProps = {
  view: DeskNavId
  onNavigate: (view: DashboardView) => void
  /** Signed-in trader; still renders the card shell while loading (null). */
  user?: { name: string; email: string; badge?: string } | null
  collapsed?: boolean
  onToggle?: () => void
}

/** The stored name may just be the email prefix; fall back to the full email then. */
function userLabel(name: string, email: string) {
  return name && name !== email.split('@')[0].toLowerCase() ? name : email
}

function userInitials(name: string, email: string) {
  return userLabel(name, email).slice(0, 2).toUpperCase()
}

export function SidebarContent({ view, onNavigate, user, collapsed = false, onToggle }: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn('nebula-atmosphere relative flex flex-col gap-3 border-b border-border py-5', collapsed ? 'items-center px-2' : 'px-5')}>
        <Link
          href="/"
          className="group flex w-fit items-center gap-2.5"
          aria-label="PFT terminal home"
          title="PFT terminal home"
        >
          {/* Orbital mark: planet with a thin orbit arc and a satellite dot. */}
          <span className="relative grid size-8 place-items-center" aria-hidden="true">
            <svg viewBox="0 0 32 32" className="size-8">
              <circle cx="16" cy="16" r="6" fill="none" stroke="url(#pft-orbit)" strokeWidth="1.5" />
              <ellipse cx="16" cy="16" rx="12" ry="4.5" fill="none" stroke="var(--primary)" strokeOpacity="0.5" strokeWidth="1" transform="rotate(-18 16 16)" />
              <circle cx="26.5" cy="11.5" r="1.6" fill="var(--highlight)" />
              <defs>
                <linearGradient id="pft-orbit" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" />
                  <stop offset="100%" stopColor="var(--nebula-violet)" />
                </linearGradient>
              </defs>
            </svg>
          </span>
          {!collapsed ? (
            <span className="font-mono text-sm font-bold tracking-[0.2em] text-foreground">
              PFT <span className="text-muted-foreground">{'//'}</span> <span className="text-gradient">TERMINAL</span>
            </span>
          ) : null}
        </Link>
        {!collapsed ? (
          <div className="flex w-fit items-center gap-2 rounded-md border border-primary/25 bg-primary/10 px-2 py-1 font-mono text-[10px] font-medium tracking-wider text-primary">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75 motion-reduce:animate-none" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
            BRIDGE CONNECTED · 4ms
          </div>
        ) : null}
      </div>

      <nav aria-label="Dashboard" className={cn('flex-1 overflow-y-auto py-4', collapsed ? 'px-2' : 'px-3')}>
        {!collapsed ? (
          <p className="px-2 pb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Navigation</p>
        ) : null}
        <ul className="flex flex-col gap-0.5">
          <li>
            <Link
              href={TERMINAL_NAV.href}
              aria-current={view === 'terminal' ? 'page' : undefined}
              aria-label={TERMINAL_NAV.label}
              title={TERMINAL_NAV.label}
              className={cn(
                'group relative flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
                collapsed && 'justify-center',
                view === 'terminal'
                  ? 'border-primary/30 bg-linear-to-r from-primary/20 via-primary/10 to-transparent font-semibold text-foreground shadow-[0_0_24px_-14px] shadow-primary'
                  : 'border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground',
              )}
            >
              <span className="grid size-7 place-items-center rounded-md border border-primary/25 bg-primary/15">
                <TERMINAL_NAV.icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              </span>
              {!collapsed ? TERMINAL_NAV.label : null}
              {view === 'terminal' && !collapsed ? (
                <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest text-primary">
                  <span className="relative flex size-1.5" aria-hidden="true">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75 motion-reduce:animate-none" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                  </span>
                  LIVE
                </span>
              ) : null}
            </Link>
          </li>
          {DASHBOARD_VIEWS.map((item) => {
            const active = item.id === view
            const Icon = item.icon
            const label = (item as { label?: string }).label ?? (item as { id: string }).id
            const content = (
              <>
                {active && (
                  <span
                    className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-linear-to-b from-primary to-nebula-violet shadow-[0_0_8px_rgba(67,136,255,0.8)]"
                    aria-hidden="true"
                  />
                )}
                <Icon className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground')} aria-hidden="true" />
                {!collapsed ? label : null}
              </>
            )
            const className = cn(
              'group relative flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
              collapsed && 'justify-center',
              active ? 'bg-primary/10 text-foreground shadow-[inset_0_0_0_1px_rgba(67,136,255,0.18)]' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
            )
            if ('href' in item && item.href) {
              return (
                <li key={item.id}>
                  <Link href={item.href} aria-current={active ? 'page' : undefined} aria-label={label} title={label} className={className}>
                    {content}
                  </Link>
                </li>
              )
            }
            const fallback = item as { id: DashboardView }
            const fallbackId = fallback.id
            return (
              <li key={fallbackId}>
                <button
                  type="button"
                  onClick={() => onNavigate(fallbackId)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={label}
                  title={label}
                  className={className}
                >
                  {content}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      {!collapsed ? <PromoOfferCard /> : null}

      <div className={cn('border-t border-border', collapsed ? 'p-2' : 'p-3')}>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-controls="pft-sidebar"
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            className={cn(
              'mb-2 inline-flex h-8 items-center gap-2 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground',
              collapsed ? 'w-full justify-center' : 'w-full',
            )}
          >
            {collapsed ? <PanelLeftOpen className="size-4" aria-hidden="true" /> : <PanelLeftClose className="size-4" aria-hidden="true" />}
            {!collapsed ? 'Collapse navigation' : null}
          </button>
        ) : null}
        <div className={cn('flex items-center gap-3 rounded-lg border border-border bg-background/60', collapsed ? 'justify-center p-2' : 'p-2.5')}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-highlight p-px">
            <span className="flex size-full items-center justify-center rounded-full bg-card font-mono text-xs font-semibold text-foreground">
              {user ? userInitials(user.name, user.email) : '··'}
            </span>
          </span>
          {!collapsed ? (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{user ? userLabel(user.name, user.email) : '···'}</p>
                {user?.badge ? (
                  <span className="mt-0.5 inline-flex truncate rounded border border-highlight/30 bg-highlight/10 px-1.5 py-px font-mono text-[10px] font-medium text-highlight">
                    {user.badge}
                  </span>
                ) : user ? (
                  <span className="mt-0.5 block truncate font-mono text-[10px] text-muted-foreground">{user.email}</span>
                ) : null}
              </div>
              <Link
                href="/"
                className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Log out"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
