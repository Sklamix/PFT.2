# Local development

Vercel is only the deploy target. Nothing about developing or reviewing the app
needs it. This document describes the fully local stack, which exists because
two external dependencies became unavailable at once:

| Dependency | Problem | Consequence |
|---|---|---|
| Vercel | Account blocked (402 on every route) | The deployed URL is unreachable. Local work is unaffected. |
| Neon Postgres | `ERROR: Your account or project has exceeded the quota` | Every query fails, so login and the dashboard break. |

The local stack replaces the second one. It does not need an account, a plan or
a network connection.

---

## 1. Quick start

Open a terminal **in the project folder** (not inside an agent/IDE task) and run:

```bash
npm run dev:local        # PostgreSQL + next dev on http://localhost:3000
```

That is the whole procedure. `Ctrl+C` stops both.

`npm run dev:local` starts the database as a child process of that terminal, waits
until it accepts connections, and only then starts `next dev`. On a fresh machine
run `npm run db:local:init` once first.

`init` is idempotent enough to be safe to re-run: it creates the cluster only if
the cluster is missing, and it only writes `.env.development.local` when
that file does not exist yet.

| Command | What it does |
|---|---|
| `npm run db:local:init` | Cluster + database + schema + demo data. Run once. |
| `npm run dev:local` | **Database + app together. The normal way to work.** |
| `npm run db:local:serve` | Database only, in the foreground (for a second terminal). |
| `npm run db:local:start` | Database only, detached via `pg_ctl`. See the warning below. |
| `npm run db:local:stop` | Stop it cleanly. |
| `npm run db:local:status` | Is it running, and what is the URL. |
| `npm run db:local:seed` | Re-run the demo seed (wipes users, accounts, trades). |
| `npm run db:local:reset` | Drop the database and rebuild schema + seed. |

### Two ways this machine breaks the database on purpose

Both look like a broken database and neither is one:

1. **`db:local:start` dies with `server process exited with exit code 5`.** `pg_ctl`
   detaches the postmaster, and a detached process tree gets reaped by whatever
   owns the terminal (job objects, security agents, agent task managers). The
   postmaster survives for a while and then dies on the first client connection.
   Use `dev:local` or `db:local:serve` instead — there the postmaster is a normal
   child process, so it lives exactly as long as its terminal.
2. **`next dev` exits immediately with `[safe-delete] ... BULK_CONFIRM_REQUIRED`.**
   Next.js deletes its own `.next/dev` cache on startup. When the app is launched
   from an agent terminal that injects a bulk-delete guard, the guard can reject
   those deletions and Next crashes before serving anything. Running the same
   command in a normal Windows Terminal / PowerShell window avoids it entirely.
   This is why the stack is meant to be started by hand, not by an agent.


## 2. What it actually is

- A **separate PostgreSQL cluster** at `%USERPROFILE%\pft-localdb2` on port
  **5433**, `trust` auth, database `pft`. It is not the Windows PostgreSQL
  service on 5432 and never writes to it. Deleting that folder removes every
  trace. (The older `%USERPROFILE%\pft-localdb` was abandoned: after an
  unclean shutdown a security product kept one data file locked, so recovery
  failed with `Permission denied`. Override the location with
  `PFT_LOCAL_DB_DIR`.)
- Built with the PostgreSQL binaries already on the machine. `scripts/local-db.cjs`
  finds them automatically, or you can set `PFT_PG_BIN`.
- `next dev` reads `.env.development.local` **before** `.env.local`, so the local
  `DATABASE_URL` wins in development only. `next start` and the Prisma CLI ignore
  that file, which is deliberate: production-mode runs keep pointing at `.env.local`.

### Why the schema is not built with `prisma db push`

The Prisma schema engine is a native binary
(`node_modules/.pnpm/@prisma+engines*/schema-engine-windows.exe`). On this machine
a security product blocks it: it exits with **code 5 (access denied) and no
output**, even outside the sandbox and even when copied to another directory. The
same block hits `esbuild.exe`, which is why `tsx`, `prisma db seed` and the
`test:*` scripts that use `run-db-free-tests.cjs --import tsx` fail with
`write EPIPE`.

So `db:local:init` builds the schema the way production was built:

1. restore the checked-in DDL, `docs/pft_dbtest-init-preview.utf8.sql`;
2. apply `prisma/sql/*.sql` in the order declared by
   `scripts/production-migration-executor.ts` (all of them are idempotent),
   plus the three additive files that are not in that manifest;
3. add the two `User` columns that were introduced with `db push` and never got
   a `.sql` file.

**The fix that removes this whole workaround** is to allow the folder in Windows
Security → Virus & threat protection → Manage settings → Exclusions → add
`C:\Users\User\Documents\Типовий проєкт\node_modules`. After that,
`npm run db:push -- --allow-preview` works normally and this section is obsolete.

Until then, verify the schema is complete with the field-by-field check in
§6 below.

## 3. Logging in

The demo seed creates five traders and two staff users.

| Role | Email | Password |
|---|---|---|
| Trader | `marcus.vale@example.com` | `TRADER_DEMO_PASSWORD` in `.env.development.local` |
| Trader | `nina.okoye@example.com`, `lana.cho@example.com`, `theo.raines@example.com` | same |
| Trader (KYC pending) | `erik.sund@example.com` | same |
| Admin | `ops@pft.local` | `ADMIN_BOOTSTRAP_PASSWORD` in `.env.local` |
| Risk | `risk@pft.local` | `RISK_BOOTSTRAP_PASSWORD` in `.env.local` |

The trader login endpoint (`POST /api/auth/login`) **only accepts `role: TRADER`** —
`authenticateTrader` rejects anything else, so the admin account cannot sign in
at `/login`. Use `/staff` for the ops desk.

`TRADER_DEMO_PASSWORD` is empty in `.env.local`, so `db:local:init` generates one
and writes it to `.env.development.local`. It is local-only and never leaves the
machine.

## 4. What works and what does not

Working: rules and marketing pages, login, dashboard, accounts, payouts,
progress cards, admin desk, the trading engine (simulated fills against
whatever quotes you pass in), the whole finance test suite.

Degraded, because they need real credentials or an outbound connection:

| Feature | Behaviour locally |
|---|---|
| `/api/health` | reports `degraded` — the database is fine, external checks are not |
| Email (Resend) | sends nothing; step-up codes and receipts are not delivered |
| KYC (Didit) | cannot start a verification |
| Payments (NOWPayments) | cannot create a real invoice |
| Live prices (Twelve Data) | no WebSocket feed; charts and the terminal need quotes from the worker |
| Vercel crons | not scheduled. Hit `/api/cron/trading` by hand if you need a pass. |

`degraded` is the expected steady state locally. `unavailable` means the database
itself is unreachable — check `npm run db:local:status`.

## 5. Going back to Neon

Nothing was removed, so this is a one-line change:

```bash
rm .env.development.local      # or move it aside
npm run dev                    # now uses DATABASE_URL from .env.local
```

The Neon project needs its quota lifted first (console.neon.tech → Usage).
`.env.local` still holds the original connection string and the
`NEON_BRANCH`/`NEON_BRANCH_ID` markers, untouched.

## 6. Verifying the schema

A missing column surfaces as a confusing runtime error rather than a clear one,
so after any schema change it is worth checking that every Prisma field has a
column:

```bash
node --experimental-transform-types --import ./scripts/ts-resolve.mjs \
     scripts/schema-check.mjs
```

It prints `SCHEMA MATCHES: all model fields have columns`, or lists the gaps as
`MISSING COLUMN <Table>.<column>`.

## 7. Running the tests without esbuild

`npm run test:finance` goes through `tsx` and fails while `esbuild.exe` is
blocked. The equivalent that uses only Node:

```bash
npm run test:finance:node      # 180 assertions, same files
```

`scripts/ts-resolve.mjs` is the hook that makes it possible: it resolves the
project's extensionless imports, the `@/*` alias, and CJS-only subpaths such as
`next/headers`. It needs `--experimental-transform-types`, not
`--experimental-strip-types` — the latter rejects the TypeScript parameter
properties used in `lib/admin/action-review.ts`.
