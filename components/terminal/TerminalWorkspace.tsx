'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, Loader2, LogOut, Plus, RefreshCw, Rocket, X, XCircle } from 'lucide-react'
import { ChallengeCalculator } from '@/components/challenge-calculator'
import { useMarketData } from '@/hooks/useMarketData'
import { Button } from '@/components/ui/button'
import { PFTMessageCard } from '@/components/messages/PFTMessageCard'
import { formatPrice } from '@/lib/challenges'
import { redirectToLogin, useTerminalBook } from '@/lib/stores/useTerminalBook'
import { useNotifications } from '@/lib/stores/useNotifications'
import { loadStoredFavorites } from '@/lib/stores/useFavoritesStore'
import { loadStoredTimeZone, subscribeTimeZone, syncTimeZone } from '@/lib/stores/useTimezoneStore'
import { useOrderTicketStore } from '@/lib/stores/useOrderTicketStore'
import { useTradingStore } from '@/lib/stores/useTradingStore'
import { cn } from '@/lib/utils'
import { EconomicCalendarPanel } from './EconomicCalendarPanel'
import { OrderPanel } from './OrderPanel'
import { PositionsTable } from './PositionsTable'
import { ResetAccountDialog } from './ResetAccountDialog'
import { TerminalHeader } from './TerminalHeader'
import { TradingChart } from './TradingChart'

const RISK_SYNC_MS = 2000
const ORDER_POLL_MS = 10_000

type CheckoutOrder = {
  id: string
  status: 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED' | 'REFUNDED'
  amount: number
  createdAt: string
  planSize: number | null
  evaluationLabel: string | null
  paymentUrl: string | null
}

function switchAccount(accountId: string) {
  // Fire-and-forget: the account memory endpoint must not block the switch.
  void fetch('/api/terminal/active-account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId }),
  }).catch(() => null)
  const url = new URL(window.location.href)
  url.searchParams.set('account', accountId)
  window.history.replaceState(null, '', url)
  void useTerminalBook.getState().init(accountId)
}

export function TerminalWorkspace() {
  useMarketData()
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol)
  const bid = useTradingStore((state) => state.bid)
  const ask = useTradingStore((state) => state.ask)
  const currentPrice = useTradingStore((state) => state.currentPrice)
  const connectionStatus = useTradingStore((state) => state.connectionStatus)
  const markMarket = useTerminalBook((state) => state.markMarket)
  const init = useTerminalBook((state) => state.init)
  const sync = useTerminalBook((state) => state.sync)
  const pushNotification = useNotifications((state) => state.push)
  const hydrateNotifications = useNotifications((state) => state.hydrate)
  const accountStatus = useTerminalBook((state) => state.account?.status)
  const loadState = useTerminalBook((state) => state.loadState)
  const loadError = useTerminalBook((state) => state.loadError)
  const openCount = useTerminalBook((state) => state.positions.length)
  const pendingCount = useTerminalBook((state) => state.pending.length)

  const [trader, setTrader] = useState<TraderMe | null>(null)
  const [orders, setOrders] = useState<CheckoutOrder[] | null>(null)
  const [activatedAccount, setActivatedAccount] = useState<{ id: string; displayId: string } | null>(null)
  const knownAccountIds = useRef<string[] | null>(null)
  const [challengeViewOpen, setChallengeViewOpen] = useState(false)
  const accountId = useTerminalBook((state) => state.accountId)
  const hasNoAccounts = loadState === 'error' && loadError === 'No trading accounts on this login yet'

  useEffect(() => {
    loadStoredTimeZone()
    void loadStoredFavorites()
    return subscribeTimeZone()
  }, [])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadStoredTimeZone()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useEffect(() => {
    hydrateNotifications()
  }, [hydrateNotifications])

  const loadOrders = useCallback(async () => {
    const response = await fetch('/api/checkout/pending', { cache: 'no-store' }).catch(() => null)
    if (!response?.ok) return
    const data = (await response.json().catch(() => null)) as { orders?: CheckoutOrder[] } | null
    if (Array.isArray(data?.orders)) setOrders(data!.orders)
  }, [])

  const loadTrader = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    const response = await fetch('/api/auth/me', { cache: 'no-store' }).catch(() => null)
    if (response?.status === 401) return redirectToLogin()
    const data = (await response?.json().catch(() => null)) as TraderMe | null
    if (!response?.ok || !data?.accounts) {
      useTerminalBook.setState({ loadState: 'error', loadError: 'Unable to load your accounts' })
      return
    }
    setTrader(data)
    if (typeof data.timeZone === 'string') syncTimeZone(data.timeZone)
    // A background refresh must never re-init an account the trader is actively using.
    const activeId = useTerminalBook.getState().accountId
    if (mode === 'refresh' && activeId && data.accounts.some((account) => account.id === activeId)) return
    const requested = new URLSearchParams(window.location.search).get('account')?.trim()
    const lastActiveAccountId = data.lastActiveAccountId
    const target =
      data.accounts.find((account) => account.id === requested) ??
      data.accounts.find((account) => account.id === lastActiveAccountId) ??
      data.accounts.find((account) => account.status === 'ACTIVE') ??
      data.accounts[0]
    if (!target) {
      useTerminalBook.setState({ loadState: 'error', loadError: 'No trading accounts on this login yet' })
      return
    }
    if (target.id !== requested) switchAccount(target.id)
    else void init(target.id)
  }, [init])

  useEffect(() => {
    void loadTrader().then(loadOrders)
  }, [loadTrader, loadOrders])

  // Account-level preference: survives reload and re-login. Local storage covers the
  // first render before the settings response arrives; the server wins afterwards.
  const setAdvancedOrderTypes = useOrderTicketStore((state) => state.setAdvancedOrderTypes)
  useEffect(() => {
    let cancelled = false
    async function load() {
      const response = await fetch('/api/settings', { cache: 'no-store' }).catch(() => null)
      if (response?.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          preferences?: { advancedOrderTypes?: boolean } | null
        } | null
        if (!cancelled && data?.preferences?.advancedOrderTypes !== undefined) {
          setAdvancedOrderTypes(data.preferences.advancedOrderTypes)
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [setAdvancedOrderTypes])

  const pendingOrders = (orders ?? []).filter((order) => order.status === 'PENDING' || order.status === 'PAID')
  const failedOrders = (orders ?? []).filter((order) => order.status === 'FAILED' || order.status === 'EXPIRED')

  // Keep polling while a payment is confirming — even when the trader already has other accounts.
  useEffect(() => {
    if (!hasNoAccounts && pendingOrders.length === 0) return
    const timer = setInterval(() => {
      void loadTrader('refresh').then(loadOrders)
    }, ORDER_POLL_MS)
    return () => clearInterval(timer)
  }, [hasNoAccounts, pendingOrders.length, loadTrader, loadOrders])

  // Announce an account that appeared while the trader already had others (no forced switch).
  useEffect(() => {
    const accounts = trader?.accounts
    if (!accounts) return
    const previous = knownAccountIds.current
    knownAccountIds.current = accounts.map((account) => account.id)
    if (!previous || previous.length === 0) return
    const added = accounts.find((account) => !previous.includes(account.id))
    if (added) setActivatedAccount({ id: added.id, displayId: added.displayId })
  }, [trader])

  // A payment that is still processing becomes a persistent notification instead of a full-width banner.
  const latestPendingOrderId = pendingOrders[0]?.id ?? null
  useEffect(() => {
    const order = orders?.find((candidate) => candidate.id === latestPendingOrderId) ?? null
    if (!latestPendingOrderId || !order) return
    pushNotification({
      id: `payment:${order.id}`,
      kind: 'payment',
      tone: 'info',
      title: 'New challenge is processing',
      message: 'New challenge is processing — the account will appear in the selector automatically once the payment confirms.',
      action: { label: 'Return to payment', href: order.paymentUrl ?? undefined },
    })
  }, [latestPendingOrderId, orders, pushNotification])

  // An activated account becomes a notification with an action back into the terminal.
  useEffect(() => {
    if (!activatedAccount) return
    pushNotification({
      id: `account-ready:${activatedAccount.id}`,
      kind: 'account',
      tone: 'success',
      title: 'Account ready',
      message: `Account ${activatedAccount.displayId} is ready.`,
      action: { label: 'Open account', onOpen: () => switchAccount(activatedAccount.id) },
    })
  }, [activatedAccount, pushNotification])

  useEffect(() => {
    if (connectionStatus !== 'CONNECTED') return
    if (!Number.isFinite(bid) || !Number.isFinite(ask) || !Number.isFinite(currentPrice)) return
    markMarket(selectedSymbol, bid, ask, currentPrice)
  }, [ask, bid, connectionStatus, currentPrice, markMarket, selectedSymbol])

  useEffect(() => {
    if (accountStatus !== 'ACTIVE' || (openCount === 0 && pendingCount === 0)) return
    const timer = setInterval(() => void sync(), RISK_SYNC_MS)
    return () => clearInterval(timer)
  }, [accountStatus, openCount, pendingCount, sync])

  return (
    <div data-terminal-root className="flex min-h-0 flex-1 flex-col overflow-x-hidden bg-[linear-gradient(180deg,#0A101E,#0B1121)]">
      {trader && (
        <div className="mx-6 mt-6 mb-3 overflow-hidden rounded-[16px] border border-white/[0.08] bg-[#080E1C] shadow-[0_24px_60px_-40px_rgba(0,0,0,0.9)]">
          <AccountBar
            trader={trader}
            accountId={accountId}
            challengeViewOpen={challengeViewOpen}
            onNewChallenge={() => setChallengeViewOpen(true)}
            onBackToTerminal={() => setChallengeViewOpen(false)}
          />
          {!challengeViewOpen && !hasNoAccounts ? <TerminalHeader /> : null}
        </div>
      )}
      {challengeViewOpen && trader ? (
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full max-w-[1600px] animate-step-in flex-col justify-center px-3 py-5 sm:px-6 lg:px-8">
            <header className="mx-auto mb-3 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-primary">Trader workspace</p>
              <h1 className="mt-2 text-2xl font-semibold text-foreground">Choose your next challenge</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Configure your account and complete checkout here. The new account will be linked to {trader.trader.email}.
              </p>
            </header>
            <ChallengeCalculator
              presentation="embedded"
              customer={{ email: trader.trader.email, name: trader.trader.name }}
            />
          </div>
        </main>
      ) : hasNoAccounts && pendingOrders.length > 0 ? (
        <PaymentProcessingState orders={pendingOrders} onRefresh={() => void loadOrders()} />
      ) : hasNoAccounts && failedOrders.length > 0 ? (
        <PaymentFailedState orders={failedOrders} onNewChallenge={() => setChallengeViewOpen(true)} />
      ) : hasNoAccounts ? (
        <NoAccountsState onNewChallenge={() => setChallengeViewOpen(true)} />
      ) : (
        <>
          <NoticeBar />
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:flex-row">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <TradingChart />
              <PositionsTable />
              <EconomicCalendarPanel />
            </div>
            <OrderPanel />
          </div>
        </>
      )}
    </div>
  )
}

function NoAccountsState({ onNewChallenge }: { onNewChallenge: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <PFTMessageCard
        tone="info"
        icon={<Rocket className="size-6" />}
        eyebrow="Trader workspace"
        title="No challenge accounts yet"
        description="No trading accounts are linked to this login yet. Choose a challenge to create your own account. The accounts shown in the old dashboard were examples only and cannot be used to trade."
        actions={
          <button
            type="button"
            onClick={onNewChallenge}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-linear-to-r from-primary via-highlight to-primary bg-size-[200%_100%] bg-left px-5 text-sm font-semibold text-primary-foreground shadow-[0_0_28px_-12px] shadow-primary transition-[background-position,box-shadow] duration-300 hover:bg-right hover:shadow-[0_0_36px_-10px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Plus className="size-4" aria-hidden="true" />
            New Challenge
          </button>
        }
      />
    </main>
  )
}

function PaymentProcessingState({ orders, onRefresh }: { orders: CheckoutOrder[]; onRefresh: () => void }) {
  const latest = orders[0]
  const latestOrderDate = formatDate(new Date(latest.createdAt))

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <PFTMessageCard
        tone="pending"
        icon={<Loader2 className="size-6 motion-safe:animate-spin" />}
        eyebrow="Payment processing"
        title="Your challenge is being set up"
        description="We are confirming your payment and provisioning the account. Your PFT terminal credentials are emailed the moment it completes — the account will appear in this workspace automatically."
        details={[
          ['Plan', latest?.planSize ? `${Math.round(latest.planSize / 1000)}k${latest.evaluationLabel ? ` · ${latest.evaluationLabel}` : ''}` : '—'],
          ['Total', latest ? `${formatPrice(latest.amount)} USD` : '—'],
          ...(latest ? [['Order', latestOrderDate] as [string, string]] : []),
        ]}
        actions={
          <>
            {latest.paymentUrl ? (
              <a
                href={latest.paymentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 text-sm font-semibold text-emerald-950 shadow-[0_0_28px_-10px_rgba(16,185,129,0.7)] transition hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:outline-none"
              >
                Return to payment
              </a>
            ) : null}
            <Button variant="outline" size="sm" className="gap-1.5" onClick={onRefresh} aria-label="Check payment status now">
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Check status now
            </Button>
            <p className="text-xs text-slate-500">Status refreshes automatically every 10 seconds.</p>
          </>
        }
      />
    </main>
  )
}

function PaymentFailedState({ orders, onNewChallenge }: { orders: CheckoutOrder[]; onNewChallenge: () => void }) {
  const latest = orders[0]
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <PFTMessageCard
        tone="error"
        icon={<XCircle className="size-6" />}
        eyebrow="Checkout incomplete"
        title="Your payment was not completed"
        description={`Your last order${latest?.planSize ? `, ${Math.round(latest.planSize / 1000)}k ${latest?.evaluationLabel ?? ''},` : ''} expired or failed before the transfer confirmed — you were not charged for a challenge account. Start a new checkout to try again.`}
        actions={
          <>
            {latest.paymentUrl ? (
              <a
                href={latest.paymentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 text-sm font-semibold text-emerald-300 transition hover:border-emerald-400/60 hover:bg-emerald-500/20"
              >
                Return to payment
              </a>
            ) : null}
            <button
              type="button"
              onClick={onNewChallenge}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-linear-to-r from-primary via-highlight to-primary bg-size-[200%_100%] bg-left px-5 text-sm font-semibold text-primary-foreground shadow-[0_0_28px_-12px] shadow-primary transition-[background-position,box-shadow] duration-300 hover:bg-right hover:shadow-[0_0_36px_-10px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Plus className="size-4" aria-hidden="true" />
              New Challenge
            </button>
          </>
        }
      />
    </main>
  )
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(value)
}

interface TraderMe {
  trader: { sub: string; email: string; name: string }
  accounts: { id: string; displayId: string; status: string; planSize: number }[]
  lastActiveAccountId: string | null
  timeZone?: string | null
}

async function signOut() {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
  window.location.assign('/login')
}

function AccountBar({
  trader,
  accountId,
  challengeViewOpen,
  onNewChallenge,
  onBackToTerminal,
}: {
  trader: TraderMe
  accountId: string
  challengeViewOpen: boolean
  onNewChallenge: () => void
  onBackToTerminal: () => void
}) {
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-3 border-b border-white/[0.06] px-6 py-2 text-xs">
      {trader.accounts.length > 0 ? (
        <label className="flex items-center gap-3">
          <span className="text-[13px] font-semibold text-[#307DFD]">Account</span>
          <span className="relative">
            <select
              value={accountId}
              onChange={(event) => switchAccount(event.target.value)}
              className="h-[38px] w-[300px] max-w-full appearance-none rounded-full border border-white/[0.08] bg-[#0B1224] pl-4 pr-10 font-mono text-[14px] text-[#F4F7FF] outline-none focus-visible:ring-2 focus-visible:ring-[#307DFD]/50"
            >
              {trader.accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.displayId} · {account.status.replace(/_/g, ' ').toLowerCase()}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#8FA3C4]" aria-hidden="true" />
          </span>
        </label>
      ) : (
        <span className="text-[13px] text-[#8FA3C4]">No linked trading accounts</span>
      )}
      <span className="ml-auto truncate text-[13px] text-[#8FA3C4]">{trader.trader.email}</span>
      <button
        type="button"
        onClick={challengeViewOpen ? onBackToTerminal : onNewChallenge}
        className="group inline-flex h-[38px] items-center gap-2 rounded-full bg-linear-to-r from-[#307DFD] to-[#30C8F1] px-4 text-[14px] font-semibold text-white shadow-[0_0_20px_-12px_rgba(48,125,253,0.9)] transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#307DFD]/60 focus-visible:outline-none"
      >
        {challengeViewOpen
          ? <ArrowLeft className="size-4" aria-hidden="true" />
          : <Plus className="size-4 transition-transform group-hover:rotate-90" aria-hidden="true" />}
        {challengeViewOpen ? 'Back to terminal' : 'New Challenge'}
      </button>
      <Button
        size="sm"
        variant="ghost"
        className="h-[38px] gap-2 px-3 text-[14px] font-medium text-[#F4F7FF]"
        onClick={() => void signOut()}
      >
        <LogOut className="size-4" aria-hidden="true" />
        Sign out
      </Button>
    </div>
  )
}

function NoticeBar() {
  const notice = useTerminalBook((state) => state.notice)
  const loadState = useTerminalBook((state) => state.loadState)
  const loadError = useTerminalBook((state) => state.loadError)
  const account = useTerminalBook((state) => state.account)
  const dismissNotice = useTerminalBook((state) => state.dismissNotice)
  const pushNotification = useNotifications((state) => state.push)
  const [resetOpen, setResetOpen] = useState(false)

  // Trade/account events leave the full-width banner and become history rows.
  // Breach notices stay as the persistent status banner.
  useEffect(() => {
    if (!notice || notice.kind === 'account') return
    if (!notice.id) return
    pushNotification({
      id: notice.id,
      kind: notice.kind ?? 'system',
      tone: notice.tone === 'success' ? 'success' : notice.tone === 'danger' ? 'danger' : 'info',
      title: notice.title ?? 'Notification',
      message: notice.message,
      ref: notice.ref,
    })
    dismissNotice()
  }, [notice, pushNotification, dismissNotice])

  if (loadState === 'error') {
    return <Banner tone="danger" message={`Trading account unavailable: ${loadError ?? 'unknown error'}`} />
  }

  const breached = account && (account.status === 'BREACHED' || account.status === 'BREACHED_DAILY' || account.status === 'BREACHED_MAX')
  // FUNDED accounts trade normally; only non-trading statuses get the banner.
  const tradingDisabled = account && account.status !== 'ACTIVE' && account.status !== 'FUNDED'

  return (
    <>
      {account && tradingDisabled ? (
        <Banner
          tone="danger"
          message={`Account ${account.displayId} is ${account.status}${account.breachReason ? ` — ${account.breachReason}` : ''}. Trading is disabled.`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {account.activeSiblingAccountId ? (
                <Button size="sm" variant="outline" onClick={() => switchAccount(account.activeSiblingAccountId!)}>
                  Switch to {account.activeSiblingDisplayId ?? 'active account'}
                </Button>
              ) : null}
              {breached ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => setResetOpen(true)}>
                    Reset account
                  </Button>
                  <a href="/dashboard/support" className="text-xs underline text-foreground/80 transition-colors hover:text-foreground">
                    Contact support
                  </a>
                </>
              ) : null}
            </div>
          }
        />
      ) : null}
      {breached ? (
        <ResetAccountDialog accountId={account.id} open={resetOpen} onOpenChange={setResetOpen} />
      ) : null}
      {notice && notice.kind === 'account' ? (
        <Banner
          tone={notice.tone}
          message={notice.message}
          onDismiss={dismissNotice}
          action={
            notice.switchToAccountId && notice.switchToAccountId !== account?.activeSiblingAccountId ? (
              <Button size="sm" variant="outline" onClick={() => switchAccount(notice.switchToAccountId!)}>
                Switch to standby account
              </Button>
            ) : null
          }
        />
      ) : null}
    </>
  )
}

function Banner({
  tone,
  message,
  action,
  onDismiss,
}: {
  tone: 'info' | 'success' | 'danger'
  message: string
  action?: React.ReactNode
  onDismiss?: () => void
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-xs',
        tone === 'danger' && 'border-danger/40 bg-danger/10 text-danger',
        tone === 'success' && 'border-primary/40 bg-primary/10 text-primary',
        tone === 'info' && 'border-border bg-secondary/60 text-foreground',
      )}
    >
      <p className="min-w-0 flex-1">{message}</p>
      {action}
      {onDismiss ? (
        <Button variant="ghost" size="icon-xs" aria-label="Dismiss" onClick={onDismiss}>
          <X className="size-3.5" />
        </Button>
      ) : null}
    </div>
  )
}
