/**
 * Resolver hook that lets Node's built-in TypeScript support load this project.
 *
 * Why this exists: `tsx` (and therefore every `npm run test:*` and
 * `prisma db seed`) is built on esbuild. On some Windows machines a security
 * product blocks `esbuild.exe` and `schema-engine-windows.exe` — they exit with
 * code 5 (access denied) and no output, even outside the sandbox. Node's own
 * type stripping needs no native binary, but it will not resolve:
 *
 *   - extensionless relative imports:  '../lib/rules/breach-matrix' -> .ts
 *   - the `@/*` path alias from tsconfig
 *   - bare subpaths that rely on CJS resolution: 'next/headers' -> 'next/headers.js'
 *
 * Usage:
 *   node --experimental-transform-types \
 *        --import ./scripts/ts-resolve.mjs \
 *        --test scripts/finance-core.test.ts
 *
 * `--experimental-strip-types` is not enough: it rejects TypeScript parameter
 * properties (lib/admin/action-review.ts uses them). Use
 * `--experimental-transform-types`.
 */
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const EXTENSIONS = ['.ts', '.tsx', '/index.ts', '/index.tsx']
const ROOT = pathToFileURL(resolve(import.meta.dirname, '..') + '/').href

function withExtension(base) {
  for (const extension of EXTENSIONS) {
    try {
      const candidate = new URL(base + extension, ROOT)
      if (existsSync(fileURLToPath(candidate))) return candidate.href
    } catch {
      // try the next candidate
    }
  }
  return null
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const found = withExtension(specifier.slice(2))
      if (found) return { url: found, shortCircuit: true }
    }
    try {
      return nextResolve(specifier, context)
    } catch (error) {
      // Bare package subpaths such as `next/headers` need the explicit `.js`.
      if (!specifier.startsWith('.') && !specifier.startsWith('/') && !specifier.startsWith('node:')) {
        for (const extension of ['.js', '.mjs', '/index.js']) {
          try {
            return nextResolve(specifier + extension, context)
          } catch {
            // try the next candidate
          }
        }
      }
      if (!specifier.startsWith('.') && !specifier.startsWith('/')) throw error
      for (const extension of EXTENSIONS) {
        try {
          const candidate = new URL(specifier + extension, context.parentURL)
          if (existsSync(fileURLToPath(candidate))) {
            return { url: candidate.href, shortCircuit: true }
          }
        } catch {
          // try the next candidate
        }
      }
      throw error
    }
  },
})
