'use client'

import { useRouter } from 'next/navigation'
import { Layers, Plus, SlidersHorizontal, XCircle } from 'lucide-react'

import { Sheet, SheetContent, SheetOverlay } from '@/components/ui/sheet'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatLots, formatMoney, formatPrice } from '@/lib/mobile/format'
import type { Position } from '@/lib/types/terminal'

export function PositionActionsSheet({
  position,
  onClose,
  onCloseRequested,
  onGroupOperations,
}: {
  position: Position | null
  onClose: () => void
  onCloseRequested: (position: Position) => void
  onGroupOperations: () => void
}) {
  const router = useRouter()

  function navigate(intent: 'modify' | 'new', target: Position) {
    const url = intent === 'modify'
      ? `/m/chart/${encodeURIComponent(target.symbol)}?positionId=${encodeURIComponent(target.id)}&intent=modify`
      : `/m/chart/${encodeURIComponent(target.symbol)}?intent=new`
    onClose()
    router.push(url)
  }

  const sell = position?.side === 'SELL'

  return (
    <Sheet open={position != null} onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetOverlay className="bg-[#02040a]/75 backdrop-blur-sm" />
      <SheetContent side="bottom" className="flex max-h-[82dvh] flex-col rounded-t-[22px] border-t border-[#223052] bg-[#0b1122] text-foreground">
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#223052]" />
        <h2 className="m-eyebrow px-4 pb-3 pt-4">{MOBILE_COPY.trade.actionsTitle}</h2>
        {position && (
          <>
            <div className="space-y-2 px-4 pb-4">
              <div className="flex items-center gap-2">
                <span className="m-num text-lg font-semibold text-[#f4f7ff]">{position.symbol}</span>
                <span className={`m-num rounded-md px-1.5 py-0.5 text-[10px] font-bold ${sell ? 'bg-[#fb7185]/12 text-[#fb7185]' : 'bg-[#2fd8a4]/12 text-[#2fd8a4]'}`}>
                  {position.side} {formatLots(position.sizeLots)}
                </span>
              </div>
              <p className="m-num text-[11px] text-[#8fa3c4]">
                {formatPrice(position.symbol, position.entryPrice)} → {formatPrice(position.symbol, position.currentPrice)}
              </p>
              <p className={`m-num text-[20px] font-semibold ${position.floatingPnl >= 0 ? 'text-[#2fd8a4]' : 'text-[#fb7185]'}`}>
                {position.floatingPnl >= 0 ? '+' : ''}{formatMoney(position.floatingPnl)}
              </p>
              <dl className="m-num grid grid-cols-2 gap-y-1.5 pt-1 text-[10px] text-[#8fa3c4]">
                <dt>ID</dt><dd className="truncate text-right text-[#e7edff]">{position.id}</dd>
                <dt>{MOBILE_COPY.trade.opened}</dt><dd className="text-right text-[#e7edff]">{position.openedAt.toLocaleString()}</dd>
                <dt>{MOBILE_COPY.trade.sl}</dt><dd className="text-right text-[#e7edff]">{position.stopLoss == null ? '—' : formatPrice(position.symbol, position.stopLoss)}</dd>
                <dt>{MOBILE_COPY.trade.tp}</dt><dd className="text-right text-[#e7edff]">{position.takeProfit == null ? '—' : formatPrice(position.symbol, position.takeProfit)}</dd>
                <dt>{MOBILE_COPY.trade.swap}</dt><dd className="text-right text-[#e7edff]">—</dd>
              </dl>
            </div>
            <div className="space-y-2 overflow-y-auto border-t border-[#223052] px-4 py-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
              <button type="button" onClick={() => { onCloseRequested(position); onClose() }} className="flex min-h-12 w-full items-center gap-3 rounded-[11px] border border-[#fb7185]/40 px-3 text-sm font-semibold text-[#fb7185]">
                <XCircle aria-hidden className="h-4 w-4" />{MOBILE_COPY.trade.closePosition}
              </button>
              <button type="button" onClick={() => navigate('modify', position)} className="flex min-h-12 w-full items-center gap-3 rounded-[11px] border border-[#223052] px-3 text-sm text-[#e7edff]">
                <SlidersHorizontal aria-hidden className="h-4 w-4 text-[#7fb0ff]" />{MOBILE_COPY.trade.modifyPosition}
              </button>
              <button type="button" onClick={() => navigate('new', position)} className="flex min-h-12 w-full items-center gap-3 rounded-[11px] border border-[#223052] px-3 text-sm text-[#e7edff]">
                <Plus aria-hidden className="h-4 w-4 text-[#7fb0ff]" />{MOBILE_COPY.trade.newOrder}
              </button>
              <button type="button" onClick={() => { onClose(); onGroupOperations() }} className="flex min-h-12 w-full items-center gap-3 rounded-[11px] border border-[#223052] px-3 text-sm text-[#e7edff]">
                <Layers aria-hidden className="h-4 w-4 text-[#7fb0ff]" />{MOBILE_COPY.trade.groupOperations}
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
