import { LayoutDashboard, LineChart, Settings, ShieldCheck, Wallet } from 'lucide-react'
import { SectionHeading } from '@/components/section-heading'
import { PayoutCountdown } from '@/components/payout-countdown'
import { TerminalChart } from './chart'
import { DEMO, POSITIONS, money, signedMoney } from './demo-data'

const SIDEBAR = [
  { label: 'Overview', icon: LayoutDashboard, active: true },
  { label: 'Analytics', icon: LineChart, active: false },
  { label: 'Payouts', icon: Wallet, active: false },
  { label: 'Certificates', icon: ShieldCheck, active: false },
  { label: 'Settings', icon: Settings, active: false },
] as const

const QUOTES = [
  ['Bid', DEMO.bid],
  ['Ask', DEMO.ask],
  ['Spread', DEMO.spread],
  ['24h', DEMO.change24h],
  ['Equity', money(DEMO.equity)],
  ['Open P&L', signedMoney(DEMO.openPnl)],
] as const

function WindowBar() {
  return (
    <div className="flex items-center gap-3 border-b border-white/10 bg-black/30 px-4 py-3">
      <span className="flex gap-1.5" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-rose-500/80" />
        <span className="size-2.5 rounded-full bg-amber-400/80" />
        <span className="size-2.5 rounded-full bg-cyan-400/80" />
      </span>
      <p className="min-w-0 flex-1 truncate text-center font-mono text-[10px] text-slate-500">
        portal.professionalfundedtrader.com/m/trade?account={DEMO.accountId}
      </p>
      <span className="w-12" aria-hidden="true" />
    </div>
  )
}

export function WorkspaceSection() {
  const bufferPct = Math.round((DEMO.dailyLeft / DEMO.dailyLimit) * 100)

  return (
    <section id="workspace" aria-labelledby="workspace-heading" className="relative overflow-hidden border-b border-white/5 py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(85,214,232,0.10),transparent_55%)]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <SectionHeading
          id="workspace-heading"
          align="left"
          eyebrow="The workspace"
          title="Everything on one screen. Nothing you have to close."
          description="Chart, ticket, positions, risk and the payout clock share one layout, so a trade never costs you four tabs. This is a screenshot of the real interface."
        />

        <div className="home-card cosmic-card mt-12 overflow-hidden rounded-[1.75rem] shadow-[0_60px_160px_-70px_rgba(59,130,246,0.75)]">
          <WindowBar />
          <div className="grid lg:grid-cols-[190px_minmax(0,1fr)_300px]">
            <nav aria-label="Terminal preview" className="hidden border-r border-white/[0.07] bg-black/20 p-3 lg:block">
              <ul className="flex flex-col gap-1">
                {SIDEBAR.map(({ label, icon: Icon, active }) => (
                  <li key={label}>
                    <span
                      className={
                        active
                          ? 'flex items-center gap-2.5 rounded-xl border border-primary/20 bg-primary/10 px-3 py-2 text-xs font-medium text-white'
                          : 'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-slate-500'
                      }
                    >
                      <Icon className="size-4 text-primary" aria-hidden="true" />
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="min-w-0 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">{DEMO.plan}</p>
                  <p className="mt-1 text-base font-semibold text-white">Account {DEMO.accountId}</p>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                  {DEMO.status}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {QUOTES.map(([label, value]) => (
                  <div key={label} className="min-w-0 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-2">
                    <dt className="text-[9px] uppercase tracking-wider text-slate-500">{label}</dt>
                    <dd className="mt-1 truncate font-mono text-[11px] tabular-nums text-slate-100">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.07] bg-black/25">
                <TerminalChart id="workspace-chart" className="h-48 w-full sm:h-56" />
              </div>

              <div className="mt-4 rounded-xl border border-white/[0.07]">
                <p className="border-b border-white/[0.07] px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Positions
                </p>
                <div className="max-h-52 overflow-auto">
                  <table className="w-full min-w-[520px] text-left font-mono text-[11px]">
                    <thead className="sticky top-0 bg-[#0b1220] text-[9px] uppercase tracking-wider text-slate-500">
                      <tr>
                        {['Symbol', 'Side', 'Lots', 'Entry', 'Current', 'P&L'].map((head) => (
                          <th key={head} className="px-3 py-2 font-normal">{head}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {POSITIONS.map((position) => (
                        <tr key={position.symbol} className="border-t border-white/[0.05]">
                          <td className="px-3 py-2 text-slate-100">{position.symbol}</td>
                          <td className="px-3 py-2 text-slate-400">{position.side}</td>
                          <td className="px-3 py-2 text-slate-400">{position.lots}</td>
                          <td className="px-3 py-2 text-slate-400">{position.entry}</td>
                          <td className="px-3 py-2 text-slate-400">{position.current}</td>
                          <td className={`px-3 py-2 ${position.positive ? 'text-emerald-300' : 'text-rose-300'}`}>{position.pnl}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <aside aria-label="Order ticket preview" className="hidden shrink-0 flex-col gap-3 border-l border-white/[0.07] bg-black/20 p-4 lg:flex">
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Order ticket</p>
              <div className="grid grid-cols-2 gap-2">
                <span className="rounded-lg border border-danger/30 bg-danger/10 py-2 text-center font-mono text-[10px] text-danger">SELL {DEMO.bid}</span>
                <span className="rounded-lg border border-primary/30 bg-primary/10 py-2 text-center font-mono text-[10px] text-primary">BUY {DEMO.ask}</span>
              </div>
              {[
                ['Volume', `${DEMO.volume} lots`],
                ['Stop loss', DEMO.stopLoss],
                ['Take profit', DEMO.takeProfit],
                ['Risk', DEMO.risk],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between rounded-lg border border-white/[0.07] px-3 py-2 text-[11px]">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-mono tabular-nums text-slate-100">{value}</span>
                </div>
              ))}
              <span className="rounded-lg bg-primary py-2.5 text-center font-mono text-[11px] font-semibold text-primary-foreground">
                Place order
              </span>
              <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3">
                <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-amber-300">
                  <span>Daily loss buffer</span>
                  <span>{bufferPct}% left</span>
                </div>
                <p className="mt-2 font-mono text-lg font-semibold text-white">{money(DEMO.dailyLeft)}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="img" aria-label="Daily loss buffer 75 percent remaining">
                  <div className="h-full w-3/4 rounded-full bg-amber-400" />
                </div>
                <p className="mt-2 text-[9px] text-slate-500">{money(DEMO.dailyUsed)} used of {money(DEMO.dailyLimit)}</p>
              </div>
              <div className="rounded-xl border border-white/[0.07] p-3">
                <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">Next payout</p>
                <div className="mt-2">
                  <PayoutCountdown />
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
  )
}
