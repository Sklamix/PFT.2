import { prisma } from '@/lib/prisma'
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  otpauthUrl,
  verifyTotp,
} from '@/lib/admin/totp'

/**
 * Persistence for staff second factors.
 *
 * Two states share the same columns:
 *   - enrollment started: `totpSecretCipher` set, `totpEnabledAt` null.
 *   - enrolled: `totpEnabledAt` set.
 * A login is only challenged once `totpEnabledAt` is set, so an abandoned
 * enrollment can never lock anybody out.
 */

export type TotpStatus = {
  enabled: boolean
  enrollmentStarted: boolean
  recoveryCodesLeft: number
  enabledAt: string | null
}

type TotpRow = {
  totpSecretCipher: string | null
  totpEnabledAt: Date | null
  totpRecoveryCodeHashes: string[]
  totpLastUsedStep: number | null
}

function toStatus(row: TotpRow): TotpStatus {
  return {
    enabled: Boolean(row.totpEnabledAt && row.totpSecretCipher),
    enrollmentStarted: Boolean(row.totpSecretCipher),
    recoveryCodesLeft: row.totpRecoveryCodeHashes?.length ?? 0,
    enabledAt: row.totpEnabledAt ? row.totpEnabledAt.toISOString() : null,
  }
}

export async function readTotpStatus(userId: string): Promise<TotpStatus | null> {
  if (!process.env.DATABASE_URL) return null
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      totpSecretCipher: true,
      totpEnabledAt: true,
      totpRecoveryCodeHashes: true,
      totpLastUsedStep: true,
    },
  })
  return row ? toStatus(row) : null
}

/**
 * Creates (or replaces) the unverified secret for an account. Replacing is safe:
 * nothing is enforced until `totpEnabledAt` is written by `activateTotp`.
 */
export async function beginTotpEnrollment(
  userId: string,
  email: string,
): Promise<{ secret: string; otpauthUrl: string } | null> {
  if (!process.env.DATABASE_URL) return null
  const secret = generateTotpSecret()
  await prisma.user.update({
    where: { id: userId },
    data: {
      totpSecretCipher: encryptTotpSecret(secret),
      totpEnabledAt: null,
      totpRecoveryCodeHashes: { set: [] },
      totpLastUsedStep: null,
    },
  })
  return { secret, otpauthUrl: otpauthUrl(email, secret) }
}

export type ActivateResult =
  | { ok: true; recoveryCodes: string[] }
  | { ok: false; reason: 'missing' | 'invalid' }

/** Verifies the first code and switches enforcement on. */
export async function activateTotp(userId: string, code: string): Promise<ActivateResult> {
  if (!process.env.DATABASE_URL) return { ok: false, reason: 'missing' }
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: { totpSecretCipher: true },
  })
  if (!row?.totpSecretCipher) return { ok: false, reason: 'missing' }

  const step = verifyTotp(decryptTotpSecret(row.totpSecretCipher), code)
  if (step === null) return { ok: false, reason: 'invalid' }

  const recoveryCodes = generateRecoveryCodes()
  await prisma.user.update({
    where: { id: userId },
    data: {
      totpEnabledAt: new Date(),
      totpRecoveryCodeHashes: { set: recoveryCodes.map(hashRecoveryCode) },
      totpLastUsedStep: step,
    },
  })
  return { ok: true, recoveryCodes }
}

export type SecondFactorResult =
  | { ok: true; method: 'totp' | 'recovery'; recoveryCodesLeft: number }
  | { ok: false; reason: 'missing' | 'invalid' | 'replayed' }

/**
 * Consumes a second factor for a login.
 *
 * `totpLastUsedStep` blocks replay: a code that already opened a session cannot
 * be reused inside its 30-second validity window (RFC 6238 §5.2). A recovery
 * code is deleted from the list the moment it is used.
 */
export async function consumeSecondFactor(
  userId: string,
  rawCode: string,
): Promise<SecondFactorResult> {
  if (!process.env.DATABASE_URL) return { ok: false, reason: 'missing' }
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      totpSecretCipher: true,
      totpEnabledAt: true,
      totpRecoveryCodeHashes: true,
      totpLastUsedStep: true,
    },
  })
  if (!row?.totpSecretCipher || !row.totpEnabledAt) return { ok: false, reason: 'missing' }

  const code = rawCode.trim()
  const hashes = row.totpRecoveryCodeHashes ?? []

  // Recovery codes are long and hyphenated; TOTP codes are exactly six digits.
  if (!/^\d{6}$/.test(code.replace(/\s+/g, ''))) {
    const hash = hashRecoveryCode(code)
    if (!hashes.includes(hash)) return { ok: false, reason: 'invalid' }
    const remaining = hashes.filter((candidate) => candidate !== hash)
    await prisma.user.update({
      where: { id: userId },
      data: { totpRecoveryCodeHashes: { set: remaining } },
    })
    return { ok: true, method: 'recovery', recoveryCodesLeft: remaining.length }
  }

  const step = verifyTotp(decryptTotpSecret(row.totpSecretCipher), code)
  if (step === null) return { ok: false, reason: 'invalid' }
  if (row.totpLastUsedStep !== null && step <= row.totpLastUsedStep) {
    return { ok: false, reason: 'replayed' }
  }
  await prisma.user.update({ where: { id: userId }, data: { totpLastUsedStep: step } })
  return { ok: true, method: 'totp', recoveryCodesLeft: hashes.length }
}

/** Turns the second factor off. Requires a currently valid code. */
export async function disableTotp(userId: string, code: string): Promise<boolean> {
  const result = await consumeSecondFactor(userId, code)
  if (!result.ok) return false
  await prisma.user.update({
    where: { id: userId },
    data: {
      totpSecretCipher: null,
      totpEnabledAt: null,
      totpRecoveryCodeHashes: { set: [] },
      totpLastUsedStep: null,
    },
  })
  return true
}
