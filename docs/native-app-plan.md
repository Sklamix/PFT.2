# Native terminal: architecture and milestones

Decision (2026-12-13): the phone terminal becomes a **native Kotlin app**
(Jetpack Compose), not a WebView shell. Prices come from the server when it is
reachable; the app keeps the last snapshot and shows it as stale when it is not.

This document is the contract for that work. It exists so the migration does not
drift into "rewrite everything at once".

---

## 1. Why, and what it changes

The former `terminal-app/` was a Capacitor WebView: the UI was a static Next
export bundled into the APK, the document URL stayed on
`https://professionalfundedtrader.com`, and every action was an `fetch('/api/...')`
to that origin. **Removed on 2026-12-16** together with the `/m` web shell, the
root Capacitor `android/` project, the old APK download and the in-app updater.
The native app is now the only mobile client.

A native app changes three things:

1. **No WebView.** Compose draws the UI. No `AssetInterceptor`, no RSC payloads,
   no percent-encoded chunk paths, no WebView cookie quirks — the entire class of
   bugs we fixed in `AssetInterceptor.java` disappears.
2. **The app owns its data.** A local cache (DataStore now, Room when history
   queries arrive) holds quotes, the account snapshot, positions and history, so
   the terminal opens instantly and keeps working when the server is down.
3. **The app becomes reviewable.** "WebView wrapper" is the pattern Play rejects;
   a native app with local storage and push is a normal app.

What does **not** change: the server stays the source of truth for money. Orders,
fills, P&L, payouts and KYC stay server-side. This is deliberate — a client that
computes its own P&L cannot be trusted with real payouts.

## 2. Layout

```
terminal-native/                 # new, independent Gradle project
  app/src/main/java/com/pft/terminal/
    MainActivity.kt              # single activity, Compose host
    core/                        # config, clock, formatting, result types
    data/
      net/ApiClient.kt           # OkHttp + persistent cookie jar + JSON
      net/TerminalApi.kt         # one suspend fun per endpoint
      dto/                       # wire models (kotlinx.serialization)
      cache/                     # DataStore-backed snapshot cache
      repo/TerminalRepository.kt # cache-first reads, network writes
    ui/
      theme/                     # colours and type lifted from mobile-design.css
      login/  quotes/  ticket/  positions/  history/  more/
```

The WebView app has been retired; the native build (`terminal-native/`) is the
only phone terminal. It uses its own debug application id
(`applicationIdSuffix ".debug"`), so it can still be installed side by side with
the old package on devices that have it.

## 3. API contracts the app must speak

Verified against the route handlers, not assumed.

| Endpoint | Method | Request | Response |
|---|---|---|---|
| `/api/auth/terminal-servers` | GET | — | `{ servers: string[] }` |
| `/api/auth/terminal-login` | POST | `{ login, server, password }` | `{ trader, accountId }` + `pft_trader_session` cookie; `{ stepUp: true, email, accountId }` when the login is risky |
| `/api/auth/verify-step-up` | POST | `{ email, code }` | session cookie |
| `/api/auth/logout` | POST | — | clears the cookie |
| `/api/trading/quotes` | GET | — | `{ quotes: [{ symbol, mid, bid, ask, source, providerTime, updatedAt }], asOf }`; `quotes: []` means market closed, **not** an error |
| `/api/trading/account?accountId=` | GET | — | `{ ok: true, book: { asOf, account, positions, pendingOrders, history, events } }` |
| `/api/trading/order` | POST | `{ accountId, symbol, side, orderType: "MARKET", lots, stopLoss?, takeProfit?, quote? }` | same `EngineResult` envelope |
| `/api/trading/pending` | POST | limit/stop/stop-limit variant | `EngineResult` |
| `/api/trading/close` | POST | `{ accountId, positionId, lots? }` | `EngineResult` |
| `/api/trading/candles?symbol=&timeframe=` | GET | — | `{ symbol, timeframe, candles: [...] }` |
| `/api/settings/preferences` | GET/PUT | `{ ... }` | preferences |
| `/api/terminal/active-account` | POST | `{ accountId }` | — |

Rules the client must mirror (they are enforced server-side; mirroring them is UX,
not trust):

- `lots` in steps of `0.01`, rounded to 2 decimals, within `MIN_LOTS..MAX_LOTS`.
- `orderType` is `MARKET` for `/order`; limit orders go to `/pending`.
- Sending `quote` makes the server reject a fill that drifted (`assertClientQuoteClose`),
  so the ticket should send the quote it displayed.
- `409` on `/order` means profit target reached: closing only. `422` means the
  index market is closed. `503` means no fresh quote — retry, do not fake a price.

Wire models mirror `lib/types/terminal.ts` (`Position`, `TradeHistory`,
`PendingTradeOrder`). Keep them in one file so a schema change is a single diff.

## 4. Offline policy

| Situation | Behaviour |
|---|---|
| Online | poll `/quotes` every 1 s while the quotes screen is visible; `/account` on open and after every mutation |
| Network lost | keep the last snapshot, show a "stale since HH:mm" badge, disable submit |
| Order in flight | one idempotency key per ticket, retried only with the same key |
| Market closed (`quotes: []`) | show "market closed", never an error banner |

The stale badge is not cosmetic: a trader must never believe a 20-minute-old
price is live.

## 5. Milestones

**M1 — shell that signs in and shows live quotes.**
Project scaffold, theme, login (server picker, password, step-up), persistent
session, quotes list with 1 s polling, account strip, offline cache, stale badge.
Acceptance: cold start to quotes < 2 s on a warm cache; login survives app kill;
airplane mode shows the last quotes with a stale badge.

**M2 — trading.** Order ticket (market + limit), SL/TP, idempotent submit,
positions list, close and partial close. Acceptance: an order placed from the app
appears in the web terminal, and vice versa.

**M3 — chart.** Native candlestick rendering from `/api/trading/candles`, symbol
search, favourites, timeframe switching. Acceptance: no WebView, 60 fps scroll.

**M4 — parity and settings.** History with filters, alerts, preferences, "more"
screen, logout, active-account switching.

**M5 — distribution.** FCM push, in-app update via Play, release signing with the
existing keystore, and the old WebView app (`terminal-app/`, already removed)
is retired.

## 6. Risks

| Risk | Mitigation |
|---|---|
| Charting is the largest single piece | M3 only; until then deep-link the chart tab to the web terminal or ship a simplified line chart |
| Two UIs drift apart | Freeze new features on the WebView app; native becomes the only target once M2 lands |
| Session model mismatch | The native jar stores `pft_trader_session` exactly as the browser does; `/api/auth/me` renewal already works per request |
| Cleartext for LAN development | `manifestPlaceholders["pftCleartext"]` is only `true` when `-PpftApiBase` starts with `http://` |
| Losing the update path | Keep the existing signed keystore; the native release reuses `applicationId com.pft.terminal` |
