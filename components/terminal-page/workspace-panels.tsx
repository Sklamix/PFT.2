import { Award } from 'lucide-react'
import { PayoutCountdown } from '@/components/payout-countdown'
import { TerminalChart } from './chart'
import { DEMO, POSITIONS, money, signedMoney } from './demo-data'

const QUOTES = [
  ['Bid', DEMO.bid],
  ['Ask', DEMO.ask],
  ['Spread', DEMO.spread],
  ['24h', DEMO.change24h],
  ['Equity', money(DEMO.equity)],
  ['Open P&L', signedMoney(DEMO.openPnl)],
] as const

function PanelHeading({ title, note }: { title: string; note: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">{DEMO.plan}</p>
        <p className="mt-1 text-base font-semibold text-white">{title}</p>
      </div>
      <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
        {note}
      </span>
    </div>
  )
}

export function OverviewPanel() {
  return (
    <div>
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
        <div className="max-h-52 w-full max-w-full overflow-auto">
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
  )
}

const ACCOUNTS = [
  {
    key: 'funded',
    name: 'Funded',
    plan: DEMO.plan,
    phase: DEMO.status,
    equity: DEMO.equity,
    drawdownUsed: DEMO.dailyUsed,
    drawdownLimit: DEMO.dailyLimit,
    drawdownLeft: DEMO.dailyLeft,
  },
  {
    key: 'evaluation',
    name: 'Evaluation',
    plan: DEMO.evaluationPlan,
    phase: DEMO.evaluationPhase,
    equity: DEMO.evaluationEquity,
    drawdownUsed: DEMO.evaluationDrawdownUsed,
    drawdownLimit: DEMO.evaluationDrawdownLimit,
    drawdownLeft: DEMO.evaluationDrawdownLeft,
  },
] as const

export function AccountsPanel() {
  return (
    <div>
      <PanelHeading title="Trading accounts" note="Snapshot" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {ACCOUNTS.map((account) => {
          const usedPct = Math.round((account.drawdownUsed / account.drawdownLimit) * 100)
          return (
            <div key={account.key} className="min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">{account.name}</p>
                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                  {account.phase}
                </span>
              </div>
              <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-wider text-slate-500">{account.plan}</p>
              <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-slate-500">Equity</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">{money(account.equity)}</p>
              <div className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-wider text-slate-500">
                  <span>Drawdown used</span>
                  <span>{usedPct}%</span>
                </div>
                <div
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
                  role="img"
                  aria-label={`${account.name} drawdown ${usedPct} percent used`}
                >
                  <div className="h-full rounded-full bg-warning" style={{ width: `${usedPct}%` }} />
                </div>
                <p className="mt-2 font-mono text-[9px] text-slate-500">
                  {money(account.drawdownUsed)} used of {money(account.drawdownLimit)} · {money(account.drawdownLeft)} left
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function PayoutsPanel() {
  return (
    <div>
      <PanelHeading title="Payouts & certificates" note="Snapshot" />
      <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.07]">
        <p className="border-b border-white/[0.07] px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Payout history
        </p>
        <ul>
          {DEMO.payoutHistory.map((payout) => (
            <li
              key={payout.date}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] px-3 py-2 text-[11px] first:border-t-0"
            >
              <span className="font-mono text-slate-400">{payout.date}</span>
              <span className="font-mono tabular-nums text-slate-100">{money(payout.amount)}</span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                {payout.status}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Next payout</p>
        <div className="mt-2">
          <PayoutCountdown />
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
        <div className="flex items-center gap-2">
          <Award className="size-4 text-primary" aria-hidden="true" />
          <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Certificate</p>
        </div>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Public ID</p>
        <p className="mt-1 font-mono text-sm tabular-nums text-white">{DEMO.certificateId}</p>
      </div>
    </div>
  )
}

export function JournalPanel() {
  return (
    <div>
      <PanelHeading title="Trading journal" note="Demo" />
      <dl className="mt-4 grid grid-cols-2 gap-2">
        {[
          ['Win rate', DEMO.winRate],
          ['Trading days', DEMO.tradingDays],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2">
            <dt className="text-[9px] uppercase tracking-wider text-slate-500">{label}</dt>
            <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-white">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 rounded-xl border border-white/[0.07]">
        <p className="border-b border-white/[0.07] px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Last 3 trades
        </p>
        <ul>
          {POSITIONS.map((position) => (
            <li
              key={position.symbol}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] px-3 py-2 font-mono text-[11px] first:border-t-0"
            >
              <span className="text-slate-100">{position.symbol}</span>
              <span className="text-[10px] uppercase tracking-wider text-slate-500">{position.side}</span>
              <span className={`tabular-nums ${position.positive ? 'text-emerald-300' : 'text-rose-300'}`}>{position.pnl}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const SETTINGS_ROWS = [
  ['Leverage', DEMO.leverage],
  ['News blackout', DEMO.newsBlackout],
  ['Verification', DEMO.kycStatus],
] as const

export function SettingsPanel() {
  return (
    <div>
      <PanelHeading title="Settings & KYC" note="Read-only" />
      <dl className="mt-4 overflow-hidden rounded-xl border border-white/[0.07]">
        {SETTINGS_ROWS.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] px-3 py-3 text-[11px] first:border-t-0"
          >
            <dt className="text-slate-500">{label}</dt>
            <dd className="font-mono tabular-nums text-slate-100">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 font-mono text-[10px] text-slate-500">Preview only — nothing here can be changed or saved.</p>
    </div>
  )
}

export function OrderTicket({
  side,
  onSideChange,
  placed,
  onPlace,
}: {
  side: 'sell' | 'buy'
  onSideChange: (side: 'sell' | 'buy') => void
  placed: boolean
  onPlace: () => void
}) {
  const bufferPct = Math.round((DEMO.dailyLeft / DEMO.dailyLimit) * 100)

  return (
    <div className="flex flex-col gap-3">
      <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Order ticket</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onSideChange('sell')}
          aria-pressed={side === 'sell'}
          className={`rounded-lg border py-2 text-center font-mono text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight ${
            side === 'sell'
              ? 'border-danger/60 bg-danger/20 text-danger ring-1 ring-danger/40'
              : 'border-danger/30 bg-danger/10 text-danger/60 hover:text-danger'
          }`}
        >
          SELL {DEMO.bid}
        </button>
        <button
          type="button"
          onClick={() => onSideChange('buy')}
          aria-pressed={side === 'buy'}
          className={`rounded-lg border py-2 text-center font-mono text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight ${
            side === 'buy'
              ? 'border-primary bg-primary/20 text-primary ring-1 ring-primary/50'
              : 'border-primary/30 bg-primary/10 text-primary/60 hover:text-primary'
          }`}
        >
          BUY {DEMO.ask}
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {[
          ['Volume', `${DEMO.volume} lots`],
          ['Stop loss', DEMO.stopLoss],
          ['Take profit', DEMO.takeProfit],
          ['Risk', DEMO.risk],
        ].map(([label, value]) => (
          <div key={label} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/[0.07] px-3 py-2 text-[11px]">
            <dt className="shrink-0 text-slate-500">{label}</dt>
            <dd className="truncate font-mono tabular-nums text-slate-100">{value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={onPlace}
        className="rounded-lg bg-primary py-2.5 text-center font-mono text-[11px] font-semibold text-primary-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight"
      >
        Place order
      </button>
      {placed && (
        <p role="status" className="font-mono text-[10px] text-slate-400">
          Demo only — no order is sent.
        </p>
      )}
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
    </div>
  )
}
