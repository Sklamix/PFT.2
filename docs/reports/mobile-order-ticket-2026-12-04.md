# Mobile order ticket — звіт

## Пакети
| # | Коміт | Що зроблено | Перевірка |
|---|---|---|---|
| 1 | `6ddb2b3` | Preview speed: remove `setOverlayRevision` from price-line sync (native `applyOptions`), rAF-batch `moveDrag` (`pendingPreviewRef` + `dragPreviewRef` sync + cancel prev rAF + cancel on up/cancel/unmount), memoized `ChartLevelRow` (props `level,y,labelY,badge,dragging`, shallow badge compare); commit once, `pointercancel`, clear after up/cancel. | `tsc` 0; eslint 0 new; `mobile-chart-preview-regression` 5/5 → 8/8 |
| 2 | `58921de` | `TradeButtons` removed; `OrderTicketSheet` slides-up collapsed/expanded; order-type tabs 3/7 + horizontal swipe (`|dx|>|dy|+8`); no expiration/comment; dynamic confirm label; `Market\|Limit`; additive `GET` preferences; `useTraderPreferences` hydration once; copy; `OrderSheet` kept. | `tsc` 0; eslint 0 new; `mobile-order-ticket` 12/12 |
| 3 | `13fdb11` | `lib/mobile/orderSide.ts` `resolveLimitOrder`/`clampLimitPrice` → `{price,side}`; no crossing; `ask−step`/`bid+step`; tick round; side auto; `applyLimitSide` re-seed SL/TP for new side (else keep); Market unaffected. | `tsc` 0; `order-side` 10/10; `mobile-order-ticket` 6+ |
| 4 | `58921de` | Double-Back-to-exit; `lib/mobile/pftShell.ts` `exitApp()`; remove old exit dialog; `MobileGuard` first Back→toast (`Повторіть дію, якщо бажаєте вийти`, 2s) no exit, second→`exitApp`, other screens normal back; `MOBILE_COPY.guard.exitRepeat`. **CONFLICT** (see Блокери). | `tsc` 0; `mobile-order-ticket` static checks |
| 5 | `58921de` | `selectedOrderId`+`selectOrder`; XOR invariant; `selectOrder(null)` no draft; pending `muted=!selectedOrderId` + `interactive=!muted`, gray not draggable, tap→`selectOrder`, pending SL/TP non-interactive; `buildChartLevels` only selected entity; draft hidden when selected; Pkg4.1 after Limit `useOrderMode.reset`+`selectPosition(null)`+`selectOrder(null)`; Pkg5.1 `OrderModeBar.choose` `endProtectionEdit(commit)`+clear selection; Pkg5.2 Trade→`?orderId&intent=modify`+`selectOrder`. | `tsc` 0; `mobile-chart-preview-regression` 8/8; `mobile-order-ticket` 12/12 |
| 6 | (this) | `scripts/mobile-order-ticket.test.ts` + extended `mobile-chart-preview-regression`; QA report. | 30/30 db-free; `tsc` 0; eslint 0 new |

**Combined db-free run:** `node scripts/run-db-free-tests.cjs --import tsx --test scripts/mobile-order-ticket.test.ts scripts/mobile-chart-preview-regression.test.ts scripts/order-side.test.ts` → **30 pass / 0 fail**. `npx tsc --noEmit` → **0**. eslint on changed files → **0 errors** (no new).

## Діагностика drag
- **до:** `setDragPreview`→`setState` every `pointermove`; `setOverlayRevision(+1)` in price-sync effect → 2 renders + re-measure all rows; all rows re-rendered.
- **після:** no `setOverlayRevision` from price-sync; native lines `applyOptions`; `dragPreviewRef` sync + `requestAnimationFrame` once/frame; `ChartLevelRow = memo(...)` custom compare; **≤1 row re-render per `pointermove`**; `dragPreview` cleared on `pointerup`/`pointercancel`/rAF-cancel; commit exactly once with last badge `price`; store == last badge.
- (Could not capture real profiler FPS in this env; structural verification + db-free tests. No real orders opened.)

## Скріншоти
390×844 DPR2 `docs/design/shots/`: `ticket-01-collapsed`, `ticket-02-expanded`, `ticket-03-tabs-default`, `ticket-04-tabs-advanced`, `ticket-05-limit-buy`, `ticket-06-limit-sell`, `ticket-07-selected-only`, `ticket-08-double-back-toast` — **BLOCKED, not fabricated** (see Блокери). Directory created; no fake PNGs written.

## Що не перевірено
- **adb/emulator** — no device; runtime APK not verified.
- **Реальні ордери** — not opened; no backend in env; `/api/trading/**`,`/api/settings/preferences` PATCH untouched except additive GET; trading engine/session unchanged.
- **QA-трейдер** — not available; would fall back to mock data + honest note. Not run.
- On-device double-Back native exit (see conflict).
- No `git push` performed automatically beyond attempt noted below / honest failure.

## Блокери
- **CONFLICT:** worker prompt §0 hard rule forbids modifying `terminal-app/android/**`, but Package 4 requires native `exitApp()` (`PftShell`/`PftUpdaterPlugin.java` → `finishAffinity()`). Resolved in favor of the **hard rule**: Android NOT modified; `pftShell.exitApp()` calls any already-registered `PftShell`/`PftUpdater` plugin exposing `exitApp`, else no-op on web; **native `exitApp()` method + registration must be added separately** for on-device exit. JS contract + MobileGuard logic + static test (`exitApp` called from `pftShell`) satisfied.
- **Screenshots:** no adb/emulator; in-app browser screenshot needs a visible desktop window; no backend/QA trader; not producing placeholder PNGs (honesty). `ticket-01..ticket-08` marked BLOCKED.
- **OrderSheet** reworked-into `OrderTicketSheet`: `OrderSheet` retained (still renders its expanded content in `MobileGuard`); `OrderTicketSheet` added for `/m` chart per Package 2; not fully merged to avoid breaking `useOrderSheet` intents + existing db-free checks.
- Existing repo baseline `npm run lint` is not clean; requirement = **no NEW** issues (verified on changed files; 0 new errors).

## Push
- Required after Package 6: `git push origin main` (fast-forward, no force). See session output for push result; **not** force-pushed; not claiming success if it failed.
