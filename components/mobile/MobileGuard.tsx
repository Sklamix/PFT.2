'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

import { AppTabBar } from '@/components/mobile/AppTabBar'
import { InstallPrompt } from '@/components/mobile/InstallPrompt'
import { OrderSheet } from '@/components/mobile/OrderSheet'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useConnection, type ConnectionState } from '@/lib/mobile/useConnection'
import { useMobileToast } from '@/lib/mobile/useMobileToast'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'

type AccountSummary = { id: string; displayId: string; status: string; planSize: number }

type MobileSession = {
  status: 'loading' | 'ready' | 'unauthorized' | 'no-accounts' | 'error'
  trader: { sub: string; email: string; name: string } | null
  accounts: AccountSummary[]
  activeAccountId: string | null
  retry: () => void
}

const MobileSessionContext = createContext<MobileSession | null>(null)
const MobileConnectionContext = createContext<{ state: ConnectionState; consecutiveErrors: number } | null>(null)

export function useMobileSession(): MobileSession {
  const value = useContext(MobileSessionContext)
  if (!value) throw new Error('useMobileSession must be used inside MobileGuard')
  return value
}

export function useMobileConnection() {
  const value = useContext(MobileConnectionContext)
  if (!value) throw new Error('useMobileConnection must be used inside MobileGuard')
  return value
}

function CenterCard({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-center text-foreground">
      <p className="text-base font-semibold">{title}</p>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      {action}
    </div>
  )
}

export function MobileGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const init = useTerminalBook((state) => state.init)
  const [attempt, setAttempt] = useState(0)
  const [session, setSession] = useState<MobileSession>({
    status: 'loading',
    trader: null,
    accounts: [],
    activeAccountId: null,
    retry: () => undefined,
  })
  const [exitOpen, setExitOpen] = useState(false)
  const toast = useMobileToast((state) => state.message)
  const connection = useConnection()
  const pathRef = useRef(pathname)

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    pathRef.current = pathname
  }, [pathname])

  useEffect(() => {
    if (pathname === '/m/login') return
    let disposed = false
    const controller = new AbortController()

    async function load() {
      setSession((current) => ({ ...current, status: 'loading' }))
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal })
        if (disposed) return
        if (response.status === 401) {
          router.replace('/m/login')
          return
        }
        if (!response.ok) throw new Error(`Session lookup returned ${response.status}`)
        const data = (await response.json()) as {
          trader?: { sub: string; email: string; name: string }
          accounts?: AccountSummary[]
          lastActiveAccountId?: string | null
        }
        const accounts = Array.isArray(data.accounts) ? data.accounts : []
        if (accounts.length === 0) {
          setSession((current) => ({ ...current, status: 'no-accounts', trader: data.trader ?? null, accounts }))
          return
        }

        const requested = new URLSearchParams(window.location.search).get('account')
        const active =
          accounts.find((account) => account.id === requested) ??
          accounts.find((account) => account.id === data.lastActiveAccountId) ??
          accounts.find((account) => account.status === 'ACTIVE') ??
          accounts[0]
        if (requested && requested !== active.id) {
          // The deep-linked account is not owned by this session; persist the valid one.
          await fetch('/api/terminal/active-account', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accountId: active.id }),
            cache: 'no-store',
          }).catch(() => undefined)
        }
        await init(active.id)
        if (disposed) return
        setSession({
          status: 'ready',
          trader: data.trader ?? null,
          accounts,
          activeAccountId: active.id,
          retry,
        })
      } catch (error) {
        if (disposed || (error instanceof Error && error.name === 'AbortError')) return
        setSession((current) => ({ ...current, status: 'error', retry }))
      }
    }

    void load()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [attempt, init, pathname, retry, router])

  // Android back at the root shows our own dialog instead of leaving the WebView.
  useEffect(() => {
    const onPop = () => {
      if (pathRef.current !== '/m') return
      window.history.pushState({}, '', '/m')
      setExitOpen(true)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // The login screen owns the whole viewport: no session check, no tab bar.
  if (pathname === '/m/login') {
    return <div className="min-h-dvh bg-background text-foreground">{children}</div>
  }

  if (session.status === 'loading') {
    return <CenterCard title={MOBILE_COPY.guard.checking} />
  }
  if (session.status === 'error') {
    return (
      <CenterCard
        title={MOBILE_COPY.guard.loadFailed}
        action={
          <button
            type="button"
            onClick={session.retry}
            className="min-h-12 rounded-[10px] bg-primary px-5 text-sm font-medium text-background"
          >
            {MOBILE_COPY.guard.retry}
          </button>
        }
      />
    )
  }
  if (session.status === 'no-accounts') {
    return (
      <CenterCard
        title={MOBILE_COPY.guard.noAccounts}
        hint={MOBILE_COPY.guard.noAccountsHint}
        action={
          <Link
            href="/dashboard/billing"
            className="min-h-12 rounded-[10px] bg-primary px-5 text-sm font-medium text-background"
          >
            {MOBILE_COPY.guard.goToBilling}
          </Link>
        }
      />
    )
  }

  return (
    <MobileSessionContext.Provider value={session}>
      <MobileConnectionContext.Provider value={connection}>
      <div className="min-h-dvh bg-background pb-[calc(56px+env(safe-area-inset-bottom))] text-foreground">
        {connection.state === 'OFFLINE' && (
          <div role="status" className="bg-[#f43f5e]/15 px-4 py-2 text-center text-xs text-[#f43f5e]">
            {MOBILE_COPY.connection.lost}
          </div>
        )}
        {children}
        <InstallPrompt />
        <AppTabBar />
        <OrderSheet />
        {toast && (
          <div role="status" className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-50 mx-auto w-fit rounded-[10px] border border-border bg-card px-4 py-2 text-sm">
            {toast}
          </div>
        )}
        {exitOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040a]/60 px-6">
            <div role="dialog" aria-modal="true" aria-labelledby="mobile-exit-title" className="w-full max-w-sm rounded-[20px] border border-border bg-card p-5">
              <h2 id="mobile-exit-title" className="text-base font-semibold">{MOBILE_COPY.guard.exitTitle}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{MOBILE_COPY.guard.exitBody}</p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setExitOpen(false)}
                  className="min-h-12 flex-1 rounded-[10px] border border-border text-sm"
                >
                  {MOBILE_COPY.guard.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExitOpen(false)
                    window.close()
                  }}
                  className="min-h-12 flex-1 rounded-[10px] bg-primary text-sm font-medium text-background"
                >
                  {MOBILE_COPY.guard.exit}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      </MobileConnectionContext.Provider>
    </MobileSessionContext.Provider>
  )
}
