'use client'

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { calculatePnlUsd, formatPrice, getSymbol, isTerminalSymbol } from '@/lib/constants/symbols'
import { formatUsd } from '@/lib/dashboard-data'
import { LEVEL_HEX } from '@/lib/terminal/level-tone'
import { applyTick, parseTimeframe, TIMEFRAMES, type Candle } from '@/lib/terminal/candles'
import { useTradingStore } from '@/lib/stores/useTradingStore'
import { hapticImpact } from '@/lib/terminal/haptics'
import { resolveLimitOrder } from '@/lib/terminal/order-side'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import { useTimezoneStore } from '@/lib/stores/useTimezoneStore'
import { loadStoredTimeframes, useTimeframeStore } from '@/lib/stores/useTimeframeStore'
import { TimeframePicker } from '@/components/terminal/TimeframePicker'
import { ChartDrawingToolbar } from '@/components/terminal/ChartDrawingToolbar'
import {
  DRAWING_COLORS,
  loadStoredChartLayout,
  useChartLayoutStore,
  type ChartDrawing,
  type ChartPoint,
  type DrawingTool,
} from '@/lib/stores/useChartLayoutStore'
import { useOrderTicketStore, type TicketPriceField } from '@/lib/stores/useOrderTicketStore'
import type { OrderSide, PendingTradeOrder, Position } from '@/lib/types/terminal'
import { cn } from '@/lib/utils'
import { SymbolPickerCompact } from './SymbolPicker'
import { ChartContextMenu } from './ChartContextMenu'
import { ChartSettingsSurface } from './ChartSettingsSurface'
import { PriceAlertDialog } from './PriceAlertDialog'

const CHART_BG = '#0b1122'
const GRID = 'rgba(94, 130, 205, 0.14)'
const TEXT = '#8a97ad'
const UP = '#10b981'
const DOWN = '#f43f5e'
const CROSS = 'rgba(226, 232, 240, 0.35)'
const CANDLES_TIMEOUT_MS = 8000
const DAY_SECONDS = 86_400
const VISIBLE_BARS = 140
/** Minimum vertical distance between two level badges so their text never collides. */
const BADGE_GAP = 20
const PENDING_STOP_COLOR = LEVEL_HEX.stop
/** DESIGN.md moon-mist at 55%: inactive position levels. Alpha lives in the colour —
 *  lightweight-charts price lines have no opacity option, so an rgba value is the only way. */
const MUTED_LEVEL = 'rgba(143, 163, 196, 0.55)'
const EMPTY_CHART_DRAWINGS: ChartDrawing[] = []

type CandlesResponse = { candles?: Candle[]; lastPrice?: number; collecting?: boolean }

type MarketData = { candles: Candle[]; lastPrice: number; collecting: boolean }

type ChartLevelKind = 'entry' | 'limit' | 'stop' | 'sl' | 'tp'

type ChartLevel = {
  key: string
  kind: ChartLevelKind
  price: number
  color: string
  dashed: boolean
  label: string
  symbol?: string
  order?: PendingTradeOrder
  position?: Position
  draftField?: TicketPriceField
  draftSide?: OrderSide
  draftEntry?: number
  /** Order size of the draft, so the preview badge can show money instead of only points. */
  draftLots?: number
  /** Inactive position levels: visible but not draggable. */
  muted?: boolean
  /** False for position levels until the trader selects that position. */
  interactive?: boolean
}

type PriceLineApi = {
  applyOptions: (options: Record<string, unknown>) => void
}

type CandleSeriesApi = {
  setData: (data: unknown[]) => void
  update: (data: unknown) => void
  createPriceLine: (options: Record<string, unknown>) => PriceLineApi
  removePriceLine: (line: PriceLineApi) => void
  priceToCoordinate: (price: number) => number | null
  coordinateToPrice: (coordinate: number) => number | null
}

type ChartTimeScaleApi = {
  timeToCoordinate: (time: number) => number | null
  coordinateToTime: (coordinate: number) => number | null
  fitContent: () => void
}

type ChartApi = {
  timeScale: () => ChartTimeScaleApi & {
    subscribeVisibleLogicalRangeChange: (handler: () => void) => void
    unsubscribeVisibleLogicalRangeChange: (handler: () => void) => void
  }
}

type DragState = {
  level: ChartLevel
  pointerId: number
  startY: number
  moved: boolean
}

function activePositionFor(positions: Position[], symbol: string, selectedPositionId: string | null) {
  let selected: Position | null = null
  for (const position of positions) {
    if (position.symbol !== symbol || position.status !== 'OPEN') continue
    if (position.id === selectedPositionId) selected = position
  }
  return selected
}

function buildChartLevels(
  symbol: string,
  pending: PendingTradeOrder[],
  positions: Position[],
  selectedPositionId: string | null,
  protectionDraft: { positionId: string; stopLoss: string; takeProfit: string } | null,
  selectedOrderId: string | null = null,
) {
  const levels: ChartLevel[] = []

  for (const order of pending) {
    if (order.symbol !== symbol) continue
    const side = order.side
    const base = `pending:${order.id}`
    const orderMuted = selectedOrderId !== order.id
    const limitLabel = `${side} ${order.type === 'LIMIT' ? 'LIMIT' : 'STOP-LIMIT'}`
    if (order.type === 'LIMIT') {
      levels.push({
        key: `${base}:limit`,
        kind: 'limit',
        price: order.limitPrice,
        color: orderMuted ? MUTED_LEVEL : (side === 'SELL' ? LEVEL_HEX.limitSell : LEVEL_HEX.limitBuy),
        dashed: orderMuted,
        label: limitLabel,
        order,
        muted: orderMuted,
        interactive: !orderMuted,
      })
      continue
    }

    if (order.type === 'STOP') {
      levels.push({
        key: `${base}:stop`,
        kind: 'stop',
        price: order.stopPrice ?? order.limitPrice,
        color: orderMuted ? MUTED_LEVEL : PENDING_STOP_COLOR,
        dashed: orderMuted,
        label: `${side} STOP`,
        order,
        muted: orderMuted,
        interactive: !orderMuted,
      })
      continue
    }

    if (!order.triggeredAt) {
      levels.push({
        key: `${base}:stop`,
        kind: 'stop',
        price: order.stopPrice ?? order.limitPrice,
        color: orderMuted ? MUTED_LEVEL : PENDING_STOP_COLOR,
        dashed: orderMuted,
        label: `${side} STOP-LIMIT · trigger`,
        order,
        muted: orderMuted,
        interactive: !orderMuted,
      })
    }
    levels.push({
      key: `${base}:limit`,
      kind: 'limit',
      price: order.limitPrice,
      color: orderMuted ? MUTED_LEVEL : (side === 'SELL' ? LEVEL_HEX.limitSell : LEVEL_HEX.limitBuy),
      dashed: orderMuted,
      label: `${side} ${order.triggeredAt ? 'LIMIT' : 'STOP-LIMIT'} · limit`,
      order,
      muted: orderMuted,
      interactive: !orderMuted,
    })
  }

  const selected = activePositionFor(positions, symbol, selectedPositionId)
  for (const position of positions) {
    if (position.symbol !== symbol || position.status !== 'OPEN') continue
    const isSelected = position.id === selectedPositionId
    const muted = !isSelected
    // While the trader edits SL/TP in the table, the chart previews the typed values
    // instead of the saved ones, so the edit is visible before it is applied.
    const draft = selected?.id === position.id && protectionDraft?.positionId === position.id ? protectionDraft : null
    const parseLevel = (raw: string) => {
      const value = Number(raw)
      return raw.trim() !== '' && Number.isFinite(value) && value > 0 ? value : null
    }
    const stopLoss = draft ? parseLevel(draft.stopLoss) : position.stopLoss
    const takeProfit = draft ? parseLevel(draft.takeProfit) : position.takeProfit

    levels.push({
      key: `position:${position.id}:entry`,
      kind: 'entry',
      price: position.entryPrice,
      color: muted ? MUTED_LEVEL : position.side === 'BUY' ? LEVEL_HEX.limitBuy : LEVEL_HEX.limitSell,
      dashed: muted,
      label: position.side,
      position,
      muted,
      interactive: false,
    })
    if (stopLoss != null) {
      levels.push({
        key: `position:${position.id}:sl`,
        kind: 'sl',
        price: stopLoss,
        color: muted ? MUTED_LEVEL : LEVEL_HEX.sl,
        dashed: muted || draft != null,
        label: draft ? 'SL · editing' : 'SL',
        position,
        muted,
        interactive: !muted,
      })
    }
    if (takeProfit != null) {
      levels.push({
        key: `position:${position.id}:tp`,
        kind: 'tp',
        price: takeProfit,
        color: muted ? MUTED_LEVEL : LEVEL_HEX.tp,
        dashed: muted || draft != null,
        label: draft ? 'TP · editing' : 'TP',
        position,
        muted,
        interactive: !muted,
      })
    }
  }

  // Package 5: only the selected entity is shown; draft handled separately.
  if (selectedPositionId != null || selectedOrderId != null) {
    const selPos = `position:${selectedPositionId}`
    const selOrd = `pending:${selectedOrderId}`
    return levels.filter((l) => l.key.startsWith(selPos + `:`) || l.key.startsWith(selOrd + `:`))
  }

  return levels
}

function buildDraftLevels({
  symbol,
  draftSymbol,
  orderType,
  side,
  pendingType,
  limitPrice,
  stopPrice,
  stopLoss,
  takeProfit,
  entry,
  lots,
}: {
  symbol: string
  draftSymbol: string
  orderType: string
  side: OrderSide
  pendingType: 'LIMIT' | 'STOP' | 'STOP_LIMIT'
  limitPrice: string
  stopPrice: string
  stopLoss: string
  takeProfit: string
  /** Live market price for market orders; pending execution price otherwise. */
  entry: number
  /** Ticket lot size; drives the money figure on the SL/TP preview badges. */
  lots: number
}) {
  if (draftSymbol !== symbol) return []
  const limit = Number(limitPrice)
  const stop = Number(stopPrice)
  const sl = Number(stopLoss)
  const tp = Number(takeProfit)
  const pending = orderType === 'pending'
  const executionPrice = pending ? (pendingType === 'STOP' ? stop : limit) : entry

  const levels: ChartLevel[] = []
  if (pending && (pendingType === 'LIMIT' || pendingType === 'STOP_LIMIT') && Number.isFinite(limit) && limit > 0) {
    levels.push({
      key: 'draft:limit',
      kind: 'limit',
      price: limit,
      color: side === 'SELL' ? LEVEL_HEX.limitSell : LEVEL_HEX.limitBuy,
      dashed: true,
      label: `${side} LIMIT · preview`,
      symbol,
      draftField: 'limitPrice',
      draftSide: side,
      draftEntry: limit,
    })
  }
  if (pending && (pendingType === 'STOP' || pendingType === 'STOP_LIMIT') && Number.isFinite(stop) && stop > 0) {
    levels.push({
      key: 'draft:stop',
      kind: 'stop',
      price: stop,
      color: PENDING_STOP_COLOR,
      dashed: true,
      label: `${side} STOP · preview`,
      symbol,
      draftField: 'stopPrice',
      draftSide: side,
      draftEntry: entry,
    })
  }
  if (Number.isFinite(sl) && sl > 0) {
    levels.push({
      key: 'draft:sl',
      kind: 'sl',
      price: sl,
      color: LEVEL_HEX.sl,
      dashed: true,
      label: 'SL',
      symbol,
      draftField: 'stopLoss',
      draftSide: side,
      draftEntry: executionPrice,
      draftLots: lots,
    })
  }
  if (Number.isFinite(tp) && tp > 0) {
    levels.push({
      key: 'draft:tp',
      kind: 'tp',
      price: tp,
      color: LEVEL_HEX.tp,
      dashed: true,
      label: 'TP',
      symbol,
      draftField: 'takeProfit',
      draftSide: side,
      draftEntry: executionPrice,
      draftLots: lots,
    })
  }
  return levels
}

function roundToTick(price: number, decimals: number) {
  const step = 10 ** -decimals
  return Number((Math.round(price / step) * step).toFixed(decimals))
}

function pointSizeFor(symbol: string) {
  const meta = getSymbol(symbol)
  // FX shows MT5-style fractional points; indices and metals use their trading point.
  return meta.category === 'index' ? meta.pipSize : 10 ** -meta.priceDecimals
}

function signedPoints(points: number) {
  const rounded = Math.round(points)
  return `${rounded > 0 ? '+' : ''}${rounded}`
}

type DrawingShapeProps = {
  symbol: string
  drawing: ChartDrawing
  timeScale: ChartTimeScaleApi
  series: CandleSeriesApi
  width: number
  height: number
  draft?: boolean
}

function DrawingShape({ symbol, drawing, timeScale, series, width, height, draft = false }: DrawingShapeProps) {
  const first = drawing.points[0]
  if (!first) return null
  const y1 = series.priceToCoordinate(first.price)
  const x1 = timeScale.timeToCoordinate(first.time)
  if (y1 == null) return null

  if (drawing.type === 'horizontal') {
    if (y1 < -1 || y1 > height + 1) return null
    return (
      <g opacity={draft ? 0.7 : 1}>
        <line x1={0} x2={width} y1={y1} y2={y1} stroke={drawing.color} strokeWidth={1.2} strokeDasharray={draft ? '4 4' : undefined} />
        <text x={width - 8} y={y1 - 4} textAnchor="end" fill={drawing.color} fontSize={9} fontFamily="ui-monospace, monospace">
          {formatPrice(symbol, first.price)}
        </text>
      </g>
    )
  }

  const second = drawing.points[1]
  if (!second || x1 == null) return null
  const y2 = series.priceToCoordinate(second.price)
  const x2 = timeScale.timeToCoordinate(second.time)
  if (y2 == null || x2 == null) return null

  if (drawing.type === 'trend') {
    return (
      <g opacity={draft ? 0.7 : 1}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={drawing.color} strokeWidth={1.5} strokeDasharray={draft ? '5 4' : undefined} />
        <circle cx={x1} cy={y1} r={2.5} fill={drawing.color} />
        <circle cx={x2} cy={y2} r={2.5} fill={drawing.color} />
      </g>
    )
  }

  if (drawing.type === 'rectangle') {
    return (
      <g opacity={draft ? 0.75 : 1}>
        <rect
          x={Math.min(x1, x2)}
          y={Math.min(y1, y2)}
          width={Math.abs(x2 - x1)}
          height={Math.abs(y2 - y1)}
          fill={drawing.color}
          fillOpacity={0.1}
          stroke={drawing.color}
          strokeWidth={1.2}
          strokeDasharray={draft ? '5 4' : undefined}
        />
      </g>
    )
  }

  const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
  const left = Math.min(x1, x2)
  return (
    <g opacity={draft ? 0.75 : 1}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={drawing.color} strokeWidth={1} strokeDasharray="4 4" opacity={0.8} />
      {levels.map((ratio) => {
        const y = y1 + (y2 - y1) * ratio
        const price = first.price + (second.price - first.price) * ratio
        return (
          <g key={ratio}>
            <line
              x1={left}
              x2={width}
              y1={y}
              y2={y}
              stroke={drawing.color}
              strokeWidth={ratio === 0 || ratio === 0.5 || ratio === 1 ? 1.3 : 0.8}
              strokeDasharray={ratio === 0.5 ? undefined : '5 4'}
              opacity={ratio === 0.5 ? 1 : 0.75}
            />
            <text x={Math.max(left, 4) + 4} y={y - 3} fill={drawing.color} fontSize={8.5} fontFamily="ui-monospace, monospace">
              {ratio.toFixed(3)} · {formatPrice(symbol, price)}
            </text>
          </g>
        )
      })}
    </g>
  )
}


type ChartBadge = { title: string; price: string; detail: string }

type ChartLevelRowProps = {
  level: ChartLevel
  y: number
  labelY: number
  badge: ChartBadge
  dragging: boolean
  compact: boolean
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>, level: ChartLevel, interactive: boolean) => void
  onPointerMove?: (event: React.PointerEvent<HTMLDivElement>) => void
  onPointerUp?: (event: React.PointerEvent<HTMLDivElement>) => void
  onPointerCancel?: (event: React.PointerEvent<HTMLDivElement>) => void
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>, level: ChartLevel, interactive: boolean) => void
  ariaValueNow?: number
}

/** Package 1: memoized row; only the dragged row re-renders during a gesture. */
const ChartLevelRow = memo(function ChartLevelRow({
  level, y, labelY, badge, dragging, compact, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown, ariaValueNow,
}: ChartLevelRowProps) {
  const interactive = level.interactive !== false
  const muted = level.muted === true
  return (
    <div
      data-chart-level
      role={interactive ? 'slider' : 'button'}
      tabIndex={0}
      aria-label={interactive ? `${badge.title} at ${badge.price}. Drag or use arrow keys to modify.` : `Select ${badge.title} position`}
      aria-valuetext={interactive ? `${badge.price}, ${badge.detail}` : undefined}
      aria-valuenow={interactive ? ariaValueNow : undefined}
      aria-valuemin={interactive ? 0 : undefined}
      aria-valuemax={interactive ? Number.MAX_SAFE_INTEGER : undefined}
      title={interactive ? 'Drag to modify' : 'Click to select position'}
      onPointerDown={(event) => onPointerDown(event, level, interactive)}
      onPointerMove={interactive ? onPointerMove : undefined}
      onPointerUp={interactive ? onPointerUp : undefined}
      onPointerCancel={interactive ? onPointerCancel : undefined}
      onKeyDown={(event) => onKeyDown(event, level, interactive)}
      className={cn(
        'pointer-events-auto absolute inset-x-0 top-0 -translate-y-1/2 touch-none select-none outline-none focus-visible:bg-white/5',
        compact ? 'm-chart-level-hit h-7' : 'h-3',
        interactive ? 'cursor-ns-resize' : 'cursor-pointer',
      )}
      style={{ top: y }}
      data-dragging={dragging ? 'true' : undefined}
    >
      <span
        className={cn(
          'absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-md border bg-[#0b1122]/95 px-2 py-1 font-mono text-[10px] leading-none shadow-[0_4px_18px_rgba(0,0,0,0.45)]',
          level.kind === 'entry' && 'rounded-full px-2.5 py-0.5',
          level.order ? 'left-2' : 'right-2',
        )}
        style={{ borderColor: level.color, color: level.color, top: `calc(50% + ${labelY - y}px)` }}
      >
        <span className="font-bold uppercase tracking-wide">{badge.title}</span>
        {badge.price ? (
          <span className={cn('font-semibold tabular-nums', muted ? 'text-muted-foreground' : 'text-foreground')}>
            {badge.price}
          </span>
        ) : null}
        {badge.detail ? (
          <span className={cn('hidden tabular-nums sm:inline', level.kind === 'sl' ? 'text-danger' : level.kind === 'tp' ? 'text-primary' : 'text-muted-foreground')}>
            {badge.detail}
          </span>
        ) : null}
      </span>
    </div>
  )
}, (prev, next) => {
  return (
    prev.level === next.level &&
    prev.y === next.y &&
    prev.labelY === next.labelY &&
    prev.dragging === next.dragging &&
    prev.compact === next.compact &&
    prev.badge.title === next.badge.title &&
    prev.badge.price === next.badge.price &&
    prev.badge.detail === next.badge.detail &&
    prev.ariaValueNow === next.ariaValueNow
  )
})
function levelBadge(level: ChartLevel, price: number) {
  if (level.kind === 'entry') {
    const symbol = level.position?.symbol ?? level.symbol ?? 'EURUSD'
    return { title: level.position?.side ?? level.label, price: formatPrice(symbol, price), detail: '' }
  }
  if (level.muted) {
    return {
      title: level.kind === 'sl' ? 'SL' : 'TP',
      price: formatPrice(level.position?.symbol ?? level.symbol ?? 'EURUSD', price),
      detail: '',
    }
  }
  if (level.position && (level.kind === 'sl' || level.kind === 'tp')) {
    const position = level.position
    const pnl = calculatePnlUsd(position.symbol, position.side, position.sizeLots, position.entryPrice, price)
    const signedMove = position.side === 'BUY' ? price - position.entryPrice : position.entryPrice - price
    const points = signedMove / pointSizeFor(position.symbol)
    return {
      title: level.kind === 'tp' ? 'TP' : 'SL',
      price: formatPrice(position.symbol, price),
      detail: `${formatUsd(pnl, { signed: true })} · ${signedPoints(points)} points`,
    }
  }

  // Draft protection levels: price the outcome before the position even exists.
  if (level.draftField && (level.kind === 'sl' || level.kind === 'tp') && level.draftEntry && level.draftSide) {
    const symbol = level.symbol ?? 'EURUSD'
    const lots = level.draftLots ?? 0
    const pnl = lots > 0 ? calculatePnlUsd(symbol, level.draftSide, lots, level.draftEntry, price) : null
    const signedMove = level.draftSide === 'BUY' ? price - level.draftEntry : level.draftEntry - price
    const points = signedMove / pointSizeFor(symbol)
    return {
      title: level.kind === 'tp' ? 'TP' : 'SL',
      price: formatPrice(symbol, price),
      detail: `${pnl != null ? `${formatUsd(pnl, { signed: true })} · ` : ''}${signedPoints(points)} points · preview`,
    }
  }

  const order = level.order
  return {
    title: level.label,
    price: order ? formatPrice(order.symbol, price) : formatPrice(level.symbol ?? 'EURUSD', price),
    detail: order ? `${order.sizeLots.toFixed(2)} lots · drag to modify` : 'preview · drag to modify',
  }
}

async function fetchMarketCandles(symbol: string, timeframe: string, signal: AbortSignal): Promise<MarketData> {
  const empty: MarketData = { candles: [], lastPrice: 0, collecting: true }
  if (!isTerminalSymbol(symbol)) return empty
  try {
    const params = new URLSearchParams({ symbol, timeframe })
    const response = await fetch(`/api/trading/candles?${params}`, { signal })
    if (!response.ok) return empty
    const body = (await response.json()) as CandlesResponse
    if (body.collecting || !body.candles?.length) {
      return { candles: [], lastPrice: 0, collecting: body.collecting === true }
    }
    const { pipSize } = getSymbol(symbol)
    // FX feeds report no volume; use the bar range as an activity proxy for the histogram.
    const candles = body.candles.map((c) => ({ ...c, volume: c.volume || Math.max(1, Math.round(((c.high - c.low) / pipSize) * 10)) }))
    const lastPrice = Number.isFinite(body.lastPrice) && body.lastPrice! > 0 ? body.lastPrice! : candles[candles.length - 1].close
    return { candles, lastPrice, collecting: false }
  } catch {
    return empty
  }
}

function dailyStats(candles: Candle[], price: number) {
  const since = candles[candles.length - 1].time - DAY_SECONDS
  const window = candles.filter((c) => c.time >= since)
  return {
    price,
    open24h: window[0]?.open ?? price,
    high24h: Math.max(price, ...window.map((c) => c.high)),
    low24h: Math.min(price, ...window.map((c) => c.low)),
  }
}

export type ChartPreviewMode = 'none' | 'market' | 'limit'

function draftLevelsForMode(
  mode: ChartPreviewMode | undefined,
  args: Parameters<typeof buildDraftLevels>[0],
): ChartLevel[] {
  const levels = buildDraftLevels(args)
  // Undefined keeps the existing web behaviour exactly as before.
  if (mode === 'none') return []
  if (mode === 'market') return levels.filter((level) => level.kind !== 'limit' && level.kind !== 'stop')
  return levels
}

export function TradingChart({
  compact = false,
  showToolbar = true,
  onEmptyPlotPointerDown,
  previewMode,
}: {
  compact?: boolean
  showToolbar?: boolean
  onEmptyPlotPointerDown?: () => void
  previewMode?: ChartPreviewMode
} = {}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol)
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol)
  const currentPrice = useTradingStore((state) => state.currentPrice)
  const bid = useTradingStore((state) => state.bid)
  const ask = useTradingStore((state) => state.ask)
  const connectionStatus = useTradingStore((state) => state.connectionStatus)
  const timeZone = useTimezoneStore((state) => state.timeZone)
  const placeMarket = useTerminalBook((state) => state.placeMarket)
  const modifyPending = useTerminalBook((state) => state.modifyPending)
  const updateProtection = useTerminalBook((state) => state.updateProtection)
  const selectedPositionId = useTerminalBook((state) => state.selectedPositionId)
  const selectedOrderId = useTerminalBook((state) => state.selectedOrderId)
  const selectPosition = useTerminalBook((state) => state.selectPosition)
  const beginProtectionEdit = useTerminalBook((state) => state.beginProtectionEdit)
  const endProtectionEdit = useTerminalBook((state) => state.endProtectionEdit)
  const accountStatus = useTerminalBook((state) => state.account?.status)
  const openPositions = useTerminalBook((state) => state.positions)
  const pendingOrders = useTerminalBook((state) => state.pending)
  const timeframe = useTimeframeStore((state) => state.selected)
  const [collecting, setCollecting] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [quickLots, setQuickLots] = useState('0.10')
  const [quickBusy, setQuickBusy] = useState<'BUY' | 'SELL' | null>(null)
  const [quickNotice, setQuickNotice] = useState<string | null>(null)
  const [dragPreview, setDragPreviewState] = useState<{ key: string; price: number } | null>(null)
  const [levelNotice, setLevelNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [overlayRevision, setOverlayRevision] = useState(0)
  const [chartReady, setChartReady] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuX, setMenuX] = useState(0)
  const [menuY, setMenuY] = useState(0)
  const [menuPrice, setMenuPrice] = useState(0)
  const [alertOpen, setAlertOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const lastRightClickRef = useRef<number>(0)
  const emptyTapRef = useRef<{ x: number; y: number; at: number; pointerId: number } | null>(null)
  const pointerCountRef = useRef(0)
  const windowDragCleanupRef = useRef<(() => void) | null>(null)

  function cleanupWindowDrag() {
    windowDragCleanupRef.current?.()
    windowDragCleanupRef.current = null
  }

  function noteEmptyPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    pointerCountRef.current += 1
    if (!onEmptyPlotPointerDown || pointerCountRef.current !== 1 || drawingTool !== 'cursor' || dragRef.current) {
      emptyTapRef.current = null
      return
    }
    const target = event.target
    if (!(target instanceof Element) || target.closest('[data-chart-ui]') || target.closest('[data-chart-level]')) {
      emptyTapRef.current = null
      return
    }
    emptyTapRef.current = { x: event.clientX, y: event.clientY, at: Date.now(), pointerId: event.pointerId }
  }

  function trackEmptyPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const tap = emptyTapRef.current
    if (!tap || tap.pointerId !== event.pointerId) return
    if (Math.abs(event.clientX - tap.x) > 6 || Math.abs(event.clientY - tap.y) > 6) {
      emptyTapRef.current = null
    }
  }

  function finishEmptyPointer(event: React.PointerEvent<HTMLDivElement>) {
    const tap = emptyTapRef.current
    pointerCountRef.current = Math.max(0, pointerCountRef.current - 1)
    if (!tap || tap.pointerId !== event.pointerId) return
    emptyTapRef.current = null
    const moved = Math.abs(event.clientX - tap.x) > 6 || Math.abs(event.clientY - tap.y) > 6
    if (!moved && Date.now() - tap.at <= 350 && pointerCountRef.current === 0) {
      onEmptyPlotPointerDown?.()
    }
  }

  function cancelEmptyPointer() {
    pointerCountRef.current = Math.max(0, pointerCountRef.current - 1)
    emptyTapRef.current = null
  }

  useEffect(() => () => cleanupWindowDrag(), [])

  const tradable = accountStatus === 'ACTIVE' && getSymbol(selectedSymbol).available
  const quickEnabled = tradable && connectionStatus === 'CONNECTED' && !quickBusy
  const ticketSymbol = useOrderTicketStore((state) => state.symbol)
  const ticketOrderType = useOrderTicketStore((state) => state.orderType)
  const ticketPendingType = useOrderTicketStore((state) => state.pendingType)
  const ticketSide = useOrderTicketStore((state) => state.side)
  const ticketLimitPrice = useOrderTicketStore((state) => state.limitPrice)
  const ticketStopPrice = useOrderTicketStore((state) => state.stopPrice)
  const ticketStopLoss = useOrderTicketStore((state) => state.stopLoss)
  const ticketTakeProfit = useOrderTicketStore((state) => state.takeProfit)
  const ticketLots = useOrderTicketStore((state) => state.sizeLots)
  const protectionDraft = useTerminalBook((state) => state.protectionDraft)
  const setTicketField = useOrderTicketStore((state) => state.setField)
  const levels = useMemo(
    () => [
      ...buildChartLevels(selectedSymbol, pendingOrders, openPositions, selectedPositionId, protectionDraft, selectedOrderId),
      // Package 5: draft preview hidden while a position/order is selected.
      ...((selectedPositionId || selectedOrderId) ? [] : draftLevelsForMode(previewMode, {
        symbol: selectedSymbol,
        draftSymbol: ticketOrderType === 'market' ? selectedSymbol : ticketSymbol,
        orderType: ticketOrderType,
        side: ticketSide,
        pendingType: ticketPendingType,
        limitPrice: ticketLimitPrice,
        stopPrice: ticketStopPrice,
        stopLoss: ticketStopLoss,
        takeProfit: ticketTakeProfit,
        entry: ticketOrderType === 'market' ? (ticketSide === 'BUY' ? ask : bid) : Number(ticketLimitPrice),
        lots: Number(ticketLots) || 0,
      })),
    ],
    [
      selectedSymbol,
      pendingOrders,
      openPositions,
      ask,
      bid,
      selectedPositionId,
      ticketSymbol,
      ticketOrderType,
      ticketSide,
      ticketPendingType,
      ticketLimitPrice,
      ticketStopPrice,
      ticketStopLoss,
      ticketTakeProfit,
      ticketLots,
      protectionDraft,
      previewMode,
    ],
  )
  const drawingTool = useChartLayoutStore((state) => state.tool)
  const drawings = useChartLayoutStore((state) => state.drawingsBySymbol[selectedSymbol] ?? EMPTY_CHART_DRAWINGS)
  const addDrawing = useChartLayoutStore((state) => state.addDrawing)
  const removeDrawing = useChartLayoutStore((state) => state.removeDrawing)
  const clearDrawings = useChartLayoutStore((state) => state.clearDrawings)
  const setDrawingTool = useChartLayoutStore((state) => state.setTool)
  const [draft, setDraft] = useState<ChartDrawing | null>(null)
  const draftRef = useRef<ChartDrawing | null>(null)
  const chartRef = useRef<ChartApi | null>(null)

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('pft_one_click_lots')
      if (stored === '0.01' || stored === '0.10' || stored === '1.00') setQuickLots(stored)
    } catch {
      // Storage can be unavailable; keep the default lot.
    }
  }, [])

  function changeQuickLots(value: string) {
    setQuickLots(value)
    try {
      window.localStorage.setItem('pft_one_click_lots', value)
    } catch {
      // Storage can be unavailable; the choice still applies for this session.
    }
  }

  async function quickTrade(side: 'BUY' | 'SELL') {
    if (!quickEnabled) return
    setQuickBusy(side)
    setQuickNotice(null)
    try {
      const result = await placeMarket({ symbol: selectedSymbol, side, sizeLots: Number(quickLots) })
      setQuickNotice(result.ok ? `${side} ${quickLots} filled at ${result.position.entryPrice}` : result.error)
      window.setTimeout(() => setQuickNotice(null), 5000)
    } finally {
      setQuickBusy(null)
    }
  }
  const tf = parseTimeframe(timeframe) ?? TIMEFRAMES.find((item) => item.id === '5m')!

  useEffect(() => {
    loadStoredTimeframes()
    loadStoredChartLayout()
  }, [])
  const seriesRef = useRef<{
    candle: CandleSeriesApi
    volume: { setData: (d: unknown[]) => void; update: (d: unknown) => void }
  } | null>(null)
  const priceLinesRef = useRef<Map<string, PriceLineApi>>(new Map())
  const lineStylesRef = useRef({ solid: 0, dashed: 2 })
  const lastCandleRef = useRef<Candle | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const dragPreviewRef = useRef<{ key: string; price: number } | null>(null)
  // rAF-batched preview updates (Package 1): latest price in pendingPreviewRef,
  // applied once per animation frame; dragPreviewRef always current synchronously.
  const pendingPreviewRef = useRef<{ key: string; price: number } | null>(null)
  const previewRafRef = useRef<number | null>(null)

  function setDragPreview(value: { key: string; price: number } | null) {
    dragPreviewRef.current = value
    setDragPreviewState(value)
  }

  /** Package 1: write last price synchronously, flush setState once per frame. */
  function scheduleDragPreview(value: { key: string; price: number } | null) {
    dragPreviewRef.current = value
    pendingPreviewRef.current = value
    if (previewRafRef.current != null) cancelAnimationFrame(previewRafRef.current)
    previewRafRef.current = requestAnimationFrame(() => {
      previewRafRef.current = null
      setDragPreviewState(pendingPreviewRef.current)
    })
  }

  // Cancel any in-flight rAF on unmount.
  useEffect(() => () => { if (previewRafRef.current != null) cancelAnimationFrame(previewRafRef.current) }, [])

  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    let disposed = false
    let chart: { remove: () => void } | undefined
    let detachChart: (() => void) | undefined
    const controller = new AbortController()
    const abortTimer = setTimeout(() => controller.abort(), CANDLES_TIMEOUT_MS)
    const marketCandles = fetchMarketCandles(selectedSymbol, timeframe, controller.signal).finally(() => clearTimeout(abortTimer))

    void Promise.all([import('lightweight-charts'), marketCandles]).then(([lc, market]) => {
      if (disposed || !containerRef.current) return
      if (market?.collecting) {
        setCollecting(true)
        return
      }
      setCollecting(false)
      const instance = lc.createChart(containerRef.current, {
        autoSize: true,
        layout: {
          background: { type: lc.ColorType.Solid, color: CHART_BG },
          textColor: TEXT,
          fontFamily: 'var(--font-geist-mono), ui-monospace, monospace',
          attributionLogo: false,
        },
        localization: {
          timeFormatter: (time: unknown) => formatChartTime(Number(time), timeZone),
        },
        grid: {
          vertLines: { color: GRID },
          horzLines: { color: GRID },
        },
        crosshair: {
          mode: lc.CrosshairMode.Normal,
          vertLine: { color: CROSS, width: 1, style: 2 },
          horzLine: { color: CROSS, width: 1, style: 2 },
        },
        rightPriceScale: {
          borderColor: GRID,
          scaleMargins: { top: 0.08, bottom: 0.22 },
        },
        timeScale: {
          borderColor: GRID,
          timeVisible: true,
          secondsVisible: tf.seconds < 300,
          tickMarkFormatter: (time: unknown, tickMarkType: number) => formatChartTick(Number(time), tickMarkType, timeZone),
        },
      })
      chart = instance
      chartRef.current = {
        timeScale: () => instance.timeScale() as unknown as ChartTimeScaleApi & {
          subscribeVisibleLogicalRangeChange: (handler: () => void) => void
          unsubscribeVisibleLogicalRangeChange: (handler: () => void) => void
        },
      }
      lineStylesRef.current = { solid: lc.LineStyle.Solid, dashed: lc.LineStyle.Dashed }
      const overlayTick = () => setOverlayRevision((value) => value + 1)
      const timeScale = instance.timeScale()
      timeScale.subscribeVisibleLogicalRangeChange(overlayTick)
      const resizeObserver = new ResizeObserver(overlayTick)
      if (containerRef.current) resizeObserver.observe(containerRef.current)

      const { priceDecimals } = getSymbol(selectedSymbol)
      const candleSeries = instance.addSeries(lc.CandlestickSeries, {
        priceFormat: { type: 'price', precision: priceDecimals, minMove: 10 ** -priceDecimals },
        upColor: UP,
        downColor: DOWN,
        borderUpColor: UP,
        borderDownColor: DOWN,
        wickUpColor: UP,
        wickDownColor: DOWN,
      })
      const volumeSeries = instance.addSeries(lc.HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: '',
      })
      volumeSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      })

      const history = market.candles
      lastCandleRef.current = history[history.length - 1] ?? null
      candleSeries.setData(history.map(toCandleBar))
      volumeSeries.setData(history.map(toVolumeBar))
      seriesRef.current = {
        candle: candleSeries as unknown as CandleSeriesApi,
        volume: volumeSeries as never,
      }
      setChartReady((value) => value + 1)
      if (history.length > VISIBLE_BARS) instance.timeScale().setVisibleLogicalRange({ from: history.length - VISIBLE_BARS, to: history.length + 2 })
      else instance.timeScale().fitContent()
      if (market) useTradingStore.getState().syncMarketPrice(selectedSymbol, dailyStats(market.candles, market.lastPrice))

      detachChart = () => {
        timeScale.unsubscribeVisibleLogicalRangeChange(overlayTick)
        resizeObserver.disconnect()
      }
    })

    return () => {
      disposed = true
      controller.abort()
      clearTimeout(abortTimer)
      detachChart?.()
      seriesRef.current = null
      chartRef.current = null
      priceLinesRef.current.clear()
      lastCandleRef.current = null
      chart?.remove()
    }
  }, [selectedSymbol, timeframe, tf.seconds, reloadKey, timeZone])

  // The gold chart is built from ticks recorded by our server; retry until history exists.
  useEffect(() => {
    if (!collecting) return
    const timer = window.setInterval(() => setReloadKey((value) => value + 1), 15_000)
    return () => window.clearInterval(timer)
  }, [collecting])

  useEffect(() => {
    const series = seriesRef.current
    const last = lastCandleRef.current
    if (!series || !last || !Number.isFinite(currentPrice) || currentPrice <= 0) return
    const next = applyTick(last, currentPrice, tf.seconds)
    lastCandleRef.current = next
    series.candle.update(toCandleBar(next))
    series.volume.update(toVolumeBar(next))
    setOverlayRevision((value) => value + 1)
  }, [currentPrice, tf.seconds])

  // Keep the native price lines in sync with the server book, using the drag preview while moving.
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return
    const activeKeys = new Set(levels.map((level) => level.key))
    for (const [key, line] of priceLinesRef.current) {
      if (activeKeys.has(key)) continue
      series.candle.removePriceLine(line)
      priceLinesRef.current.delete(key)
    }

    for (const level of levels) {
      const preview = dragPreview?.key === level.key ? dragPreview.price : level.price
      const existing = priceLinesRef.current.get(level.key)
      const options = {
        price: preview,
        color: level.color,
        lineWidth: 1,
        lineStyle: level.dashed ? lineStylesRef.current.dashed : lineStylesRef.current.solid,
        axisLabelVisible: false,
        title: '',
      }
      if (existing) existing.applyOptions(options)
      else priceLinesRef.current.set(level.key, series.candle.createPriceLine(options))
    }
    // Lines update imperatively via applyOptions(); no extra re-render needed (Package 1).
  }, [levels, dragPreview, chartReady, timeframe, selectedSymbol])

  const renderedLevels = useMemo(() => {
    const series = seriesRef.current
    if (!series) return []
    const height = containerRef.current?.clientHeight ?? Infinity
    const items = levels.flatMap((level) => {
      const price = dragPreview?.key === level.key ? dragPreview.price : level.price
      const y = series.candle.priceToCoordinate(price)
      if (y == null || y < -8 || y > height + 8) return []
      return [{ level, price, y, labelY: y, badge: levelBadge(level, price) }]
    })
    // Two levels a few pips apart (entry next to TP, SL next to TP) would print their badges
    // on top of each other and neither stays readable. Push the labels apart in price order;
    // the lines themselves stay on their real price.
    const ordered = [...items].sort((a, b) => a.y - b.y)
    let previous = Number.NEGATIVE_INFINITY
    for (const item of ordered) {
      item.labelY = Math.max(item.y, previous + BADGE_GAP)
      previous = item.labelY
    }
    return items
  }, [levels, dragPreview, overlayRevision, chartReady, selectedSymbol])

  const drawingShapes = useMemo(() => {
    const series = seriesRef.current
    const chart = chartRef.current
    const node = containerRef.current
    if (!series || !chart || !node) return []
    const width = node.clientWidth
    const height = node.clientHeight
    const all = draft ? [...drawings, draft] : drawings
    return all.map((drawing) => (
      <DrawingShape
        key={drawing.id}
        symbol={selectedSymbol}
        drawing={drawing}
        timeScale={chart.timeScale()}
        series={series.candle}
        width={width}
        height={height}
        draft={drawing.id.startsWith('draft-')}
      />
    ))
  }, [drawings, draft, overlayRevision, chartReady, selectedSymbol])

  function clampDragPrice(level: ChartLevel, rawPrice: number) {
    const meta = getSymbol(selectedSymbol)
    const step = 10 ** -meta.priceDecimals
    let price = roundToTick(rawPrice, meta.priceDecimals)

    if (level.position && (level.kind === 'sl' || level.kind === 'tp')) {
      const { side, entryPrice } = level.position
      if (level.kind === 'sl') {
        price = side === 'BUY' ? Math.min(price, entryPrice - step) : Math.max(price, entryPrice + step)
      } else {
        price = side === 'BUY' ? Math.max(price, entryPrice + step) : Math.min(price, entryPrice - step)
      }
    }

    if (level.draftField && (level.kind === 'sl' || level.kind === 'tp') && level.draftSide) {
      // Use the live quote (or the current limit price) instead of the entry
      // snapshotted when this level was rendered.
      const ticket = useOrderTicketStore.getState()
      const live = useTradingStore.getState()
      const entry =
        ticket.orderType === 'pending'
          ? Number(ticket.limitPrice) || level.draftEntry || 0
          : level.draftSide === 'BUY'
            ? live.ask
            : live.bid
      if (Number.isFinite(entry) && entry > 0) {
        if (level.kind === 'sl') {
          price = level.draftSide === 'BUY'
            ? Math.min(price, entry - step)
            : Math.max(price, entry + step)
        } else {
          price = level.draftSide === 'BUY'
            ? Math.max(price, entry + step)
            : Math.min(price, entry - step)
        }
      }
    }

    if (level.order) {
      if (level.kind === 'stop') {
        if (level.order.side === 'BUY' && Number.isFinite(ask)) price = Math.max(price, ask + step)
        if (level.order.side === 'SELL' && Number.isFinite(bid)) price = Math.min(price, bid - step)
      } else if (
        level.order.type === 'LIMIT' ||
        (level.order.type === 'STOP_LIMIT' && level.order.triggeredAt)
      ) {
        if (level.order.side === 'BUY' && Number.isFinite(ask)) price = Math.min(price, ask - step)
        if (level.order.side === 'SELL' && Number.isFinite(bid)) price = Math.max(price, bid + step)
      }
    }

    // Package 3: limit self-resolves side + can never cross the market.
    if (level.draftField === 'limitPrice' && !level.position && !level.order) {
      const live = useTradingStore.getState()
      const ticket = useOrderTicketStore.getState()
      if (ticket.orderType === 'pending' && (ticket.pendingType === 'LIMIT' || ticket.pendingType === 'STOP_LIMIT')) {
        const resolved = resolveLimitOrder(price, live.bid, live.ask, step)
        price = resolved.price
      }
    }

    return roundToTick(price, meta.priceDecimals)
  }

  const drawingStartRef = useRef<{ x: number; y: number } | null>(null)

  function pointFromDrawingEvent(event: React.PointerEvent<HTMLDivElement>): ChartPoint | null {
    const node = containerRef.current
    const series = seriesRef.current
    const chart = chartRef.current
    if (!node || !series || !chart) return null
    const rect = node.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const time = chart.timeScale().coordinateToTime(x)
    const price = series.candle.coordinateToPrice(y)
    if (typeof time !== 'number' || price == null) return null
    return { time, price: roundToTick(price, getSymbol(selectedSymbol).priceDecimals) }
  }

  function setDraftDrawing(value: ChartDrawing | null) {
    draftRef.current = value
    setDraft(value)
  }

  function startDrawing(event: React.PointerEvent<HTMLDivElement>) {
    if (drawingTool === 'cursor') return
    const point = pointFromDrawingEvent(event)
    if (!point) return
    event.preventDefault()
    event.stopPropagation()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointers may not support capture.
    }
    drawingStartRef.current = { x: event.clientX, y: event.clientY }
    setDraftDrawing({
      id: `draft-${Date.now()}`,
      type: drawingTool,
      points: drawingTool === 'horizontal' ? [point] : [point, point],
      color: DRAWING_COLORS[drawingTool as DrawingTool],
      createdAt: Date.now(),
    })
  }

  function moveDrawing(event: React.PointerEvent<HTMLDivElement>) {
    const current = draftRef.current
    if (!current) return
    const point = pointFromDrawingEvent(event)
    if (!point) return
    event.preventDefault()
    const next =
      current.type === 'horizontal'
        ? { ...current, points: [point] }
        : { ...current, points: [current.points[0], point] }
    setDraftDrawing(next)
  }

  function finishDrawing(event: React.PointerEvent<HTMLDivElement>) {
    const current = draftRef.current
    if (!current) return
    const start = drawingStartRef.current
    drawingStartRef.current = null
    setDraftDrawing(null)
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Capture may already be released.
    }
    const moved = start ? Math.abs(event.clientX - start.x) + Math.abs(event.clientY - start.y) > 4 : false
    if (current.type !== 'horizontal' && !moved) {
      setDrawingTool('cursor')
      return
    }
    addDrawing(selectedSymbol, { ...current, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}` })
    setDrawingTool('cursor')
  }

  function cancelDrawing() {
    if (!draftRef.current && drawingTool === 'cursor') return
    drawingStartRef.current = null
    setDraftDrawing(null)
    setDrawingTool('cursor')
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') cancelDrawing()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  function selectLevel(level: ChartLevel) {
    // Package 5: pending orders are selectable; selection is XOR with positions.
    if (level.order) {
      useTerminalBook.getState().selectOrder(level.order.id)
      return
    }
    // A click on any line of an open position opens the SL/TP editor immediately.
    if (level.position) beginProtectionEdit(level.position.id)
    else selectPosition(null)
  }

  function startDrag(event: React.PointerEvent<HTMLDivElement>, level: ChartLevel) {
    if (level.interactive === false) {
      if (level.position) selectPosition(level.position.id)
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const series = seriesRef.current
    const node = containerRef.current
    if (!series || !node) return
    event.preventDefault()
    event.stopPropagation()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic or already-released pointers may not support capture.
    }
    dragRef.current = {
      level,
      pointerId: event.pointerId,
      startY: event.clientY,
      moved: false,
    }
    // Fallback for touch pointers whose capture is lost when the gesture starts
    // on a badge offset from the line. The element handlers also run, but the
    // first endDrag clears dragRef so a commit can never happen twice.
    const onWindowMove = (native: PointerEvent) =>
      moveDrag(native as unknown as React.PointerEvent<HTMLDivElement>)
    const onWindowUp = (native: PointerEvent) =>
      endDrag(native as unknown as React.PointerEvent<HTMLDivElement>)
    const onWindowCancel = () => cancelDrag()
    cleanupWindowDrag()
    window.addEventListener('pointermove', onWindowMove)
    window.addEventListener('pointerup', onWindowUp)
    window.addEventListener('pointercancel', onWindowCancel)
    windowDragCleanupRef.current = () => {
      window.removeEventListener('pointermove', onWindowMove)
      window.removeEventListener('pointerup', onWindowUp)
      window.removeEventListener('pointercancel', onWindowCancel)
    }
    const raw = series.candle.coordinateToPrice(event.clientY - node.getBoundingClientRect().top)
    if (raw != null) setDragPreview({ key: level.key, price: clampDragPrice(level, raw) })
    setLevelNotice(null)
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const series = seriesRef.current
    const node = containerRef.current
    if (!drag || !series || !node || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    const raw = series.candle.coordinateToPrice(event.clientY - node.getBoundingClientRect().top)
    if (raw == null) return
    if (Math.abs(event.clientY - drag.startY) >= 3) drag.moved = true
    scheduleDragPreview({ key: drag.level.key, price: clampDragPrice(drag.level, raw) })
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    cleanupWindowDrag()
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch {
      // Pointer capture can already be gone after the browser cancels a gesture.
    }
    const preview = dragPreviewRef.current
    const price = preview?.key === drag.level.key ? preview.price : drag.level.price
    const changed = Math.abs(event.clientY - drag.startY) >= 3 || price !== drag.level.price
    if (!changed) {
      setDragPreview(null)
      // A draft level is a preview: a plain tap must not commit protection edits.
      if (!drag.level.draftField && (drag.level.kind === 'sl' || drag.level.kind === 'tp')) {
        void endProtectionEdit({ commit: true })
      } else if (!drag.level.draftField) {
        selectLevel(drag.level)
      }
      return
    }
    void commitLevel(drag.level, price)
  }

  function cancelDrag(_event?: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = null
    cleanupWindowDrag()
    setDragPreview(null)
  }

  function nudgeLevel(event: React.KeyboardEvent<HTMLDivElement>, level: ChartLevel) {
    const meta = getSymbol(selectedSymbol)
    const step = 10 ** -meta.priceDecimals
    const current = dragPreviewRef.current?.key === level.key ? dragPreviewRef.current.price : level.price
    if (event.key === 'Escape') {
      if (dragRef.current) {
        dragRef.current = null
        event.stopPropagation()
      }
      setDragPreview(null)
      return
    }
    if (event.key === 'Enter') {
      if (current !== level.price) void commitLevel(level, current)
      return
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const next = clampDragPrice(level, current + (event.key === 'ArrowUp' ? step : -step))
    setDragPreview({ key: level.key, price: next })
  }

  async function commitLevel(level: ChartLevel, price: number) {
    if (level.draftField) {
      setTicketField(level.draftField, price.toFixed(getSymbol(selectedSymbol).priceDecimals))
      // Package 3: when a limit self-resolves side, sync side + re-seed SL/TP.
      if (level.draftField === 'limitPrice' && !level.order && !level.position) {
        const ticket = useOrderTicketStore.getState()
        const live = useTradingStore.getState()
        if (ticket.orderType === 'pending' && (ticket.pendingType === 'LIMIT' || ticket.pendingType === 'STOP_LIMIT')) {
          const step = 10 ** -getSymbol(selectedSymbol).priceDecimals
          const resolved = resolveLimitOrder(price, live.bid, live.ask, step)
          if (resolved.side !== ticket.side) {
            useOrderTicketStore.getState().applyLimitSide(resolved.side, selectedSymbol, resolved.price, ticket.pendingType)
          }
        }
      }
      hapticImpact('light')
      setLevelNotice({
        tone: 'ok',
        text: `${level.kind === 'sl' ? 'Stop loss' : level.kind === 'tp' ? 'Take profit' : 'Order price'} preview updated`,
      })
      window.setTimeout(() => setLevelNotice(null), 3000)
      setDragPreview(null)
      return
    }

    setLevelNotice({ tone: 'ok', text: 'Updating…' })
    try {
      let result: { ok: true } | { ok: false; error: string }
      if (level.order) {
        result =
          level.kind === 'stop'
            ? await modifyPending(level.order.id, { stopPrice: price })
            : await modifyPending(level.order.id, { limitPrice: price })
      } else {
        const latest = useTerminalBook.getState().positions.find((item) => item.id === level.position?.id)
        if (!latest) {
          result = { ok: false, error: 'Position is no longer open' }
        } else {
          result = await updateProtection(latest.id, {
            stopLoss: level.kind === 'sl' ? price : latest.stopLoss,
            takeProfit: level.kind === 'tp' ? price : latest.takeProfit,
          })
        }
      }

      setLevelNotice(
        result.ok
          ? { tone: 'ok', text: `${level.kind === 'sl' ? 'Stop loss' : level.kind === 'tp' ? 'Take profit' : 'Order price'} updated` }
          : { tone: 'error', text: result.error },
      )
      window.setTimeout(() => setLevelNotice(null), 4000)
    } finally {
      setDragPreview(null)
    }
  }

  // ---- Chart context menu -------------------------------------------------

  function onChartContextMenu(event: React.MouseEvent<HTMLDivElement>) {
    // Right-clicks on chart UI (toolbar, toasts, menu itself) are not plot interactions.
    if (event.target instanceof Element && event.target.closest('[data-chart-ui]')) return

    const now = Date.now()

    // Double right-click within 400 ms: open the browser menu instead.
    if (lastRightClickRef.current > 0 && now - lastRightClickRef.current < 400) {
      lastRightClickRef.current = 0
      setMenuOpen(false)
      return
    }
    lastRightClickRef.current = now

    event.preventDefault()

    const node = containerRef.current
    const series = seriesRef.current
    const chart = chartRef.current
    if (!node || !series || !chart) return

    const rect = node.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    const price = series.candle.coordinateToPrice(y)
    if (price == null) return

    setMenuX(x)
    setMenuY(y)
    setMenuPrice(price)
    setMenuOpen(true)
  }

  function onMenuCopyError() {
    setLevelNotice({ tone: 'error', text: 'Unable to copy the level.' })
    window.setTimeout(() => setLevelNotice(null), 3000)
  }

  function handleMenuNotifyMe() {
    setAlertOpen(true)
  }

  function handleMenuFitChart() {
    chartRef.current?.timeScale().fitContent()
  }

  function handleMenuDeleteDrawing(id: string) {
    removeDrawing(selectedSymbol, id)
  }

  function handleMenuClearDrawings() {
    clearDrawings(selectedSymbol)
  }

  function handleMenuOpenSettings() {
    setSettingsOpen(true)
  }

  return (
    <section aria-label="Price action" className={compact ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'flex min-h-[280px] flex-1 flex-col overflow-hidden rounded-xl border border-border bg-[#0b1122]'}>
      {!compact && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <SymbolPickerCompact selectedSymbol={selectedSymbol} onSelect={setSelectedSymbol} />
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <TimeframePicker />
          <div className="flex items-center gap-1">
            <select
              value={quickLots}
              onChange={(event) => changeQuickLots(event.target.value)}
              aria-label="One-click lot size"
              className="h-7 rounded-md border border-border bg-secondary/60 px-1.5 font-mono text-[11px] text-foreground outline-none focus-visible:border-ring"
            >
              <option value="0.01">0.01</option>
              <option value="0.10">0.10</option>
              <option value="1.00">1.00</option>
            </select>
            <button
              type="button"
              disabled={!quickEnabled}
              onClick={() => void quickTrade('SELL')}
              title={`Sell ${quickLots} lots at market`}
              className="h-7 rounded-md border border-danger/50 bg-danger/15 px-2 font-mono text-[11px] font-semibold text-danger transition-colors hover:bg-danger/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {quickBusy === 'SELL' ? '…' : 'SELL'}
            </button>
            <button
              type="button"
              disabled={!quickEnabled}
              onClick={() => void quickTrade('BUY')}
              title={`Buy ${quickLots} lots at market`}
              className="h-7 rounded-md border border-primary/50 bg-primary/15 px-2 font-mono text-[11px] font-semibold text-primary transition-colors hover:bg-primary/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {quickBusy === 'BUY' ? '…' : 'BUY'}
            </button>
          </div>
        </div>
      </div>}
      <div
        ref={wrapperRef}
        className={compact ? 'relative min-h-0 flex-1' : 'relative min-h-[240px] flex-1'}
        data-chart-surface
        tabIndex={-1}
        onContextMenu={onChartContextMenu}
        onPointerDownCapture={(event) => {
          noteEmptyPointerDown(event)
          if (drawingTool !== 'cursor' || dragRef.current) return
          const target = event.target
          if (!(target instanceof Element)) return
          if (target.closest('[data-chart-ui]') || target.closest('[data-chart-level]')) return
          // Real position protection still commits on pointer down (web contract).
          void endProtectionEdit({ commit: true })
        }}
        onPointerMoveCapture={trackEmptyPointerMove}
        onPointerUpCapture={finishEmptyPointer}
        onPointerCancelCapture={cancelEmptyPointer}
        onWheelCapture={() => { emptyTapRef.current = null }}
        onKeyDown={(event) => {
          if (
            event.key === 'Escape' &&
            drawingTool === 'cursor' &&
            !dragRef.current &&
            !dragPreviewRef.current &&
            event.target === wrapperRef.current
          ) {
            void endProtectionEdit({ commit: true })
          }
        }}
      >
        <div ref={containerRef} className="absolute inset-0" />
        {quickNotice ? (
          <div
            data-chart-ui
            role="status"
            className="absolute left-2 top-2 z-20 max-w-[calc(100%-1rem)] rounded-md border border-border bg-[#0b1122]/95 px-2.5 py-1.5 font-mono text-[10px] text-foreground shadow-lg"
          >
            {quickNotice}
          </div>
        ) : null}
        {levelNotice ? (
          <div
            data-chart-ui
            role={levelNotice.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'absolute right-2 top-2 z-30 max-w-[calc(100%-1rem)] rounded-md border bg-[#0b1122]/95 px-2.5 py-1.5 font-mono text-[10px] shadow-lg',
              levelNotice.tone === 'error' ? 'border-danger/50 text-danger' : 'border-primary/40 text-primary',
            )}
          >
            {levelNotice.text}
          </div>
        ) : null}
        <svg className="pointer-events-none absolute inset-0 z-[5] h-full w-full" aria-hidden="true">
          {drawingShapes}
        </svg>
        {drawingTool !== 'cursor' ? (
          <div
            className="absolute inset-0 z-[12] cursor-crosshair touch-none bg-primary/[0.015]"
            onPointerDown={startDrawing}
            onPointerMove={moveDrawing}
            onPointerUp={finishDrawing}
            onPointerCancel={cancelDrawing}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-0 z-10">
          {renderedLevels.map(({ level, price, y, labelY, badge }) => (
              <ChartLevelRow
                key={level.key}
                level={level}
                y={y}
                labelY={labelY}
                badge={badge}
                dragging={dragPreview?.key === level.key}
                compact={compact}
                ariaValueNow={price}
                onPointerDown={(event, lvl, interactive) => (interactive ? startDrag(event, lvl) : selectLevel(lvl))}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={cancelDrag}
                onKeyDown={(event, lvl, interactive) => {
                  if (!interactive) {
                    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectLevel(lvl) }
                    return
                  }
                  nudgeLevel(event, lvl)
                }}
              />
            ))}
        </div>
        {showToolbar && <ChartDrawingToolbar />}
        {collecting && (
          <div
            data-chart-ui
            className="absolute inset-0 z-10 flex items-center justify-center bg-[#0b1122]/90 p-6 text-center"
          >
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Collecting live {selectedSymbol} ticks</p>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                This chart is built from ticks recorded by our server for {tf.label}. History fills in automatically;
                shorter timeframes appear first.
              </p>
            </div>
          </div>
        )}
        {!compact && (<>
        <ChartContextMenu
          open={menuOpen}
          x={menuX}
          y={menuY}
          symbol={selectedSymbol}
          price={menuPrice}
          wrapperRef={wrapperRef}
          onClose={() => {
            setMenuOpen(false)
            wrapperRef.current?.focus()
          }}
          onCopyError={onMenuCopyError}
          onNotifyMe={handleMenuNotifyMe}
          onFitChart={handleMenuFitChart}
          onDeleteDrawing={handleMenuDeleteDrawing}
          onClearDrawings={handleMenuClearDrawings}
          onOpenSettings={handleMenuOpenSettings}
        />
        <PriceAlertDialog
          open={alertOpen}
          onClose={() => setAlertOpen(false)}
          symbol={selectedSymbol}
          price={menuPrice}
          onCreate={(symbol, direction, price) => {
            setAlertOpen(false)
            setLevelNotice({
              tone: 'ok',
              text: `Alert created · ${symbol} ${direction.toLowerCase()} ${formatPrice(symbol, price)}`,
            })
            window.setTimeout(() => setLevelNotice(null), 3000)
          }}
        />
        <ChartSettingsSurface
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          wrapperRef={wrapperRef}
        />
        </>)}
      </div>
    </section>
  )
}

function toCandleBar(candle: Candle) {
  return {
    time: candle.time as never,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  }
}

function toVolumeBar(candle: Candle) {
  return {
    time: candle.time as never,
    value: candle.volume,
    color: candle.close >= candle.open ? 'rgba(16, 185, 129, 0.35)' : 'rgba(244, 63, 94, 0.35)',
  }
}

/** Lightweight-charts tick marks: keep labels short and render them in the selected timezone. */
function formatChartTick(time: number, tickMarkType: number, timeZone: string) {
  const date = new Date(time * 1_000)
  try {
    if (tickMarkType === 0) return new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric' }).format(date)
    if (tickMarkType === 1) return new Intl.DateTimeFormat('en-GB', { timeZone, month: 'short' }).format(date)
    if (tickMarkType === 2) return new Intl.DateTimeFormat('en-GB', { timeZone, day: '2-digit', month: 'short' }).format(date)
    if (tickMarkType === 3) {
      return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(date)
    }
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return ''
  }
}

function formatChartTime(time: number, timeZone: string) {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(time * 1_000))
  } catch {
    return ''
  }
}
