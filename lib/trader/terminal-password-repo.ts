import type { PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { SecretBoxError, openSecret, sealSecret, secretBoxConfigured } from '@/lib/crypto/secret-box'
import {
  generateTerminalPassword,
  hashTerminalPassword,
  isLocked,
  nextFailureState,
  verifyTerminalPassword,
} from '@/lib/trader/terminal-password'

export type TerminalCredentialCheck = 'ok' | 'invalid' | 'locked' | 'missing'

export type TerminalPasswordReveal =
  | { available: true; password: string }
  | { available: false; reason: 'legacy' | 'not_configured' | 'unreadable' }

/**
 * Encryption must never block a paid account. When the key is absent or sealing
 * fails we store NULL and log only the error code — never the password or key.
 */
function sealOrNull(password: string, accountId: string): string | null {
  try {
    return sealSecret(password, accountId)
  } catch (error) {
    const code = error instanceof SecretBoxError ? error.code : 'unknown'
    console.error('[terminal-password] cipher not stored', { accountId, code })
    return null
  }
}

/**
 * Idempotent by account: a repeated payment webhook never overwrites an issued
 * password. The plaintext is returned only here (for the one-time email) and
 * is never persisted or logged.
 */
export async function ensureTerminalCredential(
  accountId: string,
  db: Pick<PrismaClient, 'terminalCredential'> = prisma,
): Promise<{ password: string } | null> {
  const existing = await db.terminalCredential.findUnique({
    where: { accountId },
    select: { id: true },
  })
  if (existing) return null

  const password = generateTerminalPassword()
  const passwordHash = await hashTerminalPassword(password)
  try {
    await db.terminalCredential.create({
      data: {
        accountId,
        passwordHash,
        passwordCipher: sealOrNull(password, accountId),
        passwordKeyVersion: 1,
        failedAttempts: 0,
      },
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
export async function rotateTerminalCredential(
  accountId: string,
  issuedById: string | null,
  db: Pick<PrismaClient, 'terminalCredential'> = prisma,
): Promise<string> {
  const password = generateTerminalPassword()
  const passwordHash = await hashTerminalPassword(password)
  const passwordCipher = sealOrNull(password, accountId)
  const issuedAt = new Date()
  await db.terminalCredential.upsert({
    where: { accountId },
    create: {
      accountId,
      passwordHash,
      passwordCipher,
      passwordKeyVersion: 1,
      passwordVersion: 1,
      issuedAt,
      issuedById,
      failedAttempts: 0,
      lockedUntil: null,
    },
    update: {
      passwordHash,
      passwordCipher,
      passwordKeyVersion: 1,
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

export async function verifyTerminalCredential(
  accountId: string,
  password: string,
  db: Pick<PrismaClient, 'terminalCredential'> = prisma,
): Promise<TerminalCredentialCheck> {
  const record = await db.terminalCredential.findUnique({ where: { accountId } })
  if (!record) return 'missing'

  const now = Date.now()
  if (isLocked(record.lockedUntil, now)) return 'locked'

  const verified = await verifyTerminalPassword(password, record.passwordHash)
  if (verified) {
    await db.terminalCredential.update({
      where: { accountId },
      data: { failedAttempts: 0, lockedUntil: null, lastUsedAt: new Date(now) },
      select: { id: true },
    })
    return 'ok'
  }

  // An expired lock starts a fresh counter instead of immediately re-locking.
  const previous = record.lockedUntil && !isLocked(record.lockedUntil, now) ? 0 : record.failedAttempts
  const next = nextFailureState(previous, now)
  await db.terminalCredential.update({
    where: { accountId },
    data: { failedAttempts: next.failedAttempts, lockedUntil: next.lockedUntil },
    select: { id: true },
  })
  return next.locked ? 'locked' : 'invalid'
}

/** Reveals the sealed password for the credentials dialog. Never returns a hash. */
export async function revealTerminalPassword(
  accountId: string,
  db: Pick<PrismaClient, 'terminalCredential'> = prisma,
): Promise<TerminalPasswordReveal> {
  const record = await db.terminalCredential.findUnique({
    where: { accountId },
    select: { passwordCipher: true },
  })
  if (!record?.passwordCipher) return { available: false, reason: 'legacy' }
  if (!secretBoxConfigured()) return { available: false, reason: 'not_configured' }

  try {
    return { available: true, password: openSecret(record.passwordCipher, accountId) }
  } catch (error) {
    const code = error instanceof SecretBoxError ? error.code : 'unknown'
    console.error('[terminal-password] cipher unreadable', { accountId, code })
    return { available: false, reason: 'unreadable' }
  }
}

export async function hasTerminalCredential(accountId: string): Promise<boolean> {
  const record = await prisma.terminalCredential.findUnique({
    where: { accountId },
    select: { id: true },
  })
  return record != null
}
