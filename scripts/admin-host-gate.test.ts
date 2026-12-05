import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isOpsHost, normaliseHost, NOT_FOUND_HTML } from '../lib/admin/host-gate'

/** The host gate is pure so it can be tested for real, without Next or Prisma. */
const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

const request = (
  host: string | null,
  configured: string | null = 'ops.professionalfundedtrader.com',
  nodeEnv: string | null = 'production',
) => ({
  host,
  configuredOpsHost: configured,
  nodeEnv,
})

test('host normalisation strips ports, case, trailing dots and proxy lists', () => {
  assert.equal(normaliseHost('OPS.ProfessionalFundedTrader.com.'), 'ops.professionalfundedtrader.com')
  assert.equal(normaliseHost('ops.professionalfundedtrader.com:443'), 'ops.professionalfundedtrader.com')
  assert.equal(normaliseHost('ops.example.com, other.example.com'), 'ops.example.com')
  assert.equal(normaliseHost('  ops.example.com  '), 'ops.example.com')
  assert.equal(normaliseHost(null), '')
})

test('the configured operations host is the only match', () => {
  assert.equal(isOpsHost(request('ops.professionalfundedtrader.com')), true)
  assert.equal(isOpsHost(request('ops.professionalfundedtrader.com'.toUpperCase() + ':443')), true)
  for (const host of [
    'professionalfundedtrader.com',
    'evil.professionalfundedtrader.com',
    'ops.professionalfundedtrader.com.evil.com',
    'notops.professionalfundedtrader.com',
    '',
    null,
  ]) {
    assert.equal(isOpsHost(request(host)), false, `${host} must not match`)
  }
})

test('rollout mode and development keep the desk reachable', () => {
  assert.equal(isOpsHost(request('professionalfundedtrader.com', null)), true)
  assert.equal(isOpsHost(request('professionalfundedtrader.com', '')), true)
  assert.equal(isOpsHost(request('anything', 'ops.example.com', 'development')), true)
  assert.equal(isOpsHost(request('anything', 'ops.example.com', 'test')), true)
})

test('the 404 is a styled page, not a bare text response', () => {
  assert.match(NOT_FOUND_HTML, /^<!doctype html>/)
  assert.match(NOT_FOUND_HTML, /<title>404/)
  assert.match(NOT_FOUND_HTML, /Page not found/)
  assert.match(NOT_FOUND_HTML, /href="\/"/)
  assert.match(NOT_FOUND_HTML, /<style>/)
  assert.ok(!/https?:\/\//.test(NOT_FOUND_HTML), 'no external assets in an Edge response')
  assert.match(read('proxy.ts'), /'Content-Type': 'text\/html; charset=utf-8'/)
})

test('proxy answers 404 before any login redirect', () => {
  const source = read('proxy.ts')
  assert.match(source, /return surfaceNotFound\(\)/)
  const body = source.slice(source.indexOf('export function proxy'))
  assert.ok(body.indexOf('surfaceNotFound()') < body.indexOf('basicAuthSatisfied(request)'))
  assert.ok(body.indexOf('surfaceNotFound()') < body.indexOf("url.pathname = '/admin/login'"))
  assert.match(source, /pathname\.startsWith\('\/api\/admin\/'\)/)
  assert.match(source, /pathname === '\/staff'/)
})

test('the operations host root sends the owner to the desk', () => {
  const source = read('proxy.ts')
  assert.match(source, /onOpsHost && process\.env\.OPS_HOST && pathname === '\/'/)
  assert.match(source, /matcher: \[\s*'\/',/, 'the proxy must actually run on /')
  const body = source.slice(source.indexOf('export function proxy'))
  assert.ok(body.indexOf("url.pathname = '/admin'") > body.indexOf("pathname === '/'"))
})

test('readiness surfaces an unconfigured gate instead of failing open silently', () => {
  const source = read('lib/ops/readiness.ts')
  assert.match(source, /id: 'ops-host'/)
  assert.match(source, /OPS_HOST is not set/)
  assert.ok(source.includes('...opsHostChecks()'), 'the check must be part of collectReadiness')
})

test('robots.txt no longer advertises the admin surface', () => {
  const source = read('app/robots.ts')
  assert.ok(!source.includes("'/admin'"), 'do not list /admin')
  assert.ok(!source.includes("'/staff'"), 'do not list /staff')
  assert.match(source, /\/api\//)
})
