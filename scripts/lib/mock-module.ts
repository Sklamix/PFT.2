import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { mock } from 'node:test'

type MockExports = Record<string, unknown>

/** Test files live in `scripts/`, and every test script runs from the repo root. */
const SCRIPTS_DIR = path.resolve(process.cwd(), 'scripts')

/**
 * `mock.module` compatibility shim.
 *
 * Two problems it solves:
 * 1. Node 22.14 renamed the `exports` option to `namedExports`. The rename is not
 *    additive: the old key is silently ignored on newer lines, so an `exports`-only
 *    mock becomes an EMPTY module and the code under test sees `undefined` instead
 *    of the fake. A try/catch cannot detect that — nothing throws — so the key is
 *    chosen from the running version instead.
 * 2. `mock.module` resolves a relative specifier against the module that CALLS it, which
 *    is this file. Resolving against `scripts/` keeps `'../lib/prisma'` meaning the same
 *    thing it means in the test file.
 */
function usesNamedExports(): boolean {
  const [major, minor] = process.versions.node.split('.').map((part) => Number.parseInt(part, 10))
  return major > 22 || (major === 22 && minor >= 14)
}

export function mockModule(
  specifier: string,
  options: { exports?: MockExports; defaultExport?: unknown },
) {
  const target = specifier.startsWith('.')
    ? pathToFileURL(path.resolve(SCRIPTS_DIR, specifier)).href
    : specifier
  const namedExports = options.exports ?? {}
  return mock.module(
    target,
    (usesNamedExports() ? { ...options, namedExports } : { ...options, exports: namedExports }) as never,
  )
}
