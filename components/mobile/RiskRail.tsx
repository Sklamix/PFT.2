'use client'

import type { TerminalAccountSnapshot } from '@/lib/stores/useTerminalBook'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatMoney } from '@/lib/mobile/format'

function Gauge({ label, ratio, caption }: { label: string; ratio: number; caption: string }) {
  const percent = Math.max(0, Math.min(100, (Number.isFinite(ratio) ? ratio : 0) * 100))
  const hot = percent >= 70

  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="m-eyebrow truncate">{label}</span>
        <span className={`m-num text-[11px] font-semibold ${hot ? 'text-[#fb7185]' : 'text-[#e7edff]'}`}>
          {percent.toFixed(0)}%
        </span>
      </div>
      <div
        className="m-meter-track"
        role="meter"
        aria-label={label}
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={`m-meter-fill ${hot ? 'is-hot' : ''}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="m-num mt-1.5 truncate text-[10px] text-[#8fa3c4]">{caption}</p>
    </div>
  )
}

/** Compact version of the web terminal's Rules monitor. Values come from the book snapshot. */
export function RiskRail({ metrics }: { metrics: TerminalAccountSnapshot }) {
  return (
    <div className="flex gap-5" aria-label={MOBILE_COPY.more.riskRules}>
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
