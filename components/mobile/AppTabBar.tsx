'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CandlestickChart, History, Layers3, Menu, Radio, type LucideIcon } from 'lucide-react'

import { MOBILE_COPY } from '@/lib/mobile/copy'

const TABS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: '/m', label: MOBILE_COPY.tabs.quotes, icon: Radio },
  { href: '/m/chart', label: MOBILE_COPY.tabs.chart, icon: CandlestickChart },
  { href: '/m/trade', label: MOBILE_COPY.tabs.trade, icon: Layers3 },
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
    <nav aria-label="Terminal sections" className="m-tabbar">
      <div className="flex items-stretch">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname ?? '', href)
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className="m-tab">
              <Icon aria-hidden className="h-[19px] w-[19px]" strokeWidth={active ? 2.1 : 1.7} />
              <span>{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
