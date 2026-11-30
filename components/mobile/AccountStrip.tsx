'use client'

import { Activity, ShieldCheck } from 'lucide-react'

import { RiskRail } from '@/components/mobile/RiskRail'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { formatMoney } from '@/lib/mobile/format'
import { useMobileBook } from '@/lib/mobile/useMobileBook'

export function AccountStrip() {
  const { metrics, account } = useMobileBook()
  const floating = metrics.floatingPnl
  const up = floating >= 0

  return (
    <section className="m-hero">
      <div className="relative z-[1] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="m-eyebrow">{MOBILE_COPY.quotes.equity}</span>
            <span className="m-badge">
              <ShieldCheck aria-hidden className="h-3 w-3" />
              {account?.status ?? 'ACTIVE'}
            </span>
          </div>
          <p className="m-hero-value mt-1.5">{formatMoney(metrics.equity)}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className={`m-change-pill ${up ? 'up' : 'down'}`}>
              {up ? '+' : ''}{formatMoney(floating)}
            </span>
            <span className="m-num text-[11px] text-[#8fa3c4]">
              {MOBILE_COPY.quotes.freeMargin} {formatMoney(metrics.freeMargin)}
            </span>
          </div>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#223052] bg-[#0b1122]/70 text-[#55d6e8]">
          <Activity aria-hidden className="h-4 w-4" strokeWidth={1.8} />
        </div>
      </div>

      <div className="relative z-[1] mt-3.5 border-t border-[#223052]/70 pt-3">
        <RiskRail metrics={metrics} />
      </div>
    </section>
  )
}
