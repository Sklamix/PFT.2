'use client'

import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'

import {
  Sheet,
  SheetContent,
  SheetOverlay,
} from '@/components/ui/sheet'
import { calculatePnlUsd, getSymbol, pipValueUsd, requiredMarginUsd } from '@/lib/constants/symbols'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatLots, formatMoney, formatPips, formatPrice } from '@/lib/mobile/format'
import { hapticSelection } from '@/lib/mobile/haptics'
import { useMobileBook } from '@/lib/mobile/useMobileBook'
import { useOrderSheet } from '@/lib/mobile/useOrderSheet'
import { useOrderSubmit } from '@/lib/mobile/useOrderSubmit'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'

const LOT_PRESETS = [0.1, 0.5, 1] as const
const MIN_LOTS = 0.01
const MAX_LOTS = 50

export function OrderSheet() {
  const intent = useOrderSheet((state) => state.intent)
  const close = useOrderSheet((state) => state.close)
  const { metrics } = useMobileBook()
  const leverage = useTerminalBook((state) => state.account?.leverage ?? 100)
  const [lotsText, setLotsText] = useState('0.10')
  const [stopLoss, setStopLoss] = useState('')
  const [takeProfit, setTakeProfit] = useState('')

  const submit = useOrderSubmit(intent ?? {
    symbol: '',
    side: 'BUY',
    quote: null,
    idempotencyKey: '',
  })

  const preview = useMemo(() => {
    if (!intent) return null
    const meta = getSymbol(intent.symbol)
    const lots = Number(lotsText)
    const validLots = Number.isFinite(lots) && lots >= MIN_LOTS && lots <= MAX_LOTS
    const entry =
      intent.quote && Number.isFinite(intent.quote.bid) && Number.isFinite(intent.quote.ask)
        ? intent.side === 'BUY'
          ? intent.quote.ask
          : intent.quote.bid
        : meta.mockBasePrice
    const sl = stopLoss.trim() === '' ? null : Number(stopLoss)
    const tp = takeProfit.trim() === '' ? null : Number(takeProfit)
    const margin = validLots ? requiredMarginUsd(intent.symbol, lots, entry, leverage) : 0
    const pipValue = validLots ? pipValueUsd(intent.symbol, lots, entry) : 0
    const riskUsd = validLots && sl != null && Number.isFinite(sl) && sl > 0
      ? Math.abs(calculatePnlUsd(intent.symbol, intent.side, lots, entry, sl))
      : 0
    return { lots, validLots, entry, sl, tp, margin, pipValue, riskUsd }
  }, [intent, leverage, lotsText, stopLoss, takeProfit])

  const dailyRatio = metrics.dailyUsedRatio ?? 0
  const afterSlRatio =
    metrics.dailyLossLimitUsd > 0
      ? (metrics.dailyLossUsed + (preview?.riskUsd ?? 0)) / metrics.dailyLossLimitUsd
      : 0
  const marginExceeds = Boolean(preview && preview.margin > metrics.freeMargin + 0.005)
  const exceedsDaily = afterSlRatio >= 1
  const riskReason = !preview?.validLots
    ? MOBILE_COPY.order.invalidLots
    : marginExceeds
      ? MOBILE_COPY.order.insufficientMargin
      : exceedsDaily
        ? MOBILE_COPY.order.exceedsDaily
        : null

  const busy = submit.status === 'submitting'

  useEffect(() => {
    if (!intent) return
    const onBack = () => {
      if (!busy) close()
    }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [intent, busy, close])

  function changeLots(delta: number) {
    const current = Number(lotsText)
    const next = Math.min(MAX_LOTS, Math.max(MIN_LOTS, Math.round((current + delta) * 100) / 100))
    setLotsText(next.toFixed(2))
    hapticSelection()
  }

  if (!intent) return null

  const sideTone = intent.side === 'SELL' ? 'bg-[#f43f5e]' : 'bg-[#10b981]'
  const confirmDisabled =
    !preview?.validLots || marginExceeds || exceedsDaily || busy || submit.status === 'unknown'

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        // Swipe/backdrop/dismiss cannot close an in-flight order.
        if (!open && !busy) close()
      }}
    >
      <SheetOverlay className="bg-[#02040a]/60" />
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="h-[78dvh] rounded-t-[20px] border-t border-border bg-card p-0 text-foreground"
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-border" />

        <header className={`mt-3 px-4 py-3 ${sideTone} text-background`}>
          <p className="text-sm font-semibold">{MOBILE_COPY.order.title(intent.symbol, intent.side)}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums">
            {formatPrice(intent.symbol, preview?.entry)}
          </p>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <section>
            <p className="mb-2 text-[13px] text-muted-foreground">{MOBILE_COPY.order.size}</p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => changeLots(-0.01)} className="h-12 w-12 rounded-[10px] border border-border text-xl" aria-label="Decrease lots">−</button>
              <input
                aria-label={MOBILE_COPY.order.size}
                inputMode="decimal"
                className="h-12 min-w-0 flex-1 rounded-[10px] border border-border bg-background px-3 text-center font-mono tabular-nums outline-none focus:border-primary"
                value={lotsText}
                onChange={(event) => setLotsText(event.target.value.replace(/[^0-9.]/g, ''))}
              />
              <button type="button" onClick={() => changeLots(0.01)} className="h-12 w-12 rounded-[10px] border border-border text-xl" aria-label="Increase lots">+</button>
            </div>
            <div className="mt-2 flex gap-2">
              {LOT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setLotsText(preset.toFixed(2))
                    hapticSelection()
                  }}
                  className="h-10 flex-1 rounded-[10px] border border-border font-mono text-xs tabular-nums text-muted-foreground"
                >
                  {preset.toFixed(2)}
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-[13px] text-muted-foreground">
              {MOBILE_COPY.order.stopLoss}
              <input
                inputMode="decimal"
                className="mt-1 h-12 w-full rounded-[10px] border border-border bg-background px-3 font-mono tabular-nums text-foreground outline-none focus:border-primary"
                value={stopLoss}
                onChange={(event) => setStopLoss(event.target.value.replace(/[^0-9.]/g, ''))}
                placeholder={MOBILE_COPY.order.none}
              />
              {preview?.sl != null && preview.sl > 0 && (
                <span className="mt-1 block font-mono text-[11px] tabular-nums">
                  {formatPips(intent.symbol, Math.abs(preview.sl - preview.entry))} {MOBILE_COPY.quotes.pips} ·{' '}
                  {formatMoney(preview.riskUsd)}
                </span>
              )}
            </label>
            <label className="text-[13px] text-muted-foreground">
              {MOBILE_COPY.order.takeProfit}
              <input
                inputMode="decimal"
                className="mt-1 h-12 w-full rounded-[10px] border border-border bg-background px-3 font-mono tabular-nums text-foreground outline-none focus:border-primary"
                value={takeProfit}
                onChange={(event) => setTakeProfit(event.target.value.replace(/[^0-9.]/g, ''))}
                placeholder={MOBILE_COPY.order.none}
              />
            </label>
          </div>

          <section className="rounded-[14px] border border-border bg-background p-3">
            <p className="mb-2 text-[13px] font-medium">{MOBILE_COPY.more.riskRules}</p>
            <p className="font-mono text-xs tabular-nums">
              {MOBILE_COPY.order.dailyLossUsed} {(dailyRatio * 100).toFixed(0)}% →{' '}
              {(afterSlRatio * 100).toFixed(1)}% {MOBILE_COPY.order.afterSl}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums">
              {MOBILE_COPY.order.trailingFloor} {formatPrice(intent.symbol, metrics.trailingFloor)} (
              {formatPips(intent.symbol, Math.abs((preview?.entry ?? 0) - metrics.trailingFloor))} {MOBILE_COPY.quotes.pips} {MOBILE_COPY.order.away})
            </p>
          </section>

          <dl className="grid grid-cols-2 gap-y-2 font-mono text-xs tabular-nums">
            <dt className="text-muted-foreground">{MOBILE_COPY.order.marginRequired}</dt>
            <dd className="text-right">{formatMoney(preview?.margin ?? 0)}</dd>
            <dt className="text-muted-foreground">{MOBILE_COPY.order.freeMarginAfter}</dt>
            <dd className="text-right">{formatMoney(metrics.freeMargin - (preview?.margin ?? 0))}</dd>
            <dt className="text-muted-foreground">{MOBILE_COPY.order.pipValue}</dt>
            <dd className="text-right">{formatMoney(preview?.pipValue ?? 0)}</dd>
          </dl>

          {riskReason && <p role="alert" className="text-sm text-[#f43f5e]">{riskReason}</p>}
          {submit.error && <p role="alert" className="text-sm text-[#f43f5e]">{submit.error}</p>}
          {submit.status === 'unknown' && (
            <div role="alert" className="rounded-[10px] border border-border p-3 text-sm">
              <p>{MOBILE_COPY.order.unknown}</p>
              <button type="button" onClick={submit.refresh} className="mt-2 min-h-12 rounded-[10px] border border-border px-4 text-sm">
                {MOBILE_COPY.order.refresh}
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-border p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={confirmDisabled}
            onClick={() =>
              void submit.submit({
                lots: preview?.lots ?? 0,
                stopLoss: preview?.sl ?? null,
                takeProfit: preview?.tp ?? null,
              })
            }
            className={`flex h-14 w-full items-center justify-center gap-2 rounded-[10px] text-base font-semibold text-background ${sideTone} disabled:opacity-40`}
          >
            {busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
            {busy
              ? MOBILE_COPY.order.submitting
              : intent.side === 'SELL'
                ? MOBILE_COPY.order.confirmSell(formatLots(preview?.lots), intent.symbol)
                : MOBILE_COPY.order.confirmBuy(formatLots(preview?.lots), intent.symbol)}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
