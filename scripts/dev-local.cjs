#!/usr/bin/env node
/**
 * One command for the whole local stack.
 *
 *   npm run dev:local          # PostgreSQL + next dev on http://localhost:3000
 *   PORT=3001 npm run dev:local
 *
 * Why this exists instead of `npm run db:local:start && npm run dev`:
 *
 * 1. `db:local:start` uses pg_ctl, which detaches the postmaster. On this machine
 *    the detached tree is reaped by the terminal/agent that started it, and the
 *    postmaster then dies with "server process exited with exit code 5" on the
 *    first client connection — which looks exactly like a broken database.
 *    Here the database is a normal child process of this script, so it lives
 *    exactly as long as the stack does.
 * 2. Two terminals is one too many. Ctrl+C stops both, in the right order.
 *
 * The database is skipped when something already listens on its port, so this
 * also works while `db:local:serve` is running in another terminal.
 */
const { spawn } = require('node:child_process')
const net = require('node:net')
const path = require('node:path')
const { existsSync } = require('node:fs')

const ROOT = path.resolve(__dirname, '..')
const APP_PORT = process.env.PORT || '3000'
const DB_PORT = process.env.PFT_LOCAL_DB_PORT || '5433'
const READY_TIMEOUT_MS = 45_000

const children = []
let shuttingDown = false

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: Number(port) })
    const done = (value) => {
      socket.destroy()
      resolve(value)
    }
    socket.setTimeout(800)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

function prefixed(stream, prefix) {
  let buffer = ''
  stream.setEncoding('utf8')
  stream.on('data', (chunk) => {
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.trim()) console.log(`${prefix} ${line}`)
    }
  })
}

function startDatabase() {
  const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'local-db.cjs'), 'serve'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  })
  prefixed(child.stdout, '[db] ')
  prefixed(child.stderr, '[db] ')
  child.on('exit', (code) => {
    if (shuttingDown) return
    console.error(`[dev:local] database exited unexpectedly (code ${code ?? 'null'}) — stopping`)
    shutdown(code ?? 1)
  })
  return child
}

async function waitForPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await portOpen(port)) return true
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return false
}

function startNext() {
  const bin = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next')
  if (!existsSync(bin)) {
    console.error('[dev:local] next is not installed — run `npm install` first')
    return null
  }
  const child = spawn(process.execPath, [bin, 'dev'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, PORT: APP_PORT },
  })
  child.on('exit', (code) => shutdown(code ?? 0))
  return child
}

function shutdown(code) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    try {
      child.kill('SIGINT')
    } catch {}
  }
  // Give PostgreSQL a moment to shut down cleanly, then leave.
  setTimeout(() => process.exit(code), 1500)
}

async function main() {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => shutdown(0))
  }

  const dbAlreadyUp = await portOpen(DB_PORT)
  if (dbAlreadyUp) {
    console.log(`[dev:local] database already listening on 127.0.0.1:${DB_PORT}`)
  } else {
    const db = startDatabase()
    children.push(db)
    const ready = await waitForPort(DB_PORT, READY_TIMEOUT_MS)
    if (!ready) {
      console.error('[dev:local] database did not come up. Run `npm run db:local:init` if the cluster is missing.')
      return shutdown(1)
    }
    console.log(`[dev:local] database ready on 127.0.0.1:${DB_PORT}`)
  }

  console.log(`[dev:local] starting next dev on http://localhost:${APP_PORT}`)
  const next = startNext()
  if (!next) return shutdown(1)
  children.push(next)
}

main().catch((error) => {
  console.error('[dev:local]', error.message)
  shutdown(1)
})
