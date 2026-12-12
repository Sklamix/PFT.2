#!/usr/bin/env node
/**
 * Local development database.
 *
 * Vercel is only needed to deploy. Development runs against a throwaway
 * PostgreSQL cluster outside the repo (%LOCALAPPDATA%\pft-localdb) on port 5433,
 * so it never touches the Windows PostgreSQL service on 5432 and never needs
 * the Neon project, whose free-tier quota can run out.
 *
 *   node scripts/local-db.cjs init     # one-time: cluster + schema + demo data
 *   node scripts/local-db.cjs start
 *   node scripts/local-db.cjs stop
 *   node scripts/local-db.cjs status
 *   node scripts/local-db.cjs reset    # drop the database and rebuild it
 *   node scripts/local-db.cjs seed     # re-run the demo seed
 *
 * Why not `prisma db push`: the Prisma schema engine is a native .exe that some
 * Windows security products block (exit code 5, no output). `init` therefore
 * rebuilds the schema from the checked-in DDL in docs/ plus the additive
 * migrations in prisma/sql/, which is the same path production was built with.
 * Once the binaries are allowed, `npm run db:push -- --allow-preview` is the
 * normal way to apply schema changes.
 */
const { spawnSync } = require('node:child_process')
const os = require('node:os')
const { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')

// The cluster deliberately lives OUTSIDE the repository. Next.js watches the
// project directory, and a PostgreSQL data directory churns constantly (WAL,
// checkpoints, autovacuum). With it inside the repo, Turbopack saw "frequent
// file updates" on every database write, recompiled in a loop, and the login
// form kept losing what was typed into it.
const LOCAL_DB_DIR =
  process.env.PFT_LOCAL_DB_DIR ||
  (process.platform === 'win32' && process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'pft-localdb')
    : path.join(os.homedir(), '.pft-localdb'))

const DATA_DIR = path.join(LOCAL_DB_DIR, 'data')
const LOG_FILE = path.join(LOCAL_DB_DIR, 'server.log')
const ENV_FILE = path.join(ROOT, '.env.development.local')
const DUMP = path.join(ROOT, 'docs', 'pft_dbtest-init-preview.utf8.sql')

const PORT = process.env.PFT_LOCAL_DB_PORT || '5433'
const DATABASE = process.env.PFT_LOCAL_DB_NAME || 'pft'
const USER = 'postgres'
const URL_ = `postgresql://${USER}@127.0.0.1:${PORT}/${DATABASE}?schema=public`

// Additive migrations that are not in the production executor manifest but are
// still required for a complete schema (they predate the checked-in DDL dump or
// were applied by hand). Every file here is idempotent.
const EXTRA_MIGRATIONS = ['push-subscriptions.sql', 'active-account.sql', 'order-ticket-settings.sql']

// Columns that were added with `db push` and never got a .sql file of their own.
const EXTRA_COLUMNS = [
  `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastLoginUserAgent" TEXT`,
  `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "failedLoginCount" INTEGER NOT NULL DEFAULT 0`,
]

function findPgBin() {
  if (process.env.PFT_PG_BIN) return process.env.PFT_PG_BIN
  const candidates = []
  for (const base of ['C:/Program Files/PostgreSQL', 'C:/Program Files (x86)/PostgreSQL']) {
    if (!existsSync(base)) continue
    for (const version of readdirSync(base).sort().reverse()) candidates.push(path.join(base, version, 'bin'))
  }
  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'psql.exe')) || existsSync(path.join(dir, 'psql'))) return dir
  }
  return null
}

const PG_BIN = findPgBin()
const exe = (name) => (PG_BIN ? path.join(PG_BIN, name + (process.platform === 'win32' ? '.exe' : '')) : name)

function run(bin, args, options = {}) {
  const result = spawnSync(bin, args, { cwd: ROOT, stdio: 'inherit', ...options })
  if (result.error) throw result.error
  return result.status ?? 1
}

function psqlFile(file, database = DATABASE) {
  return run(exe('psql'), [
    '-h', '127.0.0.1', '-p', PORT, '-U', USER, '-d', database,
    '-v', 'ON_ERROR_STOP=1', '-q', '-f', file,
  ], { env: { ...process.env, PGCLIENTENCODING: 'UTF8' } })
}

function psqlCmd(sql, database = DATABASE) {
  return run(exe('psql'), [
    '-h', '127.0.0.1', '-p', PORT, '-U', USER, '-d', database,
    '-v', 'ON_ERROR_STOP=1', '-q', '-c', sql,
  ])
}

function psqlScalar(sql, database = DATABASE) {
  const result = spawnSync(exe('psql'), [
    '-h', '127.0.0.1', '-p', PORT, '-U', USER, '-d', database, '-t', '-A', '-c', sql,
  ], { encoding: 'utf8' })
  return (result.stdout || '').trim()
}

function requirePg() {
  if (!PG_BIN) {
    console.error(
      '\n[local-db] Could not find a PostgreSQL installation.\n' +
        '  Install PostgreSQL (any recent version) or point PFT_PG_BIN at its bin directory:\n' +
        '    PFT_PG_BIN="C:/Program Files/PostgreSQL/17/bin"\n',
    )
    process.exit(1)
  }
}

function isInitialized() {
  return existsSync(path.join(DATA_DIR, 'PG_VERSION'))
}

function isRunning() {
  const result = spawnSync(exe('pg_ctl'), ['-D', DATA_DIR, 'status'], { encoding: 'utf8' })
  return result.status === 0
}

function start() {
  requirePg()
  if (!isInitialized()) {
    console.error('\n[local-db] No cluster yet. Run: node scripts/local-db.cjs init\n')
    process.exit(1)
  }
  if (isRunning()) {
    console.log(`[local-db] already running on port ${PORT}`)
    return
  }
  mkdirSync(path.dirname(LOG_FILE), { recursive: true })
  const code = run(exe('pg_ctl'), ['-D', DATA_DIR, '-o', `-p ${PORT}`, '-l', LOG_FILE, '-w', 'start'])
  if (code !== 0) process.exit(code)
  console.log(`[local-db] running on 127.0.0.1:${PORT} (database "${DATABASE}")`)
}

function stopCluster() {
  requirePg()
  if (!isInitialized() || !isRunning()) {
    console.log('[local-db] not running')
    return
  }
  const code = run(exe('pg_ctl'), ['-D', DATA_DIR, '-m', 'fast', '-w', 'stop'])
  if (code !== 0) process.exit(code)
  console.log('[local-db] stopped')
}

function showStatus() {
  requirePg()
  if (!isInitialized()) {
    console.log('[local-db] no cluster (run init)')
    return
  }
  console.log('[local-db] running:', isRunning())
  console.log('[local-db] url    :', URL_)
}

function writeEnvFile() {
  if (existsSync(ENV_FILE)) {
    console.log('[local-db] .env.development.local already exists, left untouched')
    return
  }
  writeFileSync(
    ENV_FILE,
    [
      '# Local development database — written by scripts/local-db.cjs init.',
      '# Next.js loads this before .env.local, so it wins in `next dev` only.',
      '# `next start` and the Prisma CLI do not read it.',
      `DATABASE_URL="${URL_}"`,
      `DATABASE_URL_UNPOOLED="${URL_}"`,
      'NEON_BRANCH=',
      'NEON_BRANCH_ID=',
      '',
    ].join('\n'),
  )
  console.log('[local-db] wrote .env.development.local')
}

function seed() {
  const env = {
    ...process.env,
    DATABASE_URL: URL_,
    DATABASE_URL_UNPOOLED: URL_,
    PFT_TEST_DATABASE_URL: URL_,
    PFT_SEED_TEST_DATABASE: '1',
    PFT_SEED_LOCAL: '1',
    NODE_ENV: 'development',
  }
  // dotenv inside the preload reads .env.local for the bootstrap passwords and
  // .env.development.local for the generated demo trader password.
  for (const script of ['prisma/seed.ts', 'prisma/seed-challenge-pricing.ts']) {
    console.log(`[local-db] seeding ${script}`)
    const code = run(process.execPath, [
      '--experimental-transform-types',
      '--import', './scripts/ts-resolve.mjs',
      '--import', './scripts/seed-local-env.mjs',
      script,
    ], { env })
    if (code !== 0) process.exit(code)
  }
}

function buildSchema() {
  console.log('[local-db] restoring base schema from', path.relative(ROOT, DUMP))
  if (psqlFile(DUMP) !== 0) process.exit(1)

  // Registry order first — it is the deploy order production used.
  const manifest = readFileSync(path.join(ROOT, 'scripts', 'production-migration-executor.ts'), 'utf8')
  const ordered = [...manifest.matchAll(/file: '([a-z0-9-]+\.sql)'/g)].map((m) => m[1])
  const files = [...new Set([...ordered, ...EXTRA_MIGRATIONS])]

  let applied = 0
  for (const file of files) {
    const full = path.join(ROOT, 'prisma', 'sql', file)
    if (!existsSync(full)) {
      console.warn(`[local-db] missing migration, skipped: ${file}`)
      continue
    }
    if (psqlFile(full) !== 0) {
      console.error(`[local-db] migration failed: ${file}`)
      process.exit(1)
    }
    applied++
  }
  console.log(`[local-db] applied ${applied} migrations`)

  for (const sql of EXTRA_COLUMNS) {
    if (psqlCmd(sql) !== 0) process.exit(1)
  }

  const tables = psqlScalar(
    "select count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE'",
  )
  console.log(`[local-db] schema ready: ${tables} tables`)
}

function createDatabase() {
  // Ask the maintenance database: the target one may not exist yet.
  const exists = psqlScalar(`select 1 from pg_database where datname = '${DATABASE}'`, 'postgres')
  if (exists === '1') return
  const code = run(exe('createdb'), ['-h', '127.0.0.1', '-p', PORT, '-U', USER, DATABASE])
  if (code !== 0) process.exit(code)
}

function init() {
  requirePg()
  if (!isInitialized()) {
    console.log('[local-db] creating cluster in ' + DATA_DIR)
    mkdirSync(path.dirname(DATA_DIR), { recursive: true })
    const code = run(exe('initdb'), [
      '-D', DATA_DIR, '-U', USER, '--auth=trust', '-E', 'UTF8', '--locale=C',
    ])
    if (code !== 0) process.exit(code)
  }
  start()
  createDatabase()
  writeEnvFile()
  buildSchema()
  seed()
  console.log('\n[local-db] ready.')
  console.log('  npm run dev            -> http://localhost:3000')
  console.log('  trader login           -> marcus.vale@example.com')
  console.log('  trader password        -> TRADER_DEMO_PASSWORD in .env.development.local')
}

function reset() {
  requirePg()
  if (!isRunning()) start()
  console.log(`[local-db] dropping database "${DATABASE}"`)
  psqlCmd(`DROP DATABASE IF EXISTS "${DATABASE}" WITH (FORCE)`, 'postgres')
  createDatabase()
  buildSchema()
  seed()
  console.log('\n[local-db] reset complete')
}

const command = process.argv[2] || 'status'
const commands = { init, start, stop: stopCluster, status: showStatus, reset, seed }
if (!commands[command]) {
  console.error(`[local-db] unknown command "${command}". Use: ${Object.keys(commands).join(' | ')}`)
  process.exit(1)
}
if (command === 'seed' || command === 'reset' || command === 'init') {
  if (command !== 'init') start()
}
commands[command]()
