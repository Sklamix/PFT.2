/**
 * One agreed demo snapshot for every terminal-page mockup.
 *
 * These numbers are a screenshot of the interface, not a performance promise.
 * Arithmetic is checked below and must stay consistent across the page:
 *   equity = starting balance + closed P&L + open P&L
 *   free margin = equity - margin used
 *   sum of open positions = open P&L
 */
export const DEMO = {
  accountId: 'PFT-200481',
  plan: '$25,000 · 2-Step Evaluation · Funded',
  status: 'Active — Funded',

  startingBalance: 25_000,
  closedPnl: 2_102.6,
  openPnl: 182,
  equity: 27_284.6,
  totalPnl: 2_284.6,
  totalPnlPct: 9.14,
  share80: 1_827.68,
  winRate: '64.2%',
  tradingDays: '11 / 4 min',

  dailyLimit: 5_000,
  dailyUsed: 1_240,
  dailyLeft: 3_760,
  marginUsed: 1_084,
  freeMargin: 26_200.6,

  bid: '1.08432',
  ask: '1.08447',
  spread: '0.8',
  change24h: '+0.34%',

  volume: '0.50',
  stopLoss: '1.08100',
  takeProfit: '1.09150',
  risk: '$174 · 0.6%',

  nextPayout: '03d 12h 41m',
} as const

export const POSITIONS = [
  { symbol: 'EURUSD', side: 'Buy', lots: '0.50', entry: '1.08190', current: '1.08440', pnl: '+$125.00', positive: true },
  { symbol: 'XAUUSD', side: 'Sell', lots: '0.10', entry: '2,684.40', current: '2,671.80', pnl: '+$126.00', positive: true },
  { symbol: 'GBPUSD', side: 'Buy', lots: '0.30', entry: '1.26940', current: '1.26710', pnl: '−$69.00', positive: false },
] as const

export const money = (value: number) =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const signedMoney = (value: number) => `${value >= 0 ? '+' : '−'}${money(Math.abs(value))}`
