/**
 * Backfills trading passwords for challenge accounts created before TerminalCredential.
 * DRY RUN by default: no writes and no emails without --send.
 *
 * Usage:
 *   tsx scripts/backfill-terminal-passwords.ts
 *   tsx scripts/backfill-terminal-passwords.ts --account PFT-3K-29383
 *   tsx scripts/backfill-terminal-passwords.ts --send --limit 20
 *   tsx scripts/backfill-terminal-passwords.ts --send --no-email --account PFT-10K-12345
 */
import { prisma } from '@/lib/prisma'
import { sendTradingPasswordEmail } from '@/lib/email/account-credentials'
import { ensureTerminalCredential } from '@/lib/trader/terminal-password-repo'

const PAUSE_MS = 300

type Args = {
  send: boolean
  noEmail: boolean
  account: string | null
  limit: number | null
}

function parseArgs(argv: string[]): Args {
  const args: Args = { send: false, noEmail: false, account: null, limit: null }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--send') args.send = true
    else if (arg === '--no-email') args.noEmail = true
    else if (arg === '--account' && argv[index + 1]) args.account = argv[++index]
    else if (arg === '--limit' && argv[index + 1]) {
      const value = Number(argv[++index])
      if (!Number.isInteger(value) || value < 1) throw new Error('--limit must be a positive integer')
      args.limit = value
    } else throw new Error(`Unknown argument: ${arg}`)
  }
  return args
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const accounts = await prisma.tradingAccount.findMany({
    where: { archivedAt: null, terminalCredential: null, ...(args.account ? { displayId: args.account } : {}) },
    select: {
      id: true,
      displayId: true,
      mt5Login: true,
      mt5Server: true,
      user: { select: { email: true, name: true } },
    },
    orderBy: { createdAt: 'asc' },
    take: args.limit ?? undefined,
  })

  if (!args.send) {
    console.log(`DRY RUN — ${accounts.length} account(s) without a trading password. Nothing was written or sent.`)
    for (const account of accounts) {
      console.log(`${account.displayId}\t${account.mt5Login}\t${account.mt5Server}\t${account.user.email}`)
    }
    return
  }

  if (args.noEmail) {
    console.warn('WARNING: --no-email prints plaintext passwords to this console. Use only for a test account.')
  }

  let created = 0
  let emailed = 0
  let failed = 0
  for (const account of accounts) {
    try {
      const issued = await ensureTerminalCredential(account.id)
      if (!issued) continue
      created += 1
      if (args.noEmail) {
        console.log(`${account.displayId}\tpassword=${issued.password}\t(NOT emailed)`)
      } else {
        const result = await sendTradingPasswordEmail({
          email: account.user.email,
          fullName: account.user.name,
          displayId: account.displayId,
          mt5Login: account.mt5Login,
          mt5Server: account.mt5Server,
          password: issued.password,
        })
        if (result.status === 'SENT') emailed += 1
        else failed += 1
      }
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    } catch (error) {
      failed += 1
      console.error(`Failed for ${account.displayId}:`, error instanceof Error ? error.message : 'unknown error')
    }
  }
  console.log(`Done. created=${created} emailed=${emailed} failed=${failed}`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
