import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')
const auth = read('lib/trader/auth.ts')

test('trader session lasts a year instead of a week', () => {
  const match = auth.match(/export const SESSION_TTL_SEC = ([^/\n]+)/)
  assert.ok(match, 'SESSION_TTL_SEC must be exported')
  const expression = match[1].trim()
  assert.match(expression, /^[\d *+]+$/, 'TTL expression must be plain arithmetic')
  const seconds = Function(`"use strict"; return (${expression})`)() as number
  assert.ok(seconds >= 365 * 24 * 60 * 60, `TTL too short: ${seconds}`)
  assert.doesNotMatch(auth, /60 \* 60 \* 24 \* 7/)
})

test('a new login on another device does not revoke the current one', () => {
  assert.doesNotMatch(auth, /activeSessionId !== session\.sessionId/)
  assert.match(auth, /if \(!session\.sessionId\) return null/)
})

test('session check renews the cookie on every call', () => {
  const me = read('app/api/auth/me/route.ts')
  assert.match(me, /renewTraderCookie/)
  assert.match(me, /return renewTraderCookie\(response, session\)/)
  assert.match(auth, /export function renewTraderCookie/)
})

test('explicit sign-out still destroys the session', () => {
  const logout = read('app/api/auth/logout/route.ts')
  assert.match(logout, /clearTraderCookie/)
  assert.match(logout, /endTraderSession/)
  assert.match(read('app/api/settings/sessions/route.ts'), /tokenVersion: user\.tokenVersion \+ 1/)
  assert.match(read('app/api/settings/password/route.ts'), /tokenVersion: user\.tokenVersion \+ 1/)
})

test('the session cookie stays httpOnly and same-site', () => {
  assert.match(auth, /httpOnly: true/)
  assert.match(auth, /sameSite: 'lax'/)
  assert.match(auth, /secure: process\.env\.NODE_ENV === 'production'/)
  assert.match(auth, /maxAge: SESSION_TTL_SEC/)
})
