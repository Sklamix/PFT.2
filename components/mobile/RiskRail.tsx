'use client'

import type { TerminalAccountSnapshot } from '@/lib/stores/useTerminalBook'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatMoney } from '@/lib/mobile/format'

function Gauge({ label, ratio, caption }: { label: string; ratio: number; caption: string }) {
  const percent = Math.max(0, Math.min(100, (Number.isFinite(ratio) ? ratio : 0) * 100))
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[11px]">
        <span className="truncate text-muted-foreground">{label}</span>
        <span className={`font-mono tabular-nums ${percent >= 100 ? 'text-[#f43f5e]' : 'text-foreground'}`}>
          {percent.toFixed(0)}%
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full border border-border bg-background">
        <div
          className={`h-full rounded-full ${percent >= 100 ? 'bg-[#f43f5e]' : 'bg-primary'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1 truncate text-[11px] text-muted-foreground">{caption}</p>
    </div>
  )
}

/** Compact version of the web terminal's Rules monitor. Values come from the book snapshot. */
export function RiskRail({ metrics }: { metrics: TerminalAccountSnapshot }) {
  return (
    <div className="flex gap-3" aria-label={MOBILE_COPY.more.riskRules}>
      <Gauge
        label={MOBILE_COPY.more.dailyLossLimit}
        ratio={metrics.dailyUsedRatio}
        caption={`${MOBILE_COPY.quotes.ddBuffer} ${formatMoney(metrics.dailyBufferUsd)}`}
      />
      <Gauge
        label={MOBILE_COPY.more.trailingDrawdown}
        ratio={metrics.trailingUsedRatio}
        caption={`${MOBILE_COPY.trade.trailing} ${formatMoney(metrics.trailingFloor)}`}
      />
    </div>
  )
}
