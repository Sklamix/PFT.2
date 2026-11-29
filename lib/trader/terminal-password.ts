import { randomBytes } from 'crypto'

import { hashPassword, verifyPassword } from '@/lib/admin/auth'

/** No 0/O/1/l/I — a password read aloud or typed on a phone stays unambiguous. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
const PASSWORD_LENGTH = 10
export const MAX_ATTEMPTS = 5
export const LOCK_MS = 15 * 60_000

export function generateTerminalPassword(): string {
  const limit = 256 - (256 % ALPHABET.length)
  const bytes = randomBytes(PASSWORD_LENGTH * 2)
  let password = ''
  for (const byte of bytes) {
    if (byte >= limit) continue
    password += ALPHABET[byte % ALPHABET.length]
    if (password.length === PASSWORD_LENGTH) return password
  }
  // The loop above always fills the password (2× the bytes needed); this is a
  // defensive fallback only.
  return Array.from({ length: PASSWORD_LENGTH }, () => ALPHABET[randomBytes(1)[0] % ALPHABET.length]).join('')
}

export async function hashTerminalPassword(password: string) {
  return hashPassword(password)
}

export async function verifyTerminalPassword(password: string, hash: string) {
  return verifyPassword(password, hash)
}

/** Pure lockout transition, so the policy can be tested without a database. */
export function nextFailureState(failedAttempts: number, now = Date.now()) {
  const attempts = failedAttempts + 1
  if (attempts >= MAX_ATTEMPTS) {
    return { failedAttempts: attempts, lockedUntil: new Date(now + LOCK_MS), locked: true }
  }
  return { failedAttempts: attempts, lockedUntil: null, locked: false }
}

export function isLocked(lockedUntil: Date | null | undefined, now = Date.now()) {
  return lockedUntil != null && lockedUntil.getTime() > now
}
