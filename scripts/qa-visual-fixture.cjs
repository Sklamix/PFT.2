/**
 * Visual-QA fixture for the mobile terminal.
 * Creates (or refreshes) a dedicated QA trader + funded account + positions + history.
 * Idempotent: re-running resets the same rows. Nothing else in the database is touched.
 *
 *   node scripts/qa-visual-fixture.cjs          # create / refresh
 *   node scripts/qa-visual-fixture.cjs --delete # remove
 */
const fs = require('fs')
const path = require('path')
const { scrypt, randomBytes } = require('crypto')

const root = 'C:/Users/User/Documents/Типовий проєкт'
const env = fs.readFileSync(path.join(root, '.env.local'), 'utf8')
const envGet = (key) => {
  const m = env.match(new RegExp('^' + key + '=(.*)$', 'm'))
  return m ? m[1].trim().replace(/^"|"$/g, '') : null
}
process.env.DATABASE_URL = envGet('DATABASE_URL')

const { PrismaClient } = require(path.join(root, 'node_modules/@prisma/client'))
const prisma = new PrismaClient()

const EMAIL = 'qa.visual@pft.local'
const PASSWORD = 'QaTerminal!2026'

function hashPassword(password) {
  const salt = randomBytes(16)
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 }, (err, key) => {
      if (err) reject(err)
      else resolve(`${salt.toString('hex')}:${key.toString('hex')}`)
    })
  })
}

const dayStart = new Date()
dayStart.setUTCHours(0, 0, 0, 0)

async function remove() {
  const user = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (!user) return console.log('no fixture user')
  await prisma.tradingAccount.deleteMany({ where: { userId: user.id } })
  await prisma.user.delete({ where: { id: user.id } })
  console.log('deleted fixture user', user.id)
}

async function main() {
  if (process.argv.includes('--delete')) return remove()

  const passwordHash = await hashPassword(PASSWORD)
  const user = await prisma.user.upsert({
    where: { email: EMAIL },
    update: { passwordHash, archivedAt: null, tokenVersion: 0 },
    create: {
      email: EMAIL,
      passwordHash,
      name: 'QA Visual Trader',
      role: 'TRADER',
      emailVerifiedAt: new Date(),
      profileCompletedAt: new Date(),
      kycStatus: 'APPROVED',
      country: 'UA',
    },
  })

  await prisma.tradingAccount.deleteMany({ where: { userId: user.id } })

  const account = await prisma.tradingAccount.create({
    data: {
      displayId: 'PFT-25K-QA01',
      userId: user.id,
      mt5Login: '9000000001',
      mt5Server: 'PFT-Demo-Server',
      planSize: 25000,
      challengeType: 'TWO_STEP',
      phase: 'FUNDED',
      status: 'FUNDED',
      leverage: '1:100',
      drawdownMode: 'trailing',
      initialBalance: 25000,
      dailyStartingBalance: 26310.4,
      dailyStartingEquity: 26310.4,
      dailyStartedAt: dayStart,
      currentBalance: 26480.5,
      currentEquity: 26913.2,
      dailyDrawdownPct: 1.24,
      maxDrawdownPct: 2.87,
      dailyDrawdownLimitPct: 5,
      maxDrawdownLimitPct: 10,
      profitPct: 5.92,
      tradingDaysCount: 7,
      profitSplitPct: 80,
      reservedPayoutAmount: 0,
      balance: 26480.5,
      equity: 26913.2,
      startingBalance: 25000,
      peakEquity: 27050,
      peakEquityDecimal: 27050,
      maxDailyLoss: 0.05,
      maxTrailingDrawdown: 0.1,
      profitTarget: 0.1,
    },
  })

  const positions = [
    { symbol: 'EURUSD', side: 'BUY', sizeLots: 0.5, entryPrice: 1.0842, currentPrice: 1.08865, floatingPnl: 222.5, stopLoss: 1.0798, takeProfit: 1.0942 },
    { symbol: 'XAUUSD', side: 'BUY', sizeLots: 0.2, entryPrice: 2648.3, currentPrice: 2659.85, floatingPnl: 231.0, stopLoss: 2638.0, takeProfit: 2678.5 },
    { symbol: 'GBPUSD', side: 'SELL', sizeLots: 0.3, entryPrice: 1.2718, currentPrice: 1.27015, floatingPnl: 49.5, stopLoss: 1.2776, takeProfit: 1.2604 },
    { symbol: 'USDJPY', side: 'BUY', sizeLots: 0.4, entryPrice: 154.2, currentPrice: 153.88, floatingPnl: -86.0, stopLoss: 153.4, takeProfit: 155.6 },
  ]
  for (const [index, position] of positions.entries()) {
    await prisma.position.create({
      data: {
        tradingAccountId: account.id,
        symbol: position.symbol,
        side: position.side,
        sizeLots: position.sizeLots,
        entryPrice: position.entryPrice,
        currentPrice: position.currentPrice,
        stopLoss: position.stopLoss,
        takeProfit: position.takeProfit,
        floatingPnl: position.floatingPnl,
        status: 'OPEN',
        openedAt: new Date(Date.now() - (index + 1) * 3 * 3600_000),
        originalLots: position.sizeLots,
        remainingLots: position.sizeLots,
        valuationStatus: 'RESOLVED_CURRENT',
      },
    })
  }

  const history = [
    ['XAUUSD', 'BUY', 0.3, 2641.2, 2657.8, 498.0, 1],
    ['EURUSD', 'SELL', 0.4, 1.0912, 1.0874, 152.0, 1],
    ['GBPUSD', 'BUY', 0.2, 1.2682, 1.2661, -42.0, 2],
    ['USDJPY', 'SELL', 0.5, 154.9, 154.31, 190.5, 2],
    ['XAUUSD', 'SELL', 0.2, 2668.4, 2674.1, -114.0, 3],
    ['EURUSD', 'BUY', 0.6, 1.0821, 1.0869, 288.0, 3],
    ['AUDUSD', 'BUY', 0.3, 0.6482, 0.6511, 87.0, 4],
    ['XAUUSD', 'BUY', 0.25, 2632.5, 2651.0, 462.5, 5],
  ]
  for (const [symbol, side, sizeLots, entryPrice, exitPrice, pnl, daysAgo] of history) {
    const openedAt = new Date(Date.now() - daysAgo * 86_400_000 - 5 * 3600_000)
    await prisma.tradeHistory.create({
      data: {
        tradingAccountId: account.id,
        symbol,
        side,
        sizeLots,
        entryPrice,
        exitPrice,
        pnl,
        closeReason: pnl >= 0 ? 'TAKE_PROFIT' : 'STOP_LOSS',
        openedAt,
        closedAt: new Date(openedAt.getTime() + 4 * 3600_000),
      },
    })
  }

  console.log('OK')
  console.log('  email   :', EMAIL)
  console.log('  password:', PASSWORD)
  console.log('  account :', account.displayId, account.mt5Login)
  console.log('  user id :', user.id)
  await prisma.$disconnect()
}

main().catch(async (error) => {
  console.error('ERR', error.message)
  await prisma.$disconnect()
  process.exit(1)
})
