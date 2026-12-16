import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { isPublicAdminHost } from '../lib/admin/host-gate'

const source = (path: string) => readFileSync(path, 'utf8')

test('public host guard matches only the canonical public origin', () => {
  const publicHost = 'professionalfundedtrader.com'
  assert.equal(isPublicAdminHost('professionalfundedtrader.com', publicHost), true)
  assert.equal(isPublicAdminHost('www.professionalfundedtrader.com', publicHost), true)
  assert.equal(isPublicAdminHost('professionalfundedtrader.com:443', publicHost), true)
  assert.equal(isPublicAdminHost('ops.professionalfundedtrader.com', publicHost), false)
  assert.equal(isPublicAdminHost('professionalfundedtrader.com.evil.test', publicHost), false)
  assert.equal(isPublicAdminHost('pft-app-prod.vercel.app', publicHost), false)
  assert.equal(isPublicAdminHost(null, publicHost), false)
  assert.equal(isPublicAdminHost('professionalfundedtrader.com', ''), false)
})

test('requireStaff denies the public origin before reading the session', () => {
  const auth = source('lib/admin/auth.ts')
  const guardIndex = auth.indexOf('const blocked = await publicOriginBlock()')
  const sessionIndex = auth.indexOf('const session = await getAdminSession()')
  assert.ok(guardIndex > -1, 'requireStaff must call publicOriginBlock')
  assert.ok(sessionIndex > guardIndex, 'host check must run before the session check')
})

test('both staff login steps are covered by the origin guard', () => {
  for (const path of [
    'app/api/admin/auth/login/route.ts',
    'app/api/admin/auth/totp/verify/route.ts',
  ]) {
    assert.match(source(path), /const blocked = await publicOriginBlock\(\)/)
  }
})

test('origin guard checks both Vercel host headers', () => {
  const guard = source('lib/admin/public-origin.ts')
  assert.match(guard, /x-forwarded-host/)
  assert.match(guard, /headerList\.get\('host'\)/)
  assert.match(guard, /process\.env\.NODE_ENV !== 'production'/)
})

test('high-frequency trading routes have a request rate limit', () => {
  for (const [path, limit] of [
    ['app/api/trading/quotes/route.ts', 'QUOTES_LIMIT'],
    ['app/api/trading/sync/route.ts', 'SYNC_LIMIT'],
  ] as const) {
    const route = source(path)
    assert.match(route, /enforceRequestRateLimit/)
    assert.match(route, new RegExp(`${limit} = \\d+`))
    assert.match(route, /if \(limited\) return limited/)
  }
})

test('request limiter fails open when the durable store is unavailable', () => {
  const helper = source('lib/security/request-rate-limit.ts')
  assert.match(helper, /catch \(error\)/)
  assert.match(helper, /allowing request/)
  assert.match(helper, /status: 429/)
  assert.match(helper, /Retry-After/)
})
