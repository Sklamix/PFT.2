/**
 * Offline preview harness: renders every transactional card with fixture data.
 * Usage: node scripts/email-preview.cjs
 */
require('tsx/cjs')

const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { CARD_IDS, buildEmailCard } = require('../lib/email/cards.ts')

const OUT = '.email-preview'
mkdirSync(OUT, { recursive: true })

const values = {
  country: 'Germany',
  ip: '203.0.113.42',
  time: '21:04',
  declaredVpsCountry: 'Poland',
  what: 'Password changed',
  email: 'trader@example.com',
  violations: '3',
  accounts: '2',
  date: '28 Nov 2026',
  version: '1.8',
  effectiveDate: '01 Dec 2026',
  n: '3',
  displayId: 'PFT-10K-43870',
  eventTitle: 'US Nonfarm Payrolls',
  symbol: 'XAUUSD',
  label: 'Daily loss limit',
  days: '82',
  plan: '10k 2-Step Challenge',
  orderId: 'ORD-48291',
  total: '$149.00',
  orderMessage: 'BUY 0.10 XAUUSD @ 4,182.44',
  pnl: '+$128.40',
  lots: '0.10',
  direction: 'above',
  target: '4,200.00',
  actual: '4,205.10',
  alertId: 'ALT-9931',
  rule: 'daily loss',
  pct: '87',
  buffer: '$130.00',
  reason: 'Multiple news-window violations',
  code: '482913',
}

const rows = [
  ['Account', values.displayId],
  ['Symbol', values.symbol],
  ['P&L', values.pnl],
]

for (const id of CARD_IDS) {
  const options = { values, rows }
  if (id === '14-code-registration' || id === '15-code-signin' || id === '16-code-verification') options.code = values.code
  if (id === '07-rules-update' || id === '12-account-closed' || id === '27-rule-violation-warning') {
    options.legal = 'No acquired rights are created by this message. Full rules: https://professionalfundedtrader.com/rules'
  }
  if (id === '19-account-ready') {
    options.rowSections = [
      { heading: 'Account access', rows: [
        ['Login email', values.email], ['Account ID', values.displayId], ['Account login', '48190273'],
        ['Server', 'PFT-Demo-Server'], ['Starting balance', '$10,000'], ['Leverage', '1:100'],
      ] },
      { heading: 'Objectives', rows: [
        ['Profit target (Phase 1)', '8%'], ['Profit target (Phase 2)', '5%'], ['Max daily loss', '4%'],
        ['Max drawdown', '8% (static)'], ['Min trading days', '5'],
      ] },
      { heading: 'Frozen backup account', rows: [['Standby account ID', 'PFT-10K-43871'], ['Standby login', '48190274']] },
    ]
  }
  writeFileSync(join(OUT, `${id}.html`), buildEmailCard(id, options))
}

console.log(`Wrote ${CARD_IDS.length} previews to ${OUT}/`)
