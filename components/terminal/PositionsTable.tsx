'use client'

import { useEffect, useState } from 'react'
import { Check, Loader2, Pencil, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatPrice, getSymbol } from '@/lib/constants/symbols'
import { formatPct, formatUsd } from '@/lib/dashboard-data'
import { LEVEL_CLASS } from '@/lib/terminal/level-tone'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'
import { useTimezoneStore } from '@/lib/stores/useTimezoneStore'
import type { CloseReason, OrderSide } from '@/lib/types/terminal'
import { cn } from '@/lib/utils'

const CLOSE_LABEL: Record<CloseReason, string> = {
  TAKE_PROFIT: 'Take profit',
  STOP_LOSS: 'Stop loss',
  MANUAL: 'Manual',
  LIQUIDATION_BREACH: 'Liquidation',
}

export function PositionsTable() {
  const positions = useTerminalBook((state) => state.positions)
  const history = useTerminalBook((state) => state.history)
  const pending = useTerminalBook((state) => state.pending)
  const snapshot = useTerminalBook((state) => state.snapshot)
  const closePosition = useTerminalBook((state) => state.closePosition)
  const cancelPending = useTerminalBook((state) => state.cancelPending)
  const closeAll = useTerminalBook((state) => state.closeAll)
  const cancelAll = useTerminalBook((state) => state.cancelAll)
  const updateProtection = useTerminalBook((state) => state.updateProtection)
  const closing = useTerminalBook((state) => state.closing)
  const cancelling = useTerminalBook((state) => state.cancelling)
  const selectedPositionId = useTerminalBook((state) => state.selectedPositionId)
  const selectPosition = useTerminalBook((state) => state.selectPosition)
  const setProtectionDraft = useTerminalBook((state) => state.setProtectionDraft)
  const timeZone = useTimezoneStore((state) => state.timeZone)
  const [closeError, setCloseError] = useState<string | null>(null)
  const [bulkBusy, setBulkBusy] = useState<'close' | 'cancel' | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [slDraft, setSlDraft] = useState('')
  const [tpDraft, setTpDraft] = useState('')
  const [savingProtection, setSavingProtection] = useState(false)
  const [flashId, setFlashId] = useState<string | null>(null)

  async function close(id: string) {
    setCloseError(null)
    const result = await closePosition(id)
    if (!result.ok) setCloseError(result.error)
  }

  async function cancel(id: string) {
    setCloseError(null)
    const result = await cancelPending(id)
    if (!result.ok) setCloseError(result.error)
  }

  function startEdit(positionId: string, stopLoss: number | null, takeProfit: number | null) {
    setCloseError(null)
    setEditingId(positionId)
    setSlDraft(stopLoss == null ? '' : String(stopLoss))
    setTpDraft(takeProfit == null ? '' : String(takeProfit))
  }

  function cancelEdit() {
    setEditingId(null)
    setSlDraft('')
    setTpDraft('')
  }

  async function saveProtection(positionId: string) {
    const stopLoss = slDraft.trim() === '' ? null : Number(slDraft)
    const takeProfit = tpDraft.trim() === '' ? null : Number(tpDraft)
    if (
      (stopLoss != null && (!Number.isFinite(stopLoss) || stopLoss <= 0)) ||
      (takeProfit != null && (!Number.isFinite(takeProfit) || takeProfit <= 0))
    ) {
      setCloseError('SL and TP must be positive prices or empty.')
      return
    }

    setSavingProtection(true)
    setCloseError(null)
    try {
      const result = await updateProtection(positionId, { stopLoss, takeProfit })
      if (!result.ok) {
        setCloseError(result.error)
        return
      }
      cancelEdit()
    } finally {
      setSavingProtection(false)
    }
  }

  async function handleCloseAll() {
    if (!positions.length || !window.confirm(`Close all ${positions.length} open position${positions.length === 1 ? '' : 's'} at market?`)) return
    setBulkBusy('close')
    setCloseError(null)
    try {
      const result = await closeAll()
      if (!result.ok) setCloseError(result.error)
    } finally {
      setBulkBusy(null)
    }
  }

  // A draft belongs to the position being edited; only selecting a *different*
  // row cancels it. Losing the selection (null) must not discard typed values.
  useEffect(() => {
    if (editingId === null) return
    if (selectedPositionId === null || selectedPositionId === editingId) return
    setEditingId(null)
    setProtectionDraft(null)
  }, [selectedPositionId, editingId, setProtectionDraft])

  // The chart previews whatever is typed here; clearing the edit removes the preview.
  useEffect(() => {
    if (!editingId) {
      setProtectionDraft(null)
      return
    }
    setProtectionDraft({ positionId: editingId, stopLoss: slDraft, takeProfit: tpDraft })
  }, [editingId, slDraft, tpDraft, setProtectionDraft])

  useEffect(() => () => setProtectionDraft(null), [setProtectionDraft])

  // Notification deep-links flash the selected row for two seconds.
  useEffect(() => {
    if (!selectedPositionId) return
    const timer = setTimeout(() => setFlashId(selectedPositionId), 0)
    const clearTimer = setTimeout(() => setFlashId(null), 2000)
    return () => {
      clearTimeout(timer)
      clearTimeout(clearTimer)
    }
  }, [selectedPositionId])

  async function handleCancelAll() {
    if (!pending.length || !window.confirm(`Cancel all ${pending.length} working order${pending.length === 1 ? '' : 's'}?`)) return
    setBulkBusy('cancel')
    setCloseError(null)
    try {
      const result = await cancelAll()
      if (!result.ok) setCloseError(result.error)
    } finally {
      setBulkBusy(null)
    }
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      <Tabs defaultValue="positions">
        <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2">
          <TabsList>
            <TabsTrigger value="positions">Open positions</TabsTrigger>
            <TabsTrigger value="history">Trade history</TabsTrigger>
            <TabsTrigger value="rules">Rules monitor</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-1.5">
            <p className="hidden font-mono text-[10px] uppercase tracking-widest text-muted-foreground sm:block">
              {positions.length} open · {pending.length} working
            </p>
            <Button
              size="sm"
              variant="outline"
              className="h-6 gap-1 px-2 text-[10px]"
              disabled={positions.length === 0 || bulkBusy !== null}
              onClick={() => void handleCloseAll()}
            >
              {bulkBusy === 'close' ? <Loader2 className="size-3 animate-spin" /> : null}
              Close all
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 gap-1 px-2 text-[10px]"
              disabled={pending.length === 0 || bulkBusy !== null}
              onClick={() => void handleCancelAll()}
            >
              {bulkBusy === 'cancel' ? <Loader2 className="size-3 animate-spin" /> : null}
              Cancel all
            </Button>
          </div>
        </div>

        <TabsContent value="positions" className="p-0">
          {closeError ? (
            <p role="alert" className="border-b border-border px-4 py-2 font-mono text-[11px] text-danger">
              {closeError}
            </p>
          ) : null}
          {positions.length === 0 && pending.length === 0 ? (
            <Empty message="No open positions. Use the ticket on the right to send a market or limit order." />
          ) : (
            <div className="max-h-[clamp(180px,32dvh,420px)] overflow-y-auto">
            <Table id="positions-table">
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Symbol</TableHead>
                  <TableHead className="min-w-[96px] whitespace-nowrap font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Time</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Side</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Lots</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Entry</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Mark</TableHead>
                  <TableHead className={cn('font-mono text-[10px] uppercase tracking-widest', LEVEL_CLASS.sl.text)}>SL</TableHead>
                  <TableHead className={cn('font-mono text-[10px] uppercase tracking-widest', LEVEL_CLASS.tp.text)}>TP</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Floating P&amp;L</TableHead>
                  <TableHead className="w-16" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {pending.map((order) => (
                  <TableRow key={order.id} className="font-mono text-xs">
                    <TableCell>{getSymbol(order.symbol).displayName}</TableCell>
                    <TableCell className="min-w-[96px] whitespace-nowrap text-muted-foreground">{formatStamp(order.createdAt, timeZone)}</TableCell>
                    <TableCell>
                      <SideBadge side={order.side} />
                    </TableCell>
                    <TableCell className="tabular-nums">{order.sizeLots.toFixed(2)}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {order.type === 'STOP'
                        ? `Stop ${formatPrice(order.symbol, order.stopPrice ?? order.limitPrice)}`
                        : order.type === 'STOP_LIMIT'
                          ? `${order.triggeredAt ? 'Triggered' : 'Stop'} ${formatPrice(order.symbol, order.stopPrice ?? order.limitPrice)} / ${formatPrice(order.symbol, order.limitPrice)}`
                          : `Limit ${formatPrice(order.symbol, order.limitPrice)}`}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{order.triggeredAt ? 'Triggered' : 'Working'}</TableCell>
                    <TableCell
                      className={cn(
                        'tabular-nums',
                        order.stopLoss == null ? 'text-muted-foreground' : LEVEL_CLASS.sl.text,
                      )}
                      aria-label={`Stop loss ${order.stopLoss == null ? 'none' : formatPrice(order.symbol, order.stopLoss)}`}
                    >
                      {order.stopLoss == null ? '—' : formatPrice(order.symbol, order.stopLoss)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'tabular-nums',
                        order.takeProfit == null ? 'text-muted-foreground' : LEVEL_CLASS.tp.text,
                      )}
                      aria-label={`Take profit ${order.takeProfit == null ? 'none' : formatPrice(order.symbol, order.takeProfit)}`}
                    >
                      {order.takeProfit == null ? '—' : formatPrice(order.symbol, order.takeProfit)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">Pending</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Cancel ${order.symbol} pending order`}
                        disabled={Boolean(cancelling[order.id])}
                        onClick={() => void cancel(order.id)}
                      >
                        {cancelling[order.id] ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {positions.map((position) => (
                  <TableRow
                    key={position.id}
                    className={cn(
                      'font-mono text-xs',
                      selectedPositionId === position.id && 'bg-primary/5 border-l-2 border-primary',
                      flashId === position.id && 'ring-2 ring-primary',
                    )}
                    aria-selected={selectedPositionId === position.id}
                    onClick={() => {
                      if (editingId === position.id) return
                      selectPosition(selectedPositionId === position.id ? null : position.id)
                    }}
                  >
                    <TableCell>{getSymbol(position.symbol).displayName}</TableCell>
                    <TableCell className="min-w-[96px] whitespace-nowrap text-muted-foreground">{formatStamp(position.openedAt, timeZone)}</TableCell>
                    <TableCell>
                      <SideBadge side={position.side} />
                    </TableCell>
                    <TableCell className="tabular-nums">{position.sizeLots.toFixed(2)}</TableCell>
                    <TableCell className="tabular-nums">{formatPrice(position.symbol, position.entryPrice)}</TableCell>
                    <TableCell className="tabular-nums">{formatPrice(position.symbol, position.currentPrice)}</TableCell>
                    <TableCell className="tabular-nums">
                      {editingId === position.id ? (
                        <input
                          inputMode="decimal"
                          value={slDraft}
                          onChange={(event) => setSlDraft(event.target.value)}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              event.stopPropagation()
                              cancelEdit()
                            } else if (event.key === 'Enter') {
                              event.preventDefault()
                              void saveProtection(position.id)
                            }
                          }}
                          placeholder="None"
                          aria-label="Stop loss"
                          className={tableInputClass}
                        />
                      ) : position.stopLoss == null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className={LEVEL_CLASS.sl.text}>{formatPrice(position.symbol, position.stopLoss)}</span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {editingId === position.id ? (
                        <input
                          inputMode="decimal"
                          value={tpDraft}
                          onChange={(event) => setTpDraft(event.target.value)}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              event.stopPropagation()
                              cancelEdit()
                            } else if (event.key === 'Enter') {
                              event.preventDefault()
                              void saveProtection(position.id)
                            }
                          }}
                          placeholder="None"
                          aria-label="Take profit"
                          className={tableInputClass}
                        />
                      ) : position.takeProfit == null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className={LEVEL_CLASS.tp.text}>{formatPrice(position.symbol, position.takeProfit)}</span>
                      )}
                    </TableCell>
                    <TableCell className={cn('tabular-nums font-medium', position.floatingPnl >= 0 ? 'text-primary' : 'text-danger')}>
                      {formatUsd(position.floatingPnl, { signed: true })}
                    </TableCell>
                    <TableCell>
                      {editingId === position.id ? (
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Save SL/TP for ${position.symbol}`}
                            disabled={savingProtection}
                            onClick={() => void saveProtection(position.id)}
                          >
                            {savingProtection ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5 text-primary" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label="Cancel SL/TP edit"
                            disabled={savingProtection}
                            onClick={cancelEdit}
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Edit SL/TP for ${position.symbol}`}
                            onClick={(event) => {
                              event.stopPropagation()
                              selectPosition(position.id)
                              startEdit(position.id, position.stopLoss, position.takeProfit)
                            }}
                          >
                            <Pencil className="size-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Close ${position.symbol} position`}
                            disabled={Boolean(closing[position.id])}
                            onClick={(event) => {
                              event.stopPropagation()
                              void close(position.id)
                            }}
                          >
                            {closing[position.id] ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="p-0">
          {history.length === 0 ? (
            <Empty message="Closed trades will appear here with realized P&L and the close reason." />
          ) : (
            <div className="max-h-[clamp(180px,32dvh,420px)] overflow-y-auto">
            <Table className="table-fixed">
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[112px] whitespace-nowrap font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Closed</TableHead>
                  <TableHead className="w-[84px] whitespace-nowrap font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Symbol</TableHead>
                  <TableHead className="w-[56px] font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Side</TableHead>
                  <TableHead className="w-[56px] font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Lots</TableHead>
                  <TableHead className="w-[88px] font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Entry</TableHead>
                  <TableHead className="w-[88px] font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Exit</TableHead>
                  <TableHead className="w-[96px] font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Realized P&amp;L</TableHead>
                  <TableHead className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((trade) => (
                  <TableRow key={trade.id} className="font-mono text-xs">
                    <TableCell className="overflow-hidden whitespace-nowrap text-muted-foreground">
                      {formatCompactStamp(trade.closedAt, timeZone)}
                    </TableCell>
                    <TableCell className="overflow-hidden whitespace-nowrap">{getSymbol(trade.symbol).displayName}</TableCell>
                    <TableCell className="overflow-hidden">
                      <SideBadge side={trade.side} />
                    </TableCell>
                    <TableCell className="overflow-hidden tabular-nums">{trade.sizeLots.toFixed(2)}</TableCell>
                    <TableCell className="overflow-hidden tabular-nums">{formatPrice(trade.symbol, trade.entryPrice)}</TableCell>
                    <TableCell className="overflow-hidden tabular-nums">{formatPrice(trade.symbol, trade.exitPrice)}</TableCell>
                    <TableCell className={cn('overflow-hidden tabular-nums font-medium', trade.pnl >= 0 ? 'text-primary' : 'text-danger')}>
                      {formatUsd(trade.pnl, { signed: true })}
                    </TableCell>
                    <TableCell className="truncate">{CLOSE_LABEL[trade.closeReason]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="rules" className="p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <RuleGauge
              title={`Daily loss vs ${formatPct(snapshot.dailyLossLimitPct * 100)} of day-start equity`}
              used={snapshot.dailyLossUsed}
              limit={snapshot.dailyLossLimitUsd}
              ratio={snapshot.dailyUsedRatio}
              caption={`Buffer remaining ${formatUsd(snapshot.dailyBufferUsd)}`}
            />
            <RuleGauge
              title={`Trailing drawdown vs ${formatPct(snapshot.trailingDrawdownLimitPct * 100)} below peak`}
              used={snapshot.trailingDrawdownUsed}
              limit={snapshot.trailingDrawdownLimitUsd}
              ratio={snapshot.trailingUsedRatio}
              caption={`Peak ${formatUsd(snapshot.peakEquity)} · floor ${formatUsd(snapshot.trailingFloor)}`}
            />
          </div>
        </TabsContent>
      </Tabs>
    </section>
  )
}

const tableInputClass =
  'h-7 w-24 rounded border border-input bg-background/80 px-1.5 font-mono text-[11px] text-foreground outline-none focus-visible:border-ring'

function SideBadge({ side }: { side: OrderSide }) {
  return (
    <span
      className={cn(
        'inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
        side === 'BUY' ? 'border-primary/30 bg-primary/10 text-primary' : 'border-danger/30 bg-danger/10 text-danger',
      )}
    >
      {side}
    </span>
  )
}

function Empty({ message }: { message: string }) {
  return <p className="px-4 py-8 text-center text-sm text-muted-foreground">{message}</p>
}

function RuleGauge({
  title,
  used,
  limit,
  ratio,
  caption,
}: {
  title: string
  used: number
  limit: number
  ratio: number
  caption: string
}) {
  const clamped = Math.max(0, Math.min(1, ratio))
  const color = clamped >= 0.8 ? 'var(--danger)' : clamped >= 0.5 ? 'var(--warning)' : 'var(--primary)'
  const radius = 54
  const len = Math.PI * radius
  const offset = len * (1 - clamped)
  const pulse = clamped >= 0.9
  return (
    <article className="rounded-lg border border-border bg-background/50 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        {pulse ? (
          <span
            className="size-2 rounded-full bg-danger animate-pulse motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          <span className="size-2 rounded-full bg-muted" aria-hidden="true" />
        )}
      </div>
      <div className="mt-2 flex justify-center">
        <svg
          viewBox="0 0 120 70"
          className="h-24 w-full max-w-[220px]"
          role="meter"
          aria-valuenow={Math.round(clamped * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={title}
        >
          <path
            d="M 6 60 A 54 54 0 0 1 114 60"
            fill="none"
            stroke="var(--secondary)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 6 60 A 54 54 0 0 1 114 60"
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={len}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-500"
          />
          <text x="60" y="46" textAnchor="middle" className="fill-foreground text-2xl font-semibold" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {Math.round(clamped * 100)}%
          </text>
          <text x="60" y="58" textAnchor="middle" className="fill-muted-foreground text-[10px] uppercase tracking-widest">
            used
          </text>
        </svg>
      </div>
      <p className="mt-2 font-mono text-xs text-muted-foreground">
        {formatUsd(used)} / {formatUsd(limit)} · {caption}
      </p>
    </article>
  )
}

function formatStamp(value: Date, timeZone: string) {
  return new Date(value).toLocaleString('en-GB', {
    timeZone,
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** History has a narrow fixed column; the middle dot saves 2-3px over the comma. */
function formatCompactStamp(value: Date, timeZone: string) {
  return formatStamp(value, timeZone).replace(', ', ' · ')
}
