'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CandlestickChart, History, Layers, Menu, Search, type LucideIcon } from 'lucide-react'

import { MOBILE_COPY } from '@/lib/mobile/copy'

const TABS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: '/m', label: MOBILE_COPY.tabs.quotes, icon: Search },
  { href: '/m/chart', label: MOBILE_COPY.tabs.chart, icon: CandlestickChart },
  { href: '/m/trade', label: MOBILE_COPY.tabs.trade, icon: Layers },
  { href: '/m/history', label: MOBILE_COPY.tabs.history, icon: History },
  { href: '/m/more', label: MOBILE_COPY.tabs.more, icon: Menu },
]

function isActive(pathname: string, href: string) {
  if (href === '/m') return pathname === '/m'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppTabBar() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Terminal sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-14 items-stretch">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname ?? '', href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[11px] ${
                active ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              {active && <span aria-hidden className="absolute inset-x-0 top-0 mx-auto h-0.5 w-8 rounded-full bg-primary" />}
              <Icon aria-hidden className="h-5 w-5" strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
