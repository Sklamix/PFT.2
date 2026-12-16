'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, CalendarDays, LifeBuoy, LogOut, RefreshCw } from 'lucide-react'

import { CredentialsCard } from '@/components/mobile/CredentialsCard'
import { InstallAppCard } from '@/components/mobile/InstallAppCard'
import { UpdateCard } from '@/components/mobile/UpdateCard'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useMobileSession } from '@/components/mobile/MobileGuard'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { hapticSelection } from '@/lib/mobile/haptics'
import { useMobileBook } from '@/lib/mobile/useMobileBook'

export default function MobileMorePage() {
  const router = useRouter()
  const { accounts, activeAccountId, trader } = useMobileSession()
  const { account, metrics } = useMobileBook()
  const [switchOpen, setSwitchOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function switchAccount(id: string) {
    if (busy) return
    setBusy(true)
    try {
      await fetch('/api/terminal/active-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ accountId: id }),
      })
      window.location.replace(`/m?account=${encodeURIComponent(id)}`)
    } finally {
      setBusy(false)
    }
  }

  async function logOut() {
    if (busy) return
    setBusy(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST', cache: 'no-store' })
      router.replace('/m/login')
    } finally {
      setBusy(false)
    }
  }

  const menuItems = [
    { href: '/dashboard/calendar', label: MOBILE_COPY.more.calendar, icon: CalendarDays },
    { href: '/dashboard/settings', label: MOBILE_COPY.more.notifications, icon: Bell },
    { href: '/dashboard/support', label: MOBILE_COPY.more.support, icon: LifeBuoy },
  ]

  return (
    <div className="space-y-4 px-4 pb-6 pt-4 text-foreground">
      <div className="flex items-center gap-3">
        <div className="m-symbol-tile !h-11 !w-11 !text-[13px]" aria-hidden>
          {(trader?.name ?? 'PT').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="m-eyebrow">{MOBILE_COPY.tabs.more}</p>
          <h1 className="mt-0.5 truncate text-[17px] font-semibold tracking-tight text-[#f4f7ff]">
            {trader?.name ?? 'Trader'}
          </h1>
        </div>
        <span className="m-badge">
          <span className="m-live-dot" aria-hidden />
          Live
        </span>
      </div>

      <CredentialsCard account={account} />
      <InstallAppCard />
      <UpdateCard />

      <section className="m-panel p-4">
        <h2 className="m-eyebrow !mb-3">{MOBILE_COPY.more.riskRules}</h2>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-muted-foreground">{MOBILE_COPY.more.dailyLossLimit}</dt>
            <dd className="font-mono tabular-nums">{((metrics.dailyLossLimitPct ?? 0) * 100).toFixed(0)}%</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{MOBILE_COPY.more.trailingDrawdown}</dt>
            <dd className="font-mono tabular-nums">{((metrics.trailingDrawdownLimitPct ?? 0) * 100).toFixed(0)}%</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{MOBILE_COPY.more.newsWindows}</dt>
            <dd className="text-xs leading-relaxed">{MOBILE_COPY.more.newsRule}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{MOBILE_COPY.more.weekend}</dt>
            <dd className="text-xs leading-relaxed">{MOBILE_COPY.more.weekendRule}</dd>
          </div>
        </dl>
      </section>

      <section className="m-panel overflow-hidden">
        {menuItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={() => hapticSelection()}
            className="flex min-h-12 items-center gap-3 border-b border-border px-4 text-sm last:border-0"
          >
            <Icon aria-hidden className="h-4 w-4 text-muted-foreground" />
            {label}
          </Link>
        ))}
        {accounts.length > 1 && (
          <button
            type="button"
            onClick={() => setSwitchOpen(true)}
            className="flex min-h-12 w-full items-center gap-3 border-t border-border px-4 text-left text-sm"
          >
            <RefreshCw aria-hidden className="h-4 w-4 text-muted-foreground" />
            {MOBILE_COPY.more.switchAccount}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void logOut()}
          className="flex min-h-12 w-full items-center gap-3 border-t border-border px-4 text-left text-sm text-[#f43f5e] disabled:opacity-40"
        >
          <LogOut aria-hidden className="h-4 w-4" />
          {MOBILE_COPY.more.logOut}
        </button>
      </section>

      <Sheet open={switchOpen} onOpenChange={setSwitchOpen}>
        <SheetContent side="bottom" className="rounded-t-[20px] border-t border-border bg-card p-4 text-foreground">
          <h2 className="mb-3 text-base font-semibold">{MOBILE_COPY.more.switchAccount}</h2>
          <div className="space-y-2">
            {accounts.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={busy}
                onClick={() => void switchAccount(item.id)}
                className={`flex min-h-12 w-full items-center justify-between rounded-[10px] border px-3 text-sm ${
                  item.id === activeAccountId ? 'border-primary text-primary' : 'border-border'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.displayId}
                  {item.isDemo ? (
                    <span className="rounded border border-amber-500/40 px-1.5 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                      Demo
                    </span>
                  ) : null}
                </span>
                <span className="text-xs text-muted-foreground">{item.status}</span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
