'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'

import { useMobileConnection } from '@/components/mobile/MobileGuard'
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
    <div className="rounded-[14px] border border-border bg-card p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`mt-1 font-mono text-lg font-semibold tabular-nums ${tone ?? ''}`}>{value}</p>
    </div>
  )
}

export default function MobileTradePage() {
  const { positions, pending, metrics } = useMobileBook()
  const { state: connectionState } = useMobileConnection()
  const readOnly = connectionState === 'OFFLINE'
  const closePosition = useTerminalBook((state) => state.closePosition)
  const cancelPending = useTerminalBook((state) => state.cancelPending)
  const closing = useTerminalBook((state) => state.closing)
  const cancelling = useTerminalBook((state) => state.cancelling)
  const [toClose, setToClose] = useState<Position | null>(null)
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
    <div className="min-h-dvh bg-background px-4 py-3 text-foreground">
      <div className="grid grid-cols-2 gap-2">
        <Metric label={MOBILE_COPY.quotes.equity} value={formatMoney(metrics.equity)} />
        <Metric label={MOBILE_COPY.trade.balance} value={formatMoney(metrics.balance)} />
        <Metric
          label={MOBILE_COPY.trade.daily}
          value={formatMoney(metrics.dailyLossUsed)}
          tone={metrics.dailyUsedRatio >= 1 ? 'text-[#f43f5e]' : ''}
        />
        <Metric
          label={MOBILE_COPY.trade.trailing}
          value={formatMoney(metrics.trailingDrawdownUsed)}
          tone={metrics.trailingUsedRatio >= 1 ? 'text-[#f43f5e]' : ''}
        />
      </div>

      <section className="mt-5">
        <h2 className="mb-2 text-sm font-semibold">{MOBILE_COPY.trade.openPositions}</h2>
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
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-5">
        <h2 className="mb-2 text-sm font-semibold">{MOBILE_COPY.trade.pendingOrders}</h2>
        {pending.length === 0 ? (
          <p className="rounded-[14px] border border-border bg-card p-5 text-center text-sm text-muted-foreground">
            {MOBILE_COPY.trade.noPending}
          </p>
        ) : (
          <div className="space-y-2">
            {pending.map((order) => (
              <div key={order.id} className="flex min-h-16 items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{order.symbol}</p>
                  <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {order.side} · {order.type} · {formatPrice(order.symbol, order.limitPrice)}
                  </p>
                </div>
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
