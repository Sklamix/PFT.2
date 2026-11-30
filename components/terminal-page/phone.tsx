import { DEMO, POSITIONS, money, signedMoney } from './demo-data'
import { TerminalChart } from './chart'

const ROWS = [
  ['Equity', money(DEMO.equity)],
  ['Open P&L', signedMoney(DEMO.openPnl)],
  ['Daily buffer left', money(DEMO.dailyLeft)],
  ['Margin used', money(DEMO.marginUsed)],
  ['Free margin', money(DEMO.freeMargin)],
  ['Next payout', DEMO.nextPayout],
] as const

function PhoneTabBar({ active }: { active: 'quotes' | 'positions' }) {
  const tabs = ['Quotes', 'Chart', 'Positions', 'More'] as const
  return (
    <div className="mt-4 grid grid-cols-4 border-t border-white/10 pt-3">
      {tabs.map((tab) => {
        const isActive = tab.toLowerCase() === active
        return (
          <span
            key={tab}
            className={`text-center font-mono text-[9px] uppercase tracking-wider ${isActive ? 'text-highlight' : 'text-slate-400'}`}
          >
            {tab}
          </span>
        )
      })}
    </div>
  )
}

/** Static product screenshot — no live state, no store subscription. */
export function Phone({ variant, chartId }: { variant: 'quotes' | 'positions'; chartId: string }) {
  return (
    <div className="w-full max-w-[310px] rounded-[38px] border border-white/10 bg-[#070b16] p-2 shadow-[0_50px_120px_-50px_rgba(67,136,255,0.8)]">
      <div className="rounded-[30px] border border-white/[0.06] bg-[#0b1220] px-4 pb-4 pt-3">
        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span className="font-mono">9:41</span>
          <span aria-hidden="true" className="flex gap-1">
            <span className="size-1.5 rounded-full bg-slate-500" />
            <span className="size-1.5 rounded-full bg-slate-500" />
            <span className="size-1.5 rounded-full bg-slate-500" />
          </span>
        </div>

        {variant === 'quotes' ? (
          <>
            <div className="mt-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-white">PFT Terminal</p>
                <p className="mt-0.5 font-mono text-[9px] text-slate-400">
                  {DEMO.accountId} · $25,000 Funded
                </p>
              </div>
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-slate-300">
                Preview
              </span>
            </div>
            <p className="mt-3 font-mono text-[34px] font-semibold leading-none tracking-tight text-white">{DEMO.bid}</p>
            <p className="mt-1 font-mono text-xs text-emerald-300">{DEMO.change24h}</p>
            <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.06] bg-black/20">
              <TerminalChart id={chartId} className="h-28 w-full" />
            </div>
            <dl className="mt-3 flex flex-col gap-1.5">
              {ROWS.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 text-[11px]">
                  <dt className="text-slate-400">{label}</dt>
                  <dd className="font-mono tabular-nums text-slate-200">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 py-2 text-center font-mono text-[10px] font-semibold text-rose-300">
                SELL {DEMO.bid}
              </span>
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-2 text-center font-mono text-[10px] font-semibold text-emerald-300">
                BUY {DEMO.ask}
              </span>
            </div>
            <PhoneTabBar active="quotes" />
          </>
        ) : (
          <>
            <div className="mt-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-white">Positions</p>
                <p className="mt-0.5 font-mono text-[9px] text-slate-400">Open P&L {signedMoney(DEMO.openPnl)}</p>
              </div>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-primary">
                3 open
              </span>
            </div>
            <ul className="mt-3 flex flex-col gap-2">
              {POSITIONS.map((position) => (
                <li key={position.symbol} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-white">{position.symbol}</span>
                    <span className={`font-mono text-[11px] ${position.positive ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {position.pnl}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[9px] text-slate-400">
                    {position.side} · {position.lots} lots · {position.current}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.06] bg-black/20">
              <TerminalChart id={chartId} className="h-20 w-full" />
            </div>
            <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3">
              <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-amber-300">
                <span>Daily buffer</span>
                <span>{money(DEMO.dailyUsed)} used</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="img" aria-label="Daily loss buffer 75 percent remaining">
                <div className="h-full w-3/4 rounded-full bg-amber-400" />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                ['Realised', signedMoney(DEMO.closedPnl)],
                ['Trades', '6'],
                ['Win rate', DEMO.winRate],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-white/[0.07] px-2 py-2 text-center">
                  <span className="block font-mono text-[10px] text-slate-200">{value}</span>
                  <span className="mt-0.5 block text-[8px] uppercase tracking-wider text-slate-400">{label}</span>
                </div>
              ))}
            </div>
            <PhoneTabBar active="positions" />
          </>
        )}
      </div>
    </div>
  )
}
