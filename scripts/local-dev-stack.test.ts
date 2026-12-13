import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

/**
 * The local stack has two failure modes that look like a broken app but are not:
 * a detached postmaster being reaped (exit code 5) and a bulk-delete guard
 * killing `next dev` at startup. Both are avoided by starting the database as a
 * child process of the terminal that runs the app, which is what dev-local does.
 * These assertions keep that shape from being refactored away.
 */

const root = process.cwd()
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8')

const devLocal = read('scripts/dev-local.cjs')
const localDb = read('scripts/local-db.cjs')
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
const docs = read('docs/local-development.md')

test('the database runs in the foreground, not detached through pg_ctl', () => {
  // serve() must spawn postgres directly and stay alive with it.
  assert.match(localDb, /function serve\(\)/)
  assert.match(localDb, /spawn\(exe\('postgres'\)/)
  assert.match(localDb, /commands = \{[^}]*serve/)
  assert.doesNotMatch(
    localDb.slice(localDb.indexOf('function serve()'), localDb.indexOf('function stopCluster()')),
    /pg_ctl/,
  )
})

test('one command starts the database before the app', () => {
  assert.equal(pkg.scripts['dev:local'], 'node scripts/dev-local.cjs')
  assert.equal(pkg.scripts['db:local:serve'], 'node scripts/local-db.cjs serve')

  // Order matters: the app must not start before the port accepts connections.
  const waitIndex = devLocal.indexOf('waitForPort(DB_PORT')
  const nextIndex = devLocal.indexOf('const next = startNext()')
  assert.ok(waitIndex > 0, 'dev-local must wait for the database port')
  assert.ok(nextIndex > waitIndex, 'next dev must start only after the database is ready')
})

test('the stack shuts both processes down together', () => {
  assert.match(devLocal, /for \(const signal of \['SIGINT', 'SIGTERM', 'SIGHUP'\]\)/)
  assert.match(devLocal, /child\.kill\('SIGINT'\)/)
  // A database that dies on its own must take the app down instead of leaving a
  // half-working server that returns 500 on every query.
  assert.match(devLocal, /database exited unexpectedly/)
})

test('an already running database is reused instead of started twice', () => {
  assert.match(devLocal, /const dbAlreadyUp = await portOpen\(DB_PORT\)/)
  assert.match(devLocal, /database already listening/)
})

test('the documented entry point is the one-command stack', () => {
  assert.match(docs, /npm run dev:local/)
  assert.match(docs, /exit code 5/)
  assert.match(docs, /BULK_CONFIRM_REQUIRED/)
})
