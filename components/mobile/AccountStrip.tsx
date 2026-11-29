'use client'

import { RiskRail } from '@/components/mobile/RiskRail'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatMoney } from '@/lib/mobile/format'
import { useMobileBook } from '@/lib/mobile/useMobileBook'

export function AccountStrip() {
  const { metrics } = useMobileBook()

  return (
    <section className="border-b border-border bg-card px-4 py-2">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{MOBILE_COPY.quotes.equity}</span>
          <span className="font-mono text-lg font-semibold tabular-nums">{formatMoney(metrics.equity)}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[11px] text-muted-foreground">{MOBILE_COPY.quotes.freeMargin}</span>
          <span className="font-mono text-sm tabular-nums">{formatMoney(metrics.freeMargin)}</span>
        </div>
      </div>
      <div className="mt-2">
        <RiskRail metrics={metrics} />
      </div>
    </section>
  )
}
