/**
 * Hand-drawn SVG diagrams for the product pages.
 *
 * These are explanatory, not decorative: every number shown is taken from the
 * public rulebook. The charts are static because the rules are static — an
 * animated chart would imply live data we do not have on a marketing page.
 */

const AXIS = '#334155'

export function TrailingFloorChart({
  caption,
  start,
  pct,
  peak,
  breach,
}: {
  caption: string
  start: number
  pct: number
  peak: number
  breach: number
}) {
  const min = start * 0.86
  const max = peak * 1.05
  const y = (value: number) => 260 - ((value - min) / (max - min)) * 210
  const equity = [
    [60, y(start)],
    [150, y(start * 0.99)],
    [260, y(peak * 0.97)],
    [350, y(peak)],
    [470, y(breach * 1.012)],
    [585, y(breach)],
    [720, y(breach * 0.985)],
  ]
  const path = equity.map(([x, value], index) => `${index === 0 ? 'M' : 'L'} ${x} ${value}`).join(' ')
  // The rule is peak MINUS a fixed dollar amount equal to pct of the STARTING
  // balance — not pct of the current peak. $10,000 / 6% / peak $10,500 gives
  // $9,900, not $9,870. Getting this wrong changes where a breach happens.
  const fixedDollarBudget = start * (pct / 100)
  const initialFloor = start - fixedDollarBudget
  const raisedFloor = peak - fixedDollarBudget

  return (
    <figure className="overflow-hidden rounded-2xl border border-white/10 bg-card/60 p-4 sm:p-6">
      <figcaption className="mb-4 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">{caption}</figcaption>
      <svg viewBox="0 0 780 300" role="img" aria-label={`Trailing drawdown example: ${caption}`} className="w-full">
        <g stroke={AXIS} strokeWidth="1" strokeDasharray="3 6">
          {[60, 130, 200, 260].map((line) => (
            <line key={line} x1="40" x2="750" y1={line} y2={line} />
          ))}
        </g>

        {/* Floor before and after the high-water mark rises. */}
        <path
          d={`M 60 ${y(initialFloor)} L 350 ${y(initialFloor)} L 350 ${y(raisedFloor)} L 750 ${y(raisedFloor)}`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2"
          strokeDasharray="7 5"
        />
        <text x="65" y={y(initialFloor) - 8} fill="#fbbf24" fontSize="11" fontFamily="monospace">
          floor ${Math.round(initialFloor).toLocaleString('en-US')}
        </text>
        <text x="490" y={y(raisedFloor) - 8} fill="#fbbf24" fontSize="11" fontFamily="monospace">
          floor ${Math.round(raisedFloor).toLocaleString('en-US')}
        </text>

        <path d={path} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="350" cy={y(peak)} r="4" fill="#60a5fa" />
        <text x="285" y={y(peak) - 14} fill="#93c5fd" fontSize="11" fontFamily="monospace">
          peak ${Math.round(peak).toLocaleString('en-US')}
        </text>
        <circle cx="585" cy={y(breach)} r="5" fill="#ef4444" />
        <text x="535" y={y(breach) + 22} fill="#fca5a5" fontSize="11" fontFamily="monospace">
          breach
        </text>

        <line x1="40" x2="750" y1="275" y2="275" stroke={AXIS} />
        <text x="40" y="292" fill="#64748b" fontSize="10" fontFamily="monospace">
          first trade
        </text>
        <text x="690" y="292" fill="#64748b" fontSize="10" fontFamily="monospace">
          time →
        </text>
      </svg>
      <p className="mt-3 text-[13px] leading-relaxed text-slate-400">
        The floor is a fixed dollar figure below the high-water mark. It moves up with equity, never down. A touch is a
        breach — even intraday, even if the day later closes in profit.
      </p>
    </figure>
  )
}

export function PhaseTimeline() {
  const phases = [
    { n: '01', title: 'PHASE 1', target: '8% target', rule: '4 trading days · 10% max drawdown' },
    { n: '02', title: 'PHASE 2', target: '5% target', rule: '4 trading days · 10% max drawdown' },
    { n: '→', title: 'FUNDED', target: '80 / 20 split', rule: 'KYC before credentials' },
  ]
  return (
    <figure className="overflow-hidden rounded-2xl border border-white/10 bg-card/60 p-4 sm:p-6">
      <figcaption className="mb-6 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
        The 2-Step journey — two gates, no time limit
      </figcaption>
      <svg viewBox="0 0 900 190" role="img" aria-label="Phase 1 to Phase 2 to funded account" className="w-full">
        <line x1="110" x2="800" y1="70" y2="70" stroke="#1e40af" strokeWidth="2" />
        {phases.map((phase, index) => {
          const x = 130 + index * 320
          return (
            <g key={phase.title}>
              <circle cx={x} cy="70" r="26" fill="#0f172a" stroke={index === 2 ? '#34d399' : '#3b82f6'} strokeWidth="2" />
              <text x={x} y="76" textAnchor="middle" fill={index === 2 ? '#6ee7b7' : '#93c5fd'} fontSize="15" fontFamily="monospace">
                {phase.n}
              </text>
              <text x={x - 90} y="122" fill="#f8fafc" fontSize="13" fontWeight="600" fontFamily="monospace">
                {phase.title}
              </text>
              <text x={x - 90} y="145" fill="#60a5fa" fontSize="12" fontFamily="monospace">
                {phase.target}
              </text>
              <text x={x - 90} y="166" fill="#64748b" fontSize="11" fontFamily="monospace">
                {phase.rule}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
        Passing is a server-side state change. The target must be reached on closed profit and loss, minimum days met, no
        open position, and no compliance or news review active. Review usually takes one to two business days.
      </p>
    </figure>
  )
}

export function BackupStateMachine() {
  return (
    <figure className="overflow-hidden rounded-2xl border border-cyan-400/20 bg-card/60 p-4 sm:p-6">
      <figcaption className="mb-6 font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-300/80">
        One add-on, two possible outcomes
      </figcaption>
      <svg viewBox="0 0 900 250" role="img" aria-label="Frozen backup activation and expiry states" className="w-full">
        <g>
          <rect x="30" y="70" width="220" height="110" rx="18" fill="#0b1224" stroke="#3b82f6" strokeWidth="1.5" />
          <text x="50" y="100" fill="#93c5fd" fontSize="11" fontFamily="monospace">PRIMARY</text>
          <text x="50" y="126" fill="#f8fafc" fontSize="17" fontWeight="600">Active evaluation</text>
          <text x="50" y="152" fill="#64748b" fontSize="11" fontFamily="monospace">backup: FROZEN</text>
        </g>
        <path d="M 255 105 C 310 60, 330 60, 380 85" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
        <text x="278" y="62" fill="#fbbf24" fontSize="11" fontFamily="monospace">breach before pass</text>
        <path d="M 255 155 C 310 205, 330 205, 380 185" fill="none" stroke="#34d399" strokeWidth="1.5" />
        <text x="278" y="220" fill="#6ee7b7" fontSize="11" fontFamily="monospace">primary passes</text>

        <g>
          <rect x="380" y="30" width="240" height="100" rx="18" fill="#0b1224" stroke="#22d3ee" strokeWidth="1.5" />
          <text x="400" y="60" fill="#67e8f9" fontSize="11" fontFamily="monospace">BACKUP</text>
          <text x="400" y="86" fill="#f8fafc" fontSize="17" fontWeight="600">Activated</text>
          <text x="400" y="110" fill="#64748b" fontSize="11" fontFamily="monospace">counts toward the 3-account limit</text>
        </g>
        <g>
          <rect x="380" y="145" width="240" height="80" rx="18" fill="#0b1224" stroke="#334155" strokeWidth="1.5" />
          <text x="400" y="175" fill="#94a3b8" fontSize="11" fontFamily="monospace">BACKUP</text>
          <text x="400" y="201" fill="#cbd5e1" fontSize="17" fontWeight="600">Expired · no refund</text>
        </g>

        <line x1="625" x2="730" y1="80" y2="80" stroke="#22d3ee" strokeWidth="1.5" />
        <text x="650" y="70" fill="#67e8f9" fontSize="11" fontFamily="monospace">fresh account</text>
        <text x="650" y="101" fill="#64748b" fontSize="11" fontFamily="monospace">same product rules</text>
      </svg>
      <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
        A frozen backup is not traded while the primary account is active, and it does not count toward the three-account
        limit until the day it activates. The add-on fee is not refundable if the primary passes.
      </p>
    </figure>
  )
}

export function ConsistencyBars() {
  const rows = [
    { label: 'Best day $250 · cycle $1,000', pct: 25, ok: true, result: '25% · payout allowed' },
    { label: 'Best day $600 · cycle $1,000', pct: 60, ok: false, result: '60% · delayed' },
    { label: 'Best day $600 · cycle $1,200', pct: 50, ok: true, result: '50% · allowed (inclusive)' },
  ]
  return (
    <figure className="overflow-hidden rounded-2xl border border-white/10 bg-card/60 p-4 sm:p-6">
      <figcaption className="mb-6 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
        Consistency = best day ÷ cycle profit × 100%
      </figcaption>
      <div className="space-y-5">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-[12px] text-slate-300">{row.label}</p>
              <p className={row.ok ? 'text-[12px] text-emerald-300' : 'text-[12px] text-amber-300'}>{row.result}</p>
            </div>
            <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-white/5">
              <div
                className={row.ok ? 'h-full rounded-full bg-emerald-500/80' : 'h-full rounded-full bg-amber-500/80'}
                style={{ width: `${row.pct}%` }}
              />
              <div aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px bg-white/40" />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[13px] leading-relaxed text-slate-400">
        The 50% line is inclusive. This is a soft rule on funded payouts only: the account stays open, only the payout is
        delayed until other days add profit to the cycle.
      </p>
    </figure>
  )
}
