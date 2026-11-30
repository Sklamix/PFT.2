'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Loader2, MoveVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  calculatePnlUsd,
  formatPrice,
  getSymbol,
  pipValueUsd,
  requiredMarginUsd,
} from '@/lib/constants/symbols'
import { orderSize } from '@/lib/trading/order-size'
import { formatUsd } from '@/lib/dashboard-data'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import { useNotifications } from '@/lib/stores/useNotifications'
import { useTradingStore } from '@/lib/stores/useTradingStore'
import { useOrderTicketStore, defaultPendingPrices, type PendingTicketType } from '@/lib/stores/useOrderTicketStore'
import { LEVEL_CLASS } from '@/lib/terminal/level-tone'
import type { OrderSide } from '@/lib/types/terminal'
import { cn } from '@/lib/utils'

const LOT_PRESETS = [0.01, 0.1, 1, 5] as const
const USD_PRESETS = [100, 500, 1000, 5000] as const
const MIN_ORDER_LOTS = 0.01
const MAX_ORDER_LOTS = 50

/** Digits before the decimal in the current market price: 1.2 → 1, 12.4 → 2, 4027 → 4. */
function priceIntegerDigits(price: number) {
  if (!Number.isFinite(price) || price <= 0) return 1
  return Math.max(1, Math.floor(Math.log10(price)) + 1)
}

/**
 * Inserts the decimal separator at the same place as the current quote while typing.
 * Deletions are left alone so the trader can erase the dot without it snapping back.
 */
function formatPriceEntry(raw: string, previous: string, integerDigits: number, decimals: number) {
  const normalized = raw.replace(/,/g, '.').replace(/[^\d.]/g, '')
  if (!normalized) return ''

  const dot = normalized.indexOf('.')
  const integer = (dot === -1 ? normalized : normalized.slice(0, dot)).slice(0, integerDigits)
  const fraction = dot === -1 ? '' : normalized.slice(dot + 1).replace(/\./g, '').slice(0, decimals)
  const deleting = raw.length < previous.length

  if (dot !== -1) return `${integer}.${fraction}`
  if (deleting || normalized.length < integerDigits) return integer
  return `${integer}.${normalized.slice(integerDigits).slice(0, decimals)}`
}

export function OrderPanel() {
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol)
  const bid = useTradingStore((state) => state.bid)
  const ask = useTradingStore((state) => state.ask)
  const connectionStatus = useTradingStore((state) => state.connectionStatus)
  const placeMarket = useTerminalBook((state) => state.placeMarket)
  const placePending = useTerminalBook((state) => state.placePending)
  const accountStatus = useTerminalBook((state) => state.account?.status)
  const freeMargin = useTerminalBook((state) => state.snapshot.freeMargin)
  const snapshot = useTerminalBook((state) => state.snapshot)
  const pushNotification = useNotifications((state) => state.push)
  const leverage = useTerminalBook((state) => state.account?.leverage ?? 100)

  const orderType = useOrderTicketStore((state) => state.orderType)
  const pendingType = useOrderTicketStore((state) => state.pendingType)
  const advancedOrderTypes = useOrderTicketStore((state) => state.advancedOrderTypes)
  const side = useOrderTicketStore((state) => state.side)
  const stopLoss = useOrderTicketStore((state) => state.stopLoss)
  const takeProfit = useOrderTicketStore((state) => state.takeProfit)
  const limitPrice = useOrderTicketStore((state) => state.limitPrice)
  const stopPrice = useOrderTicketStore((state) => state.stopPrice)
  const setOrderType = useOrderTicketStore((state) => state.setOrderType)
  const setSide = useOrderTicketStore((state) => state.setSide)
  const setField = useOrderTicketStore((state) => state.setField)
  const openPending = useOrderTicketStore((state) => state.openPending)
  const resetForSymbol = useOrderTicketStore((state) => state.resetForSymbol)
  const sizeSource = useOrderTicketStore((state) => state.sizeSource)
  const lotsText = useOrderTicketStore((state) => state.lotsText)
  const marginBudget = useOrderTicketStore((state) => state.marginBudget)
  const sizeLots = useOrderTicketStore((state) => state.sizeLots)
  const setSizeLots = useOrderTicketStore((state) => state.setSizeLots)
  const setLotsText = useOrderTicketStore((state) => state.setLotsText)
  const setMarginBudget = useOrderTicketStore((state) => state.setMarginBudget)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null)

  const meta = getSymbol(selectedSymbol)
  const sl = stopLoss === '' ? null : Number(stopLoss)
  const tp = takeProfit === '' ? null : Number(takeProfit)
  const limit = limitPrice === '' ? null : Number(limitPrice)
  const stop = stopPrice === '' ? null : Number(stopPrice)
  const pendingPrice = pendingType === 'STOP' ? stop : limit
  const validPending =
    pendingType === 'LIMIT'
      ? limit != null && limit > 0
      : pendingType === 'STOP'
        ? stop != null && stop > 0
        : limit != null && limit > 0 && stop != null && stop > 0
  const entry = side === 'BUY' ? ask : bid
  const referencePrice = Number.isFinite(entry) && entry > 0 ? entry : meta.mockBasePrice
  const priceDigits = priceIntegerDigits(referencePrice)
  const priceDecimals = meta.priceDecimals
  const parsedUsd = marginBudget === '' ? null : Number(marginBudget)
  const validLots = Number.isFinite(sizeLots) && sizeLots >= MIN_ORDER_LOTS
  const lotsTooLarge = validLots && sizeLots > MAX_ORDER_LOTS
  const pipValue = validLots ? pipValueUsd(selectedSymbol, sizeLots, entry) : 0
  const margin = validLots ? requiredMarginUsd(selectedSymbol, sizeLots, entry, leverage) : 0
  const lotsFieldValue =
    sizeSource === 'usd' ? (Number.isFinite(sizeLots) ? sizeLots.toFixed(2) : '') : lotsText
  const usdFieldValue = sizeSource === 'lots' ? (validLots ? margin.toFixed(2) : '') : marginBudget
  const minMargin = requiredMarginUsd(selectedSymbol, MIN_ORDER_LOTS, entry, leverage)
  const usdInvalid =
    sizeSource === 'usd' && parsedUsd != null && (!Number.isFinite(parsedUsd) || parsedUsd <= 0)
  const usdTooSmall =
    sizeSource === 'usd' &&
    parsedUsd != null &&
    Number.isFinite(parsedUsd) &&
    parsedUsd > 0 &&
    parsedUsd < minMargin
  const marginExceeds = validLots && margin > freeMargin + 0.005
  const tradable = (accountStatus === 'ACTIVE' || accountStatus === 'FUNDED') && getSymbol(selectedSymbol).available

  useEffect(() => {
    resetForSymbol(selectedSymbol)
  }, [resetForSymbol, selectedSymbol])

  // In USD mode the lot size follows the live quote: the store stays canonical
  // so the chart and the ticket can never price different volumes.
  useEffect(() => {
    if (sizeSource !== 'usd') return
    const next = orderSize({
      source: 'usd',
      lots: 0,
      marginUsd: Number(marginBudget),
      symbol: selectedSymbol,
      price: referencePrice,
      leverage,
    })
    if (Math.abs(next - useOrderTicketStore.getState().sizeLots) > 1e-9) {
      useOrderTicketStore.getState().setSizeLots(next, 'usd')
    }
  }, [sizeSource, marginBudget, selectedSymbol, referencePrice, leverage])

  // Turning advanced order types off collapses STOP / STOP-LIMIT back to a plain limit order.
  useEffect(() => {
    if (!advancedOrderTypes && useOrderTicketStore.getState().pendingType !== 'LIMIT') {
      useOrderTicketStore.getState().setPendingType('LIMIT')
    }
  }, [advancedOrderTypes])

  function chooseSide(next: OrderSide) {
    if (orderType === 'pending') {
      openPending(selectedSymbol, next, next === 'BUY' ? ask : bid, pendingType)
    } else {
      setSide(next)
    }
  }

  function choosePendingType(type: PendingTicketType) {
    openPending(selectedSymbol, side, entry, type)
  }

  /**
   * The `drag` control is a toggle: it plants a default level and draws the preview on
   * the chart, and a second press removes it again.
   */
  function toggleDragPreview(field: 'stopLoss' | 'takeProfit') {
    const current = field === 'stopLoss' ? stopLoss : takeProfit
    const label = field === 'stopLoss' ? 'Stop loss' : 'Take profit'
    if (current.trim() !== '') {
      setField(field, '')
      setNotice({ tone: 'info', text: `${label} preview removed.` })
      return
    }
    const defaults = defaultPendingPrices(selectedSymbol, side, entry, orderType === 'pending' ? pendingType : 'LIMIT')
    const value = field === 'stopLoss' ? defaults.stopLoss : defaults.takeProfit
    setField(field, value.toFixed(priceDecimals))
    setNotice({ tone: 'info', text: 'Drag the line on the chart to adjust' })
  }

  function chooseOrderTab(value: string) {
    if (value === 'limit') {
      openPending(selectedSymbol, side, entry, pendingType)
    } else {
      setOrderType('market')
    }
  }

  const projections = useMemo(() => {
    if (!validLots) return { sl: null as number | null, tp: null as number | null }
    return {
      sl: sl && sl > 0 ? calculatePnlUsd(selectedSymbol, side, sizeLots, entry, sl) : null,
      tp: tp && tp > 0 ? calculatePnlUsd(selectedSymbol, side, sizeLots, entry, tp) : null,
    }
  }, [entry, selectedSymbol, side, sizeLots, sl, tp, validLots])

  const equity = snapshot.equity
  const slTone = projections.sl != null ? (projections.sl >= 0 ? 'primary' : 'danger') : null
  const tpTone = projections.tp != null ? (projections.tp >= 0 ? 'primary' : 'danger') : null
  const rr =
    sl != null && tp != null && entry != null && Math.abs(entry - sl) > 0
      ? Math.abs(tp - entry) / Math.abs(entry - sl)
      : null
  const riskPct = equity > 0 && projections.sl != null ? (Math.abs(projections.sl) / equity) * 100 : null

  const canSubmit =
    tradable &&
    connectionStatus === 'CONNECTED' &&
    validLots &&
    !lotsTooLarge &&
    !usdInvalid &&
    !usdTooSmall &&
    !marginExceeds &&
    !busy &&
    (orderType === 'market' || validPending) &&
    (sl == null || Number.isFinite(sl)) &&
    (tp == null || Number.isFinite(tp))

  async function execute() {
    if (!advancedOrderTypes && pendingType !== 'LIMIT') return
    if (!canSubmit) return
    setBusy(true)
    setNotice(null)
    try {
      if (orderType === 'pending' && validPending && pendingPrice) {
        const result = await placePending({
          symbol: selectedSymbol,
          side,
          sizeLots,
          type: pendingType,
          limitPrice: pendingType === 'STOP' ? (stop as number) : (limit as number),
          stopPrice: pendingType === 'LIMIT' ? null : stop,
          stopLoss: sl,
          takeProfit: tp,
        })
        const label = pendingType === 'STOP' ? 'Stop' : pendingType === 'STOP_LIMIT' ? 'Stop-limit' : 'Limit'
        const detail =
          pendingType === 'STOP_LIMIT'
            ? `trigger ${formatPrice(selectedSymbol, stop as number)} / limit ${formatPrice(selectedSymbol, limit as number)}`
            : `at ${formatPrice(selectedSymbol, pendingPrice)}`
        setNotice(
          result.ok
            ? { tone: 'ok', text: `${label} ${side} ${sizeLots} ${meta.displayName} queued ${detail}` }
            : { tone: 'error', text: result.error },
        )
        pushNotification({
          id: `order-local:${pendingType}:${side}:${sizeLots.toFixed(2)}:${selectedSymbol}:${Date.now()}`,
          kind: 'order',
          tone: result.ok ? 'success' : 'danger',
          title: result.ok ? 'Order queued' : 'Order rejected',
          message: result.ok ? `${label} ${side} ${sizeLots} ${meta.displayName} queued ${detail}` : result.error,
        })
        if (result.ok) setOrderType('market')
      } else {
        const result = await placeMarket({
          symbol: selectedSymbol,
          side,
          sizeLots,
          stopLoss: sl,
          takeProfit: tp,
        })
        setNotice(
          result.ok
            ? { tone: 'ok', text: `Filled ${side} ${sizeLots} ${meta.displayName} @ ${formatPrice(selectedSymbol, result.position.entryPrice)}` }
            : { tone: 'error', text: result.error },
        )
        pushNotification({
          id: `order-local:${side}:${sizeLots.toFixed(2)}:${selectedSymbol}:${Date.now()}`,
          kind: 'order',
          tone: result.ok ? 'success' : 'danger',
          title: result.ok ? 'Order filled' : 'Order rejected',
          message: result.ok ? `Filled ${side} ${sizeLots} ${meta.displayName} @ ${formatPrice(selectedSymbol, result.position.entryPrice)}` : result.error,
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const accountDetail =
    !tradable && accountStatus
      ? accountStatus !== 'ACTIVE' && accountStatus !== 'FUNDED'
        ? `Account ${accountStatus.toLowerCase()} — orders disabled`
        : 'Symbol not tradable on this account'
      : ''
  const quoteWaitDetail = tradable && connectionStatus !== 'CONNECTED' ? 'Waiting for a fresh market quote — orders disabled' : ''
  const quoteDetail = [accountDetail, quoteWaitDetail].filter(Boolean).join(' · ') || 'Market quote connected'
  const quoteLabel = connectionStatus === 'CONNECTED' ? 'LIVE' : connectionStatus === 'CONNECTING' ? 'SYNCING' : 'NO QUOTE'
  const quoteTone = connectionStatus === 'CONNECTED' ? 'text-primary' : 'text-warning'

  return (
    <aside className="flex w-full shrink-0 flex-col rounded-xl border border-border bg-card lg:w-80 lg:min-w-80 lg:max-w-80 lg:self-start">
      <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Order ticket</p>
          <p className="mt-1 truncate text-sm font-medium text-foreground">{meta.name}</p>
        </div>
        <div
          role="status"
          aria-live="polite"
          aria-label={quoteDetail}
          title={quoteDetail}
          className={cn('flex shrink-0 items-center gap-1.5 font-mono text-[9px] uppercase tracking-wide', quoteTone)}
        >
          <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
          <span className="max-w-[7.5rem] truncate">{quoteLabel}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <Tabs value={orderType === 'pending' ? 'limit' : 'market'} onValueChange={chooseOrderTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="market">Market</TabsTrigger>
            <TabsTrigger value="limit">{advancedOrderTypes ? 'Pending' : 'Limit'}</TabsTrigger>
          </TabsList>
          <TabsContent value="market" className="mt-3 text-xs text-muted-foreground">
            Live reference price with an indicative spread; not an executable broker bid/ask.
          </TabsContent>
          <TabsContent value="limit" className="mt-3 space-y-3">
            {advancedOrderTypes ? (
              <div className="grid grid-cols-3 gap-1">
                {(['LIMIT', 'STOP', 'STOP_LIMIT'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => choosePendingType(type)}
                    className={cn(
                      'rounded-md border px-1.5 py-1.5 font-mono text-[10px] uppercase tracking-wide transition-colors',
                      pendingType === type
                        ? 'border-primary/50 bg-primary/15 text-primary'
                        : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {type === 'STOP_LIMIT' ? 'Stop-limit' : type === 'STOP' ? 'Stop' : 'Limit'}
                  </button>
                ))}
              </div>
            ) : null}
            {pendingType !== 'LIMIT' ? (
              <Field label="Stop price">
                <input
                  inputMode="decimal"
                  value={stopPrice}
                  onChange={(event) =>
                    setField('stopPrice', formatPriceEntry(event.target.value, stopPrice, priceDigits, priceDecimals))
                  }
                  placeholder={formatPrice(selectedSymbol, entry)}
                  className={inputClass}
                />
              </Field>
            ) : null}
            {pendingType !== 'STOP' ? (
              <Field label="Limit price">
                <input
                  inputMode="decimal"
                  value={limitPrice}
                  onChange={(event) =>
                    setField('limitPrice', formatPriceEntry(event.target.value, limitPrice, priceDigits, priceDecimals))
                  }
                  placeholder={formatPrice(selectedSymbol, entry)}
                  className={inputClass}
                />
              </Field>
            ) : null}
            <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
              {pendingType === 'LIMIT'
                ? 'Fills when the market reaches your limit price.'
                : pendingType === 'STOP'
                  ? 'Triggers a market order when the stop price is reached.'
                  : 'Triggers at the stop price, then waits for the limit price.'}
            </p>
          </TabsContent>
        </Tabs>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => chooseSide('BUY')}
            aria-pressed={side === 'BUY'}
            className={cn(
              'rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
              side === 'BUY'
                ? 'border-primary/60 bg-primary/15 text-primary shadow-[0_0_14px_-6px_rgba(67,136,255,0.8)]'
                : 'border-border bg-secondary/40 text-muted-foreground hover:border-primary/30 hover:text-foreground',
            )}
          >
            <span className="block font-mono text-[10px] uppercase tracking-widest">Buy / Ask</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-primary">{formatPrice(selectedSymbol, ask)}</span>
          </button>
          <button
            type="button"
            onClick={() => chooseSide('SELL')}
            aria-pressed={side === 'SELL'}
            className={cn(
              'rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
              side === 'SELL'
                ? 'border-danger/60 bg-danger/15 text-danger shadow-[0_0_14px_-6px_rgba(244,63,94,0.8)]'
                : 'border-border bg-secondary/40 text-muted-foreground hover:border-danger/30 hover:text-foreground',
            )}
          >
            <span className="block font-mono text-[10px] uppercase tracking-widest">Sell / Bid</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-danger">{formatPrice(selectedSymbol, bid)}</span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Order size</span>
            <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground/70">linked ↔</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Lot size">
              <input
                inputMode="decimal"
                value={lotsFieldValue}
                onChange={(event) => setLotsText(event.target.value)}
                placeholder="0.10"
                className={inputClass}
              />
            </Field>
            <Field label="Margin (USD)">
              <input
                inputMode="decimal"
                value={usdFieldValue}
                onChange={(event) => {
                  const text = event.target.value
                  setMarginBudget(text)
                  setSizeLots(
                    orderSize({
                      source: 'usd',
                      lots: 0,
                      marginUsd: Number(text),
                      symbol: selectedSymbol,
                      price: referencePrice,
                      leverage,
                    }),
                    'usd',
                  )
                }}
                placeholder="500"
                className={inputClass}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-8 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">Lots</span>
            {LOT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSizeLots(preset, 'lots')}
                className={cn(
                  'rounded-full border px-2 py-0.5 font-mono text-[10px]',
                  Math.abs(sizeLots - preset) < 1e-9
                    ? 'border-primary/40 bg-primary/15 text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                {preset.toFixed(2)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-8 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">USD</span>
            {USD_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setMarginBudget(String(preset))
                  setSizeLots(
                    orderSize({
                      source: 'usd',
                      lots: 0,
                      marginUsd: preset,
                      symbol: selectedSymbol,
                      price: referencePrice,
                      leverage,
                    }),
                    'usd',
                  )
                }}
                className={cn(
                  'rounded-full border px-2 py-0.5 font-mono text-[10px]',
                  sizeSource === 'usd' && Number(marginBudget) === preset
                    ? 'border-primary/40 bg-primary/15 text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                ${preset >= 1000 ? `${preset / 1000}k` : preset}
              </button>
            ))}
          </div>

          <p className="font-mono text-[11px] text-muted-foreground">
            ~{formatUsd(pipValue)} / pip · margin {formatUsd(margin)}
            {sizeSource === 'usd' && parsedUsd != null ? ` · budget ${formatUsd(parsedUsd)}` : ''}
          </p>
          <p className="font-mono text-[10px] text-muted-foreground">
            Type in either field — lots and margin update together. Free margin {formatUsd(freeMargin)}.
          </p>
          {usdTooSmall ? (
            <p role="alert" className="font-mono text-[11px] text-danger">
              Недостатньо коштів навіть для мінімального ордера (0.01 лота)
            </p>
          ) : null}
          {usdInvalid ? (
            <p role="alert" className="font-mono text-[11px] text-danger">
              Enter a positive USD amount.
            </p>
          ) : null}
          {lotsTooLarge ? (
            <p role="alert" className="font-mono text-[11px] text-danger">
              Maximum order size is {MAX_ORDER_LOTS.toFixed(2)} lots.
            </p>
          ) : null}
          {marginExceeds ? (
            <p role="alert" className="font-mono text-[11px] text-danger">
              Insufficient free margin: requires {formatUsd(margin)}, available {formatUsd(freeMargin)}.
            </p>
          ) : null}
        </div>

        <ProtectionBlock
          valueSl={stopLoss}
          valueTp={takeProfit}
          onChangeSl={(event) =>
            setField('stopLoss', formatPriceEntry(event.target.value, stopLoss, priceDigits, priceDecimals))
          }
          onChangeTp={(event) =>
            setField('takeProfit', formatPriceEntry(event.target.value, takeProfit, priceDigits, priceDecimals))
          }
          resultSl={
            projections.sl != null ? `Risk ${formatUsd(projections.sl, { signed: true })}` : null
          }
          resultTp={
            projections.tp != null ? `Reward ${formatUsd(projections.tp, { signed: true })}` : null
          }
          toneSl={slTone}
          toneTp={tpTone}
          onTogglePreview={toggleDragPreview}
        />
        <ProtectionSummary rr={rr} riskPct={riskPct} />

        <Button
          className="mt-auto h-10 w-full shadow-[0_0_20px_-8px_rgba(67,136,255,0.9)] transition-shadow hover:shadow-[0_0_26px_-8px_rgba(67,136,255,1)] focus-visible:ring-2 focus-visible:ring-ring/60"
          disabled={!canSubmit}
          onClick={() => void execute()}
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {busy
            ? 'Working…'
            : orderType === 'pending'
              ? `Place ${pendingType === 'STOP_LIMIT' ? 'stop-limit' : pendingType.toLowerCase()} order`
              : 'Execute trade'}
        </Button>
        {notice ? (
          <p role={notice.tone === 'error' ? 'alert' : 'status'} className={cn('font-mono text-[11px]', notice.tone === 'error' ? 'text-danger' : 'text-highlight')}>
            {notice.text}
          </p>
        ) : null}
      </div>
    </aside>
  )
}

const inputClass =
  'h-8 w-full rounded-md border border-input bg-background/70 px-2 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

/** Stop loss / take profit pair with coloured level accents, P&L result and R:R summary. */
function ProtectionBlock({
  valueSl,
  valueTp,
  onChangeSl,
  onChangeTp,
  resultSl,
  resultTp,
  toneSl,
  toneTp,
  onTogglePreview,
}: {
  valueSl: string
  valueTp: string
  onChangeSl: (event: React.ChangeEvent<HTMLInputElement>) => void
  onChangeTp: (event: React.ChangeEvent<HTMLInputElement>) => void
  resultSl: string | null
  resultTp: string | null
  toneSl: 'primary' | 'danger' | null
  toneTp: 'primary' | 'danger' | null
  onTogglePreview: (field: 'stopLoss' | 'takeProfit') => void
}) {
  return (
    <div className="grid grid-cols-2 items-stretch gap-2">
      <ProtectionCard
        label="STOP LOSS"
        palette="sl"
        value={valueSl}
        onChange={onChangeSl}
        result={resultSl}
        resultTone={toneSl}
        previewActive={valueSl.trim() !== ''}
        onToggle={() => onTogglePreview('stopLoss')}
        actionLabel="Toggle stop loss preview on the chart"
      />
      <ProtectionCard
        label="TAKE PROFIT"
        palette="tp"
        value={valueTp}
        onChange={onChangeTp}
        result={resultTp}
        resultTone={toneTp}
        previewActive={valueTp.trim() !== ''}
        onToggle={() => onTogglePreview('takeProfit')}
        actionLabel="Toggle take profit preview on the chart"
      />
    </div>
  )
}

/**
 * One protection input. Header height is fixed so the SL and TP boxes always align,
 * even when a label would wrap on a narrow ticket.
 */
function ProtectionCard({
  label,
  palette,
  value,
  onChange,
  result,
  resultTone,
  previewActive,
  onToggle,
  actionLabel,
}: {
  label: string
  palette: 'sl' | 'tp'
  value: string
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void
  result: string | null
  resultTone: 'primary' | 'danger' | null
  previewActive: boolean
  onToggle: () => void
  actionLabel: string
}) {
  const tone = palette === 'sl' ? LEVEL_CLASS.sl : LEVEL_CLASS.tp
  return (
    <div className={cn('flex flex-col gap-1.5 rounded-lg border border-l-2 px-2.5 py-2', tone.border)}>
      <div className="flex h-5 items-center justify-between gap-1">
        <p className={cn('truncate font-mono text-[9px] uppercase tracking-widest', tone.text)}>{label}</p>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={previewActive}
          aria-label={actionLabel}
          title={previewActive ? 'Hide preview on the chart' : 'Show preview on the chart'}
          className={cn(
            'inline-flex shrink-0 items-center gap-0.5 rounded px-0.5 font-mono text-[9px] uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
            previewActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <MoveVertical className="size-2.5" aria-hidden="true" />
          drag
        </button>
      </div>
      <input
        inputMode="decimal"
        value={value}
        onChange={onChange}
        placeholder="Optional"
        className={inputClass}
      />
      <p
        className={cn(
          'mt-auto min-h-4 font-mono text-[12px] font-semibold',
          result == null ? 'text-transparent' : resultTone === 'danger' ? 'text-danger' : 'text-primary',
        )}
      >
        {result ?? '—'}
      </p>
    </div>
  )
}

/** Risk/reward summary under the SL/TP pair. */
function ProtectionSummary({ rr, riskPct }: { rr: number | null; riskPct: number | null }) {
  if (rr == null) {
    return <p className="mt-2 font-mono text-[10px] text-muted-foreground/70">Add SL/TP to see risk and reward.</p>
  }
  return (
    <p className="mt-2 font-mono text-[10px] text-muted-foreground">
      R:R 1 : {rr.toFixed(2)} &nbsp;·&nbsp; risk {riskPct?.toFixed(2) ?? 0}% of equity
    </p>
  )
}
