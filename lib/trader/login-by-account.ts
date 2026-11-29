import { prisma } from '@/lib/prisma'

export interface ResolvedTradingAccount {
  accountId: string
  userId: string
  email: string
  mt5Server: string
}

/**
 * Resolves a terminal login (TradingAccount.mt5Login + mt5Server) to its owner.
 *
 * `mt5Login` is not unique in the schema, so every match is inspected: a login
 * shared by different users is ambiguous and deliberately fails closed. The
 * newest match is the one a `findFirst` with `orderBy: createdAt desc` would
 * return, while the full set is needed to detect the ambiguous case.
 */
export async function resolveAccountByLogin(login: string, server: string): Promise<ResolvedTradingAccount | null> {
  const normalizedLogin = login.trim()
  const normalizedServer = server.trim()
  if (!normalizedLogin || !normalizedServer) return null

  const rows = await prisma.tradingAccount.findMany({
    where: { mt5Login: normalizedLogin, archivedAt: null },
    select: {
      id: true,
      userId: true,
      mt5Server: true,
      user: { select: { email: true, role: true, archivedAt: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  if (rows.length === 0) return null

  if (new Set(rows.map((row) => row.userId)).size > 1) {
    console.warn('[pft terminal] ambiguous trading login rejected')
    return null
  }

  const account = rows[0]
  if (account.mt5Server.trim().toLowerCase() !== normalizedServer.toLowerCase()) return null
  if (account.user.archivedAt != null || account.user.role !== 'TRADER') return null

  return {
    accountId: account.id,
    userId: account.userId,
    email: account.user.email,
    mt5Server: account.mt5Server,
  }
}
