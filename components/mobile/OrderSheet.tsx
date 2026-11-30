'use client'

import { useEffect, useMemo, useState } from 'react'
import { Loader2, ShieldAlert } from 'lucide-react'

import { Sheet, SheetContent, SheetOverlay } from '@/components/ui/sheet'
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

  const sell = intent.side === 'SELL'
  const sideColor = sell ? '#fb7185' : '#4ae3b4'
  const confirmDisabled =
    !preview?.validLots || marginExceeds || exceedsDaily || busy || submit.status === 'unknown'
  const afterPct = Math.min(100, Math.max(0, afterSlRatio * 100))

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        // Swipe/backdrop/dismiss cannot close an in-flight order.
        if (!open && !busy) close()
      }}
    >
      <SheetOverlay className="bg-[#02040a]/75 backdrop-blur-sm" />
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="flex h-[82dvh] flex-col rounded-t-[22px] border-t border-[#223052] bg-[#0b1122] p-0 text-foreground"
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#223052]" />

        <header
          className="m-order-head"
          style={{
            ['--side-glow' as string]: sell ? 'rgba(225,29,72,0.20)' : 'rgba(16,185,129,0.18)',
            ['--side-line' as string]: sell ? 'rgba(251,113,133,0.32)' : 'rgba(74,227,180,0.32)',
          }}
        >
          <div className="relative z-[1] flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="m-num text-[13px] font-semibold tracking-wide text-[#e7edff]">{intent.symbol}</span>
                <span
                  className="m-num rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wider"
                  style={{ color: sideColor, background: sell ? 'rgba(251,113,133,0.12)' : 'rgba(74,227,180,0.12)' }}
                >
                  {intent.side}
                </span>
              </div>
              <p className="m-num mt-2 text-[32px] font-semibold leading-none tracking-tight text-[#f4f7ff]">
                {formatPrice(intent.symbol, preview?.entry)}
              </p>
            </div>
            <span className="m-badge">Market</span>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5">
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="m-eyebrow">{MOBILE_COPY.order.size}</p>
              <p className="m-num text-[10px] text-[#8fa3c4]">
                {MOBILE_COPY.order.pipValue} {formatMoney(preview?.pipValue ?? 0)}
              </p>
            </div>
            <div className="m-stepper">
              <button type="button" onClick={() => changeLots(-0.01)} aria-label="Decrease lots">−</button>
              <input
                aria-label={MOBILE_COPY.order.size}
                inputMode="decimal"
                value={lotsText}
                onChange={(event) => setLotsText(event.target.value.replace(/[^0-9.]/g, ''))}
              />
              <button type="button" onClick={() => changeLots(0.01)} aria-label="Increase lots">+</button>
            </div>
            <div className="m-segment mt-2 flex w-full" role="group" aria-label="Lot presets">
              {LOT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={Number(lotsText) === preset}
                  onClick={() => {
                    setLotsText(preset.toFixed(2))
                    hapticSelection()
                  }}
                  className="flex-1"
                >
                  {preset.toFixed(2)}
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="m-eyebrow">{MOBILE_COPY.order.stopLoss}</span>
              <input
                inputMode="decimal"
                className="mt-1.5 h-12 w-full rounded-[11px] border border-[#223052] bg-[#02040a]/55 px-3 font-mono text-sm tabular-nums text-[#f4f7ff] outline-none focus:border-[#4388ff]"
                value={stopLoss}
                onChange={(event) => setStopLoss(event.target.value.replace(/[^0-9.]/g, ''))}
                placeholder="—"
              />
              {preview?.sl != null && preview.sl > 0 && (
                <span className="m-num mt-1.5 block text-[10px] text-[#8fa3c4]">
                  {formatPips(intent.symbol, Math.abs(preview.sl - preview.entry))} {MOBILE_COPY.quotes.pips} ·{' '}
                  <span className="text-[#fb7185]">{formatMoney(preview.riskUsd)}</span>
                </span>
              )}
            </label>
            <label className="block">
              <span className="m-eyebrow">{MOBILE_COPY.order.takeProfit}</span>
              <input
                inputMode="decimal"
                className="mt-1.5 h-12 w-full rounded-[11px] border border-[#223052] bg-[#02040a]/55 px-3 font-mono text-sm tabular-nums text-[#f4f7ff] outline-none focus:border-[#4388ff]"
                value={takeProfit}
                onChange={(event) => setTakeProfit(event.target.value.replace(/[^0-9.]/g, ''))}
                placeholder="—"
              />
              {preview?.tp != null && preview.tp > 0 && (
                <span className="m-num mt-1.5 block text-[10px] text-[#8fa3c4]">
                  {formatPips(intent.symbol, Math.abs(preview.tp - preview.entry))} {MOBILE_COPY.quotes.pips}
                </span>
              )}
            </label>
          </div>

          <section className="m-panel p-3.5">
            <div className="flex items-center gap-2">
              <ShieldAlert aria-hidden className="h-4 w-4 text-[#55d6e8]" />
              <p className="m-eyebrow">{MOBILE_COPY.more.riskRules}</p>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="m-num text-[11px] text-[#8fa3c4]">{MOBILE_COPY.order.dailyLossUsed}</span>
              <span className="m-num text-[12px] font-semibold text-[#e7edff]">
                {(dailyRatio * 100).toFixed(0)}% → {(afterSlRatio * 100).toFixed(1)}%
              </span>
            </div>
            <div className="m-meter-track mt-2" role="meter" aria-label="Daily loss after stop loss" aria-valuenow={Math.round(afterPct)} aria-valuemin={0} aria-valuemax={100}>
              <div className={`m-meter-fill ${afterPct >= 70 ? 'is-hot' : ''}`} style={{ width: `${afterPct}%` }} />
            </div>
            <p className="m-num mt-3 text-[10px] text-[#8fa3c4]">
              {MOBILE_COPY.order.trailingFloor} {formatPrice(intent.symbol, metrics.trailingFloor)}
            </p>
          </section>

          <dl className="m-num grid grid-cols-2 gap-y-2.5 text-[11px]">
            <dt className="text-[#8fa3c4]">{MOBILE_COPY.order.marginRequired}</dt>
            <dd className="text-right text-[#e7edff]">{formatMoney(preview?.margin ?? 0)}</dd>
            <dt className="text-[#8fa3c4]">{MOBILE_COPY.order.freeMarginAfter}</dt>
            <dd className="text-right text-[#e7edff]">{formatMoney(metrics.freeMargin - (preview?.margin ?? 0))}</dd>
            <dt className="text-[#8fa3c4]">{MOBILE_COPY.order.pipValue}</dt>
            <dd className="text-right text-[#e7edff]">{formatMoney(preview?.pipValue ?? 0)}</dd>
          </dl>

          {riskReason && <p role="alert" className="text-sm text-[#fb7185]">{riskReason}</p>}
          {submit.error && <p role="alert" className="text-sm text-[#fb7185]">{submit.error}</p>}
          {submit.status === 'unknown' && (
            <div role="alert" className="m-panel p-3 text-sm">
              <p>{MOBILE_COPY.order.unknown}</p>
              <button type="button" onClick={submit.refresh} className="mt-2 min-h-12 rounded-[10px] border border-border px-4 text-sm">
                {MOBILE_COPY.order.refresh}
              </button>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-[#223052] bg-[#070b16] px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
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
            className={`m-confirm ${sell ? 'sell' : 'buy'}`}
          >
            {busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
            {busy
              ? MOBILE_COPY.order.submitting
              : sell
                ? MOBILE_COPY.order.confirmSell(formatLots(preview?.lots), intent.symbol)
                : MOBILE_COPY.order.confirmBuy(formatLots(preview?.lots), intent.symbol)}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
