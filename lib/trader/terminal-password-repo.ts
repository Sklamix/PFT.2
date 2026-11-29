import { prisma } from '@/lib/prisma'
import {
  generateTerminalPassword,
  hashTerminalPassword,
  isLocked,
  nextFailureState,
  verifyTerminalPassword,
} from '@/lib/trader/terminal-password'

export type TerminalCredentialCheck = 'ok' | 'invalid' | 'locked' | 'missing'

/**
 * Idempotent by account: a repeated payment webhook never overwrites an issued
 * password. The plaintext is returned only here (for the one-time email) and
 * is never persisted or logged.
 */
export async function ensureTerminalCredential(accountId: string): Promise<{ password: string } | null> {
  const existing = await prisma.terminalCredential.findUnique({
    where: { accountId },
    select: { id: true },
  })
  if (existing) return null

  const password = generateTerminalPassword()
  const passwordHash = await hashTerminalPassword(password)
  try {
    await prisma.terminalCredential.create({
      data: { accountId, passwordHash, failedAttempts: 0 },
      select: { id: true },
    })
  } catch (error) {
    // Two webhook deliveries racing on the same account: the winner's password
    // was already emailed, so this delivery must not generate a new one.
    if ((error as { code?: string }).code === 'P2002') return null
    throw error
  }
  return { password }
}

/** Issues a new password and invalidates the previous one immediately. */
export async function rotateTerminalCredential(accountId: string, issuedById: string | null): Promise<string> {
  const password = generateTerminalPassword()
  const passwordHash = await hashTerminalPassword(password)
  const issuedAt = new Date()
  await prisma.terminalCredential.upsert({
    where: { accountId },
    create: {
      accountId,
      passwordHash,
      passwordVersion: 1,
      issuedAt,
      issuedById,
      failedAttempts: 0,
      lockedUntil: null,
    },
    update: {
      passwordHash,
      passwordVersion: { increment: 1 },
      issuedAt,
      issuedById,
      failedAttempts: 0,
      lockedUntil: null,
      lastUsedAt: null,
    },
    select: { id: true },
  })
  return password
}

export async function verifyTerminalCredential(accountId: string, password: string): Promise<TerminalCredentialCheck> {
  const record = await prisma.terminalCredential.findUnique({ where: { accountId } })
  if (!record) return 'missing'

  const now = Date.now()
  if (isLocked(record.lockedUntil, now)) return 'locked'

  const verified = await verifyTerminalPassword(password, record.passwordHash)
  if (verified) {
    await prisma.terminalCredential.update({
      where: { accountId },
      data: { failedAttempts: 0, lockedUntil: null, lastUsedAt: new Date(now) },
      select: { id: true },
    })
    return 'ok'
  }

  // An expired lock starts a fresh counter instead of immediately re-locking.
  const previous = record.lockedUntil && !isLocked(record.lockedUntil, now) ? 0 : record.failedAttempts
  const next = nextFailureState(previous, now)
  await prisma.terminalCredential.update({
    where: { accountId },
    data: { failedAttempts: next.failedAttempts, lockedUntil: next.lockedUntil },
    select: { id: true },
  })
  return next.locked ? 'locked' : 'invalid'
}

export async function hasTerminalCredential(accountId: string): Promise<boolean> {
  const record = await prisma.terminalCredential.findUnique({
    where: { accountId },
    select: { id: true },
  })
  return record != null
}
