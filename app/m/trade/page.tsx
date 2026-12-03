'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'

import { GroupOperationsSheet } from '@/components/mobile/GroupOperationsSheet'
import { useMobileConnection } from '@/components/mobile/MobileGuard'
import { PositionActionsSheet } from '@/components/mobile/PositionActionsSheet'
import { PositionCard } from '@/components/mobile/PositionCard'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatMoney, formatPrice } from '@/lib/mobile/format'
import { hapticImpact } from '@/lib/mobile/haptics'
import { useMobileBook } from '@/lib/mobile/useMobileBook'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import type { Position } from '@/lib/types/terminal'

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="m-panel p-3.5">
      <p className="m-eyebrow">{label}</p>
      <p className={`m-num mt-1.5 text-[17px] font-semibold ${tone ?? 'text-[#f4f7ff]'}`}>{value}</p>
    </div>
  )
}

export default function MobileTradePage() {
  const router = useRouter()
  const { positions, pending, metrics } = useMobileBook()
  const { state: connectionState } = useMobileConnection()
  const readOnly = connectionState === 'OFFLINE'
  const closePosition = useTerminalBook((state) => state.closePosition)
  const cancelPending = useTerminalBook((state) => state.cancelPending)
  const closing = useTerminalBook((state) => state.closing)
  const cancelling = useTerminalBook((state) => state.cancelling)
  const [toClose, setToClose] = useState<Position | null>(null)
  const [actionsFor, setActionsFor] = useState<Position | null>(null)
  const [groupOpen, setGroupOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)

  async function confirmClose() {
    if (!toClose || inFlight.current || readOnly) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      const result = await closePosition(toClose.id)
      if (!result.ok) {
        setError(result.error)
        return
      }
      hapticImpact('light')
      setToClose(null)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  async function cancel(id: string) {
    if (inFlight.current || readOnly) return
    inFlight.current = true
    try {
      await cancelPending(id)
    } finally {
      inFlight.current = false
    }
  }

  return (
    <div className="min-h-dvh px-4 pb-6 pt-4 text-foreground">
      <div className="flex items-start justify-between">
        <div>
          <p className="m-eyebrow">{MOBILE_COPY.tabs.trade}</p>
          <h1 className="mt-0.5 text-[17px] font-semibold tracking-tight text-[#f4f7ff]">Open book</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="m-badge">{positions.length} {positions.length === 1 ? 'POSITION' : 'POSITIONS'}</span>
          <button
            type="button"
            aria-label={MOBILE_COPY.trade.groupOperations}
            disabled={readOnly || (positions.length === 0 && pending.length === 0)}
            onClick={() => setGroupOpen(true)}
            className="min-h-11 rounded-[10px] border border-[#223052] px-3 text-[11px] text-[#9dc0ff] disabled:opacity-40"
          >
            {MOBILE_COPY.trade.groupOperations}
          </button>
        </div>
      </div>

      <div className="m-panel mt-3 overflow-hidden p-4">
        <p className="m-eyebrow">Floating P&amp;L</p>
        <p className={`m-num mt-1.5 text-[30px] font-semibold leading-none ${metrics.floatingPnl >= 0 ? 'text-[#2fd8a4]' : 'text-[#fb7185]'}`}>
          {metrics.floatingPnl >= 0 ? '+' : ''}{formatMoney(metrics.floatingPnl)}
        </p>
        <div className="mt-3 h-px bg-gradient-to-r from-transparent via-[#223052] to-transparent" />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <p className="m-eyebrow">{MOBILE_COPY.quotes.equity}</p>
            <p className="m-num mt-1 text-sm font-semibold text-[#e7edff]">{formatMoney(metrics.equity)}</p>
          </div>
          <div>
            <p className="m-eyebrow">{MOBILE_COPY.trade.balance}</p>
            <p className="m-num mt-1 text-sm font-semibold text-[#e7edff]">{formatMoney(metrics.balance)}</p>
          </div>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Metric
          label={MOBILE_COPY.trade.daily}
          value={formatMoney(metrics.dailyLossUsed)}
          tone={metrics.dailyUsedRatio >= 1 ? 'text-[#fb7185]' : ''}
        />
        <Metric
          label={MOBILE_COPY.trade.trailing}
          value={formatMoney(metrics.trailingDrawdownUsed)}
          tone={metrics.trailingUsedRatio >= 1 ? 'text-[#fb7185]' : ''}
        />
      </div>

      <section className="mt-5">
        <h2 className="m-section-title !px-0">{MOBILE_COPY.trade.openPositions}</h2>
        {positions.length === 0 ? (
          <div className="rounded-[14px] border border-border bg-card p-5 text-center">
            <p className="text-sm text-muted-foreground">{MOBILE_COPY.trade.noPositions}</p>
            <Link href="/m/chart/EURUSD" className="mt-3 inline-flex min-h-12 items-center rounded-[10px] bg-primary px-5 text-sm font-medium text-background">
              {MOBILE_COPY.trade.openChart}
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {positions.map((position) => (
              <PositionCard
                key={position.id}
                position={position}
                onClose={() => setToClose(position)}
                onLongPress={setActionsFor}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-5">
        <h2 className="m-section-title !px-0">{MOBILE_COPY.trade.pendingOrders}</h2>
        {pending.length === 0 ? (
          <p className="rounded-[14px] border border-border bg-card p-5 text-center text-sm text-muted-foreground">
            {MOBILE_COPY.trade.noPending}
          </p>
        ) : (
          <div className="space-y-2">
            {pending.map((order) => (
              <div key={order.id} className="flex min-h-16 items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3">
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => router.push(`/m/chart/${encodeURIComponent(order.symbol)}?orderId=${order.id}&intent=modify`)}
                  aria-label={`Modify ${order.symbol}`}
                >
                  <p className="font-semibold">{order.symbol}</p>
                  <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {order.side} · {order.type} · {formatPrice(order.symbol, order.limitPrice)}
                  </p>
                </button>
                <button
                  type="button"
                  disabled={readOnly || Boolean(cancelling[order.id])}
                  onClick={() => void cancel(order.id)}
                  className="min-h-12 rounded-[10px] border border-border px-4 text-sm disabled:opacity-40"
                >
                  {cancelling[order.id] ? '…' : MOBILE_COPY.trade.cancel}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <PositionActionsSheet
        position={actionsFor}
        onClose={() => setActionsFor(null)}
        onCloseRequested={(position) => setToClose(position)}
        onGroupOperations={() => setGroupOpen(true)}
      />

      <GroupOperationsSheet
        open={groupOpen}
        onOpenChange={setGroupOpen}
        positionCount={positions.length}
        pendingCount={pending.length}
        disabled={readOnly}
      />

      <Sheet open={toClose != null} onOpenChange={(open) => { if (!open && !busy) setToClose(null) }}>
        <SheetContent side="bottom" showCloseButton={false} className="rounded-t-[20px] border-t border-border bg-card p-5 text-foreground">
          <h2 className="text-base font-semibold">{MOBILE_COPY.trade.closeTitle}</h2>
          {toClose && (
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
              {formatMoney(toClose.floatingPnl)}
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            {toClose ? MOBILE_COPY.trade.closeBody(toClose.symbol, formatMoney(toClose.floatingPnl)) : ''}
          </p>
          {error && <p role="alert" className="mt-2 text-sm text-[#f43f5e]">{error}</p>}
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setToClose(null)}
              className="min-h-12 flex-1 rounded-[10px] border border-border text-sm"
            >
              {MOBILE_COPY.trade.cancel}
            </button>
            <button
              type="button"
              disabled={readOnly || busy || Boolean(toClose && closing[toClose.id])}
              onClick={() => void confirmClose()}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-primary text-sm font-medium text-background disabled:opacity-40"
            >
              {busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
              {MOBILE_COPY.trade.close}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
