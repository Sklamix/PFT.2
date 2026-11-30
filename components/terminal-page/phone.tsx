import { DEMO, POSITIONS, money, signedMoney } from './demo-data'
import { TerminalChart } from './chart'

/**
 * Static product screenshot — no live state, no store subscription.
 * Kept visually in sync with the /m shell inside the APK (components/mobile).
 * If you restyle the app, restyle this mockup in the same commit.
 */

const TABS = ['Quotes', 'Chart', 'Trade', 'History', 'More'] as const

function PhoneTabBar({ active }: { active: 'quotes' | 'positions' }) {
  const activeTab = active === 'quotes' ? 'Quotes' : 'Trade'
  return (
    <div className="mt-3 flex border-t border-[#223052] pt-2">
      {TABS.map((tab) => (
        <span
          key={tab}
          className={`flex-1 text-center font-mono text-[8px] uppercase tracking-[0.08em] ${
            tab === activeTab ? 'text-[#7fb0ff]' : 'text-[#526485]'
          }`}
        >
          {tab}
        </span>
      ))}
    </div>
  )
}

function Meter({ label, percent, caption }: { label: string; percent: number; caption: string }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-1">
        <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#8fa3c4]">{label}</span>
        <span className="font-mono text-[9px] font-semibold text-[#e7edff]">{percent}%</span>
      </div>
      <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-[#02040a]">
        <div
          className="h-full rounded-full"
          style={{ width: `${percent}%`, background: 'linear-gradient(90deg,#4388ff,#55d6e8)' }}
        />
      </div>
      <p className="mt-1 truncate font-mono text-[7px] text-[#8fa3c4]">{caption}</p>
    </div>
  )
}

export function Phone({ variant, chartId }: { variant: 'quotes' | 'positions'; chartId: string }) {
  return (
    <div className="w-full max-w-[310px] rounded-[38px] border border-white/10 bg-[#070b16] p-2 shadow-[0_50px_120px_-50px_rgba(67,136,255,0.8)]">
      <div className="relative overflow-hidden rounded-[30px] border border-white/[0.06] bg-[#0b1122] pb-3">
        {/* account hero */}
        <div
          className="px-3.5 pb-2.5 pt-3"
          style={{
            background:
              'radial-gradient(90% 140% at 6% 0%, rgba(67,136,255,0.18), transparent 60%), linear-gradient(180deg,#111a2d,#070b16)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[7px] uppercase tracking-[0.14em] text-[#8fa3c4]">Equity</span>
              <span className="rounded-full border border-[#55d6e8]/30 bg-[#55d6e8]/[0.07] px-1.5 py-[1px] font-mono text-[7px] uppercase tracking-wider text-[#8ce9f5]">
                Funded
              </span>
            </div>
            <span className="font-mono text-[7px] uppercase text-[#8fa3c4]">9:41</span>
          </div>
          <p className="mt-1 font-mono text-[27px] font-semibold leading-none tracking-tight text-[#f4f7ff]">
            {money(DEMO.equity)}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="rounded-md bg-[#2fd8a4]/10 px-1.5 py-[2px] font-mono text-[8px] font-semibold text-[#2fd8a4]">
              +{money(DEMO.totalPnl)}
            </span>
            <span className="font-mono text-[7px] text-[#8fa3c4]">Free {money(DEMO.freeMargin)}</span>
          </div>
          <div className="mt-2.5 flex gap-3 border-t border-[#223052]/70 pt-2">
            <Meter label="Daily loss limit" percent={25} caption={`Buffer ${money(DEMO.dailyLeft)}`} />
            <Meter label="Trailing drawdown" percent={40} caption={`Used ${money(DEMO.dailyUsed)}`} />
          </div>
        </div>

        {variant === 'quotes' ? (
          <>
            <div className="px-3.5 pb-2 pt-2.5">
              <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-[#8fa3c4]">Quotes</p>
              <div className="mt-0.5 flex items-center justify-between">
                <p className="text-[13px] font-semibold tracking-tight text-white">Markets</p>
                <span className="flex items-center gap-1 rounded-full border border-[#55d6e8]/30 bg-[#55d6e8]/[0.07] px-1.5 py-[2px] font-mono text-[7px] uppercase tracking-wider text-[#8ce9f5]">
                  <span className="h-1 w-1 rounded-full bg-[#2fd8a4]" /> Live
                </span>
              </div>
              <div className="mt-2 flex h-7 items-center gap-1.5 rounded-[8px] border border-[#223052] bg-[#02040a]/40 px-2">
                <span className="font-mono text-[8px] text-[#526485]">⌕</span>
                <span className="font-mono text-[8px] text-[#526485]">Search symbols</span>
              </div>
            </div>

            <p className="px-3.5 pb-1 font-mono text-[7px] uppercase tracking-[0.16em] text-[#8fa3c4]">FX Majors</p>
            <div className="px-3.5">
              <div className="flex items-center gap-2 border-b border-[#223052]/60 py-1.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#4388ff]/25 bg-[#4388ff]/10 font-mono text-[7px] font-semibold text-[#9dc0ff]">
                  EUR
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] font-semibold text-[#f4f7ff]">EURUSD</p>
                  <p className="font-mono text-[7px] text-[#8fa3c4]">Euro / US Dollar</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[9px] font-semibold text-[#e7edff]">{DEMO.bid} / {DEMO.ask}</p>
                  <span className="rounded bg-[#2fd8a4]/10 px-1 font-mono text-[7px] text-[#2fd8a4]">{DEMO.change24h}</span>
                </div>
              </div>
            </div>

            <div className="mx-3.5 mt-2 overflow-hidden rounded-xl border border-[#223052] bg-[#02040a]/40">
              <TerminalChart id={chartId} className="h-20 w-full" />
            </div>

            <div className="mx-3.5 mt-2 flex gap-1.5">
              <span className="flex-1 rounded-md border border-[#fb7185]/30 bg-[#fb7185]/10 py-1.5 text-center font-mono text-[8px] font-semibold text-[#fb7185]">
                SELL {DEMO.bid}
              </span>
              <span className="flex-1 rounded-md bg-gradient-to-br from-[#4ae3b4] to-[#10b981] py-1.5 text-center font-mono text-[8px] font-bold text-[#04120d]">
                BUY {DEMO.ask}
              </span>
            </div>
            <PhoneTabBar active="quotes" />
          </>
        ) : (
          <>
            <div className="px-3.5 pb-2 pt-2.5">
              <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-[#8fa3c4]">Trade</p>
              <div className="mt-0.5 flex items-center justify-between">
                <p className="text-[13px] font-semibold tracking-tight text-white">Open book</p>
                <span className="rounded-full border border-[#4388ff]/30 px-1.5 py-[2px] font-mono text-[7px] uppercase text-[#9dc0ff]">
                  {POSITIONS.length} positions
                </span>
              </div>
              <div className="mt-2 rounded-xl border border-[#223052] bg-gradient-to-br from-[#172239] to-[#0b1122] p-2.5">
                <p className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#8fa3c4]">Floating P&amp;L</p>
                <p className="mt-1 font-mono text-[20px] font-semibold leading-none text-[#2fd8a4]">{signedMoney(DEMO.openPnl)}</p>
                <div className="mt-2 flex gap-4 border-t border-[#223052]/70 pt-2">
                  <div>
                    <p className="font-mono text-[7px] uppercase text-[#8fa3c4]">Equity</p>
                    <p className="font-mono text-[9px] text-[#e7edff]">{money(DEMO.equity)}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[7px] uppercase text-[#8fa3c4]">Free margin</p>
                    <p className="font-mono text-[9px] text-[#e7edff]">{money(DEMO.freeMargin)}</p>
                  </div>
                </div>
              </div>
            </div>

            <ul className="mx-3.5 mt-2 flex flex-col gap-1.5">
              {POSITIONS.map((position) => (
                <li key={position.symbol} className="relative overflow-hidden rounded-[10px] border border-[#223052] bg-gradient-to-br from-[#172239] to-[#0b1122] p-2">
                  <span
                    className="absolute inset-y-0 left-0 w-[2px]"
                    style={{ background: position.positive ? '#2fd8a4' : '#fb7185' }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[9px] font-semibold text-[#f4f7ff]">{position.symbol}</span>
                      <span
                        className={`rounded bg-[#2fd8a4]/10 px-1 font-mono text-[7px] font-semibold ${
                          position.positive ? 'text-[#2fd8a4]' : 'text-[#fb7185]'
                        }`}
                      >
                        {position.side.toUpperCase()} {position.lots}
                      </span>
                    </div>
                    <span className={`font-mono text-[9px] font-semibold ${position.positive ? 'text-[#2fd8a4]' : 'text-[#fb7185]'}`}>
                      {position.pnl}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[7px] text-[#8fa3c4]">
                    {position.entry} → {position.current}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mx-3.5 mt-2 rounded-[10px] border border-[#f59e0b]/25 bg-[#f59e0b]/[0.06] p-2">
              <div className="flex items-center justify-between font-mono text-[7px] uppercase tracking-wider text-[#f59e0b]">
                <span>Daily buffer</span>
                <span>{money(DEMO.dailyUsed)} used</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-1/4 rounded-full bg-[#f59e0b]" />
              </div>
            </div>
            <PhoneTabBar active="positions" />
          </>
        )}
      </div>
    </div>
  )
}
