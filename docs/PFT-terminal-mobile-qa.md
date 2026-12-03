# Mobile terminal QA - APK local-assets packaging

Scope: Package 0 (serve WebView UI from bundled local assets) + Package 1
(static `/m` export bundled into Capacitor `www`). Backend, trading logic,
session handling and API contracts are unchanged; only `/m` UI is packaged.

## Verification summary

| Step | Result |
|---|---|
| `npx tsc --noEmit` (repo root) | OK (0 errors) |
| `next build` APK export (`next.config.apk.ts`, `output: 'export'`, `distDir .next-apk`, webpack) | OK - 53 pages, `m`, `m/chart`, `m/chart/[symbol]` (+41), `m/history`, `m/login`, `m/more`, `m/trade`, `manifest.webmanifest` |
| Static export emits `m.html` / `m/chart.html` / `m/chart/SYMBOL.html` (`trailingSlash:false`) | OK |
| `asset-manifest.json` generated | OK (356+ assets) |
| `app/api` + `app/*` + `tsconfig` restored after build | OK (git clean apart from intentional changes) |
| `npx cap sync android` | OK |
| `gradlew assembleDebug --no-daemon` | BUILD SUCCESSFUL - `app-debug.apk` |
| eslint on changed sources | no new issues; generated outputs ignored (baseline lint already not clean) |

## What was checked in the rendered shell

- `/m` renders `PFT Terminal`, and with no backend session it shows
  `Unable to load your trading account` + `Retry` (MobileGuard), then
  `/api/auth/me` is called; `/api/*` is NOT intercepted.
- API + session contract preserved: `/api/auth/terminal-login`, `/api/auth/terminal-servers`,
  `/api/auth/me`, `/api/trading/sync`, `/api/trading/order`, `/api/trading/close`,
  `/api/trading/quotes`, `/api/trading/candles`, `/api/terminal/active-account`,
  `/api/auth/logout`, `POST /api/trading/sync`, `Idempotency-Key` etc. unchanged;
  `app/api/settings/preferences` now imports `TIMEZONE_COOKIE` from `lib/mobile/copy`
  (no behavior change).
- `app/dashboard/**`, `components/dashboard/**`, `components/admin/**`, `app/api/support/**`,
  `app/api/admin/**`, `app/api/webhooks/**`, `app/api/cron/**`, `app/api/staff/**`,
  `lib/ai/**`, `auth.ts`, `lib/trading/engine.ts`, `support-app/**`, `android/**` untouched.

## QA screenshots

No adb/emulator is available in this environment, and the in-app browser cannot
capture screenshots without a visible desktop window. Runtime APK verification
on-device is therefore NOT performed; correctness is verified by source +
`next build` static export + Gradle `assembleDebug`. Asset-serving logic in
`AssetInterceptor` maps `/m` -> `www/m.html`, `/m/chart` -> `www/m/chart.html`,
`/m/chart/SYMBOL` -> `www/m/chart/SYMBOL.html`, `_next/*`, `icons/*`, etc.,
keeps `https://professionalfundedtrader.com` document origin for the same-origin
`pft_trader_session` cookie, strips query strings, tries `/index.html`, and
falls back to network; `/api/*` always goes to network.

## Blocked / notes

- No adb/emulator -> no on-device screenshot or runtime trade test.
- No backend in this environment -> session-dependent UI shown in its
  `MobileGuard` `unauthorized`/`error` state for screenshots; shell renders.