# PFT Terminal — native (Kotlin / Compose)

The native Android terminal app (Kotlin / Compose). The former Capacitor
WebView app (`../terminal-app/`) and the `/m` web shell were removed on
2026-12-16; this is the only mobile client. Architecture and milestones:
`../docs/native-app-plan.md`.

Status: **M1 + M3** — sign-in, live quotes, account header, offline cache,
native candlestick chart (symbol search, favourites, timeframes, pan/zoom,
drag the price axis to scale the price range, double-tap to auto-fit),
trading from the chart: BUY/SELL bar, market and pending ticket (LIMIT / STOP /
STOP_LIMIT), SL/TP preview lines draggable on the chart, position actions
(close, partial close, modify SL/TP), pending order price edit/cancel, bulk
close/cancel, free **demo challenge accounts** created from the Account tab
(pick size, 1-Step/2-Step and drawdown mode; switch between accounts; demo
accounts carry a DEMO badge and are funded on pass), and the **History** tab
(closed trades with realised P&L, entry/exit prices, close reason, win rate
and All / Wins / Losses filters, polled from the account book). Trading panels
open as a draggable sheet over the chart, and trade actions play calm sound
cues. The app opens
straight into the terminal: guests land on the live chart and sign in from the
**Account** tab.

## Build

```bash
cd terminal-native

# Production origin (default)
./gradlew assembleDebug

# Against a local dev stack on the same Wi-Fi
./gradlew assembleDebug -PpftApiBase=http://192.168.0.123:3000
```

The APK lands in `app/build/outputs/apk/debug/app-debug.apk`.

`JAVA_HOME` must point at a JDK 17–21 (this machine has
`C:\Program Files\Java\jdk-19.0.2+7`). JDK 23 is the shell default and AGP
rejects it.

## Install

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Debug builds use the `com.pft.terminal.debug` application id, so they install
**alongside** the WebView app instead of replacing it.

## Sign in

There is no login gate. The app opens into the terminal shell: a visitor lands
on the Chart tab, which reads the public candles endpoint and stays fully
interactive (symbols, timeframes, pan/zoom, favourites). Quotes, the account
book and trading need a trader session, so in guest mode the Trade tab shows a
preview card and the chart's trade dock offers a "Sign in" button; both jump to
the **Account** tab, where the login form lives. Once signed in, the Account tab
shows the trader, the active account and a sign-out button, and the app jumps to
the Trade tab. Session expiry drops the shell back to guest mode without a
separate screen.

The native app uses the terminal login, not the website login:

| Field | Value (local demo data) |
|---|---|
| Login | `5100982140` (the account's `mt5Login`) |
| Server | `PFT-Demo-Server` |
| Password | `TRADER_DEMO_PASSWORD` from `.env.development.local` |

The server field is a picker backed by `/api/auth/terminal-servers`: the list is
cached locally so the picker opens populated, refreshes when the Account tab is
opened, and offers Retry plus manual entry if the request fails. The last chosen
server is remembered across launches. The list matches the accounts that exist
in the database.

## Demo accounts

The Account tab is also the account switcher and the demo builder. The phone
computes none of it: `GET /api/accounts/demo` returns the available sizes,
challenge types, drawdown modes and the trader's demo usage (`active / limit`);
`POST /api/accounts/demo` validates the selection server-side and provisions a
real Challenge row on the trading server with `isDemo: true`. The app only sends
`{ planSize, challengeType, drawdownMode }` and renders the server's answer.

- A demo account is a full Challenge (1-Step or 2-Step, trailing or static
  drawdown, same sizes as paid tiers) on simulated funds. It trades through the
  same engine and can be passed to **Funded** like a paid account — funding is
  automatic on pass, without a KYC gate.
- Demo money can never be withdrawn: payouts are refused server-side with
  `DEMO_ACCOUNT`, and demo accounts are excluded from payout progress,
  certificates, KYC gates, public funded stats and paid allocation limits.
- Up to 3 active demo accounts per trader. Active, passed and funded demo
  accounts count toward the cap; a breached demo account leaves the active
  count and frees a slot. Switching to another account drops the previous book
  from memory and cache, and the choice is persisted with
  `POST /api/terminal/active-account`.
- Demo accounts show an amber `DEMO` tag in the account list, the Trade header
  (`EQUITY · DEMO`), the chart's equity strip and the Account card, with a note
  that simulated funds are not withdrawable.

## Design

Tokens live in `ui/theme/Theme.kt`; shared surfaces in `ui/components/Surfaces.kt`.
The rules that keep the screens consistent:

- **Monochrome on purpose.** Blue→violet gradients and indigo buttons are the
  default "AI look"; a trading terminal cannot read as a template. The base is
  graphite, layers are separated by hairline borders, and white is the only
  interactive accent.
- **Colour is information.** Green/red only ever mean up/down or inside/outside
  a risk allowance (`PftColors.risk`); amber means stale data. Nothing
  decorative is tinted.
- **Type is Inter**, bundled in `res/font` — the closest free match to Apple's
  SF Pro. One face for everything; numbers use tabular figures (`tnum`) via
  `NumericStyle` so a ticking price never shifts the row.
- **Motion is short and directional.** Stage changes cross-fade (260 ms), tabs
  slide an eighth of the width in the direction of travel, quotes flash on tick
  and `animateItem()` handles reordering, chips and risk bars animate their
  state, and the tab bar tells selection apart by tint and a small glyph scale.
- **Bottom bar is real Liquid Glass, built on the Kyant Backdrop library**
  (`io.github.kyant0:backdrop`, `github.com/Kyant0/AndroidLiquidGlass`).
  `ui/components/LiquidGlass.kt` wraps the library modifiers; the screens
  record themselves into a `rememberLayerBackdrop { drawRect(gradient); drawContent() }`
  and the floating capsule draws that backdrop through `vibrancy()` +
  `blur(8 dp)` + `lens(24 dp, 24 dp)` (RuntimeShader edge refraction), with a
  42 % dark surface over it for legibility. The selected-tab pill is a second
  glass lens: `lens(10 dp, 14 dp, chromaticAberration = true)`, a white 10 %
  lift, `Highlight.Default`, `Shadow.Default` and an inner shadow, springing
  between slots. RenderEffect needs Android 12 (API 31) and the lens shader
  Android 13 (API 33); below that — and under high contrast — the bar falls back
  to a near-opaque surface, and Reduce Motion snaps the pill. Content runs under
  the bar on purpose (`Scaffold` reserves only the top inset; the list pads its
  own bottom), because glass with nothing behind it is just a panel.
- **Launcher icon is the prompt, made trading** (concept 04C, "ticker pair"):
  a white chevron with a white and a green candle, drawn in
  `res/drawable/ic_launcher_foreground.xml` over the graphite backdrop. It
  ships as an adaptive icon with a monochrome layer for Android 13+ themed
  icons, plus legacy PNGs for API 24–25. Sources: `icon-concepts/04c-ticker-pair.*`.
- **`design-preview.html`** is a static render of the same tokens — open it in a
  browser to review the look without installing the APK.

## What "offline" means here

Quotes and the account snapshot are cached in DataStore. When a poll fails the
last snapshot stays on screen and the header shows `STALE HH:mm`. Orders are not
queued offline — a queued order would fill at a price the trader never saw.

## Trading from the chart

The phone stays a thin client: every order, close and protection change goes to
the same `/api/trading/*` endpoints the web terminal uses, with the bid/ask the
ticket displayed attached as `quote` so the server can reject a stale fill.
There is no offline queue.

- **Trade bar** under the chart: SELL at bid, spread in points, BUY at ask,
  plus equity/free-margin strip. Disabled when the account status is not
  tradable or the server flags a valuation hold. Above it sits a row of
  Market / Limit / Stop / Stop Limit tabs — one tap opens the sheet already set
  to that kind.
- **Trading sheet** (`ui/chart/TradingSheet.kt`): every trading panel (ticket,
  position, protection editor, pending editor) opens as a draggable bottom
  sheet that overlays the chart instead of squeezing it. The sheet covers at
  most ~58 % of the chart area, has a drag handle (the panel header drags too),
  and a downward swipe collapses it back to the dock; the floating glass tab
  bar slides away while a sheet is open. The chart keeps its height and is told
  how much is covered (`bottomInsetPx`), so candles, the price axis and the
  SL/TP lines re-fit into the visible part above the sheet and stay draggable.
- **Ticket** (`ui/chart/TicketPanel.kt`): side switch, Market / Limit / Stop /
  Stop Limit, lots stepper + 0.01/0.10/0.50/1.00 presets, a linked USD margin
  field, SL/TP cards with projected `$` result, entry, risk % of equity, R:R,
  and the "Preview SL/TP on chart" switch. The header and confirm button are
  pinned; only the fields scroll. Retries of the same ticket reuse one
  `Idempotency-Key`.
- **Sound cues** (`ui/SoundEffects.kt`, `res/raw/cue_*.wav`): calm sine chimes
  played through SoundPool on the media stream — rising two notes when a market
  order fills, falling two notes when a position closes, one soft note when a
  pending order is placed, a quiet falling pair when one is cancelled, a tiny
  tick when SL/TP or a pending price is saved, and a muted low double pulse
  when an action is rejected. The Account tab has a "Sound cues" switch
  (SharedPreferences, on by default).
- **Chart levels** (`ui/chart/CandleChart.kt`, `ChartTrading.kt`): SL orange,
  TP green, pending entry blue (buy limit) / rose (sell limit) / amber (stop).
  Dragging a level on the chart updates its field live; pinch zoom and pan
  still work everywhere else. Passive SL/TP lines of open positions on the
  symbol are drawn dimmed when no preview is active.
- **Price axis** (`CandleChart.kt`): the right-hand price scale is its own
  control — a vertical drag there stretches (drag down) or squeezes (drag up)
  the vertical scale from 4x zoomed in to 4x zoomed out, keeping the price
  under the finger in place. The scale is automatic around the visible candles
  otherwise; a double tap on the plot returns it to auto-fit.
- **Open book strip**: chips for positions and pending orders on the current
  symbol; tap one for its panel. The overflow menu has close-all and
  cancel-all.
- **Position panel**: floating P&L, close (confirm), partial close by 25/50/75%
  or lots, and SL/TP editing where the lines are draggable on the chart.
- **Pending panel**: edit the entry price (draggable on the chart) or cancel.
- Client-side previews (margin, pip value, SL/TP P&L, validation messages)
  mirror `lib/constants/symbols.ts` and `lib/trading/validation.ts`; the server
  remains the source of truth for every fill and rejection.

## Trade history

The History tab reads the account book's `history` array — the server returns the
last 50 closed trades (`TradeHistory`) with the net realised `pnl`, entry/exit
prices, lots, side, close reason and timestamps. Nothing is recomputed on the
phone: the summary card (realised P&L, win rate, wins/losses) is just a sum and
count over those rows. The poller runs only while the tab is on screen (5 s, same
as the account book), paints the cached book first, marks the header `STALE` when
the last read fell back to cache, and offers Retry on error. Guests see a
sign-in prompt instead of an empty list.

## Performance notes

- **State is collected per tab, not in the shell** (`ui/AppRoot.kt`). The shell
  only reads the session, the tab index and `ChartViewModel.sheetOpen` (a
  derived boolean); quotes, candles and the account book are collected inside
  `TradeTab` / `ChartTab` / `HistoryTab` / `AccountTab`. A 1 s quote tick
  therefore never recomposes the shell, the glass tab bar or the screen that
  is scrolling. Session expiry is watched as a flow, not as composition state.
- **Tabs switch in one frame** (`when (tab)` instead of `AnimatedContent`). A
  slide/cross-fade keeps the outgoing screen composed next to the incoming one
  and makes the glass backdrop re-record both every frame — the tab bar pill
  still animates.
- **Tick-driven visuals stay in the draw phase**: the quote-tile flash reads its
  `Animatable` inside `drawBehind`, the live dot pulses through
  `graphicsLayer { alpha }`, and text styles are file-level constants. None of
  them recompose per frame; tiles have no `animateItem` placement animation.

## Known gaps in M1

- `quotes: []` is a valid server answer (market closed, e.g. weekends). The list
  then shows "No prices available", not an error.
- The APK is ~20 MB because `material-icons-extended` is compiled in without R8
  shrinking. Enabling minification for release and dropping to the core icon set
  is part of M5.
- No push, no in-app update. All four tabs are implemented; there is no separate
  "More" screen — account switching and demo creation live in the Account tab.
- A fresh local database has no tick history, so the chart shows "Building
  history" until the tick store fills — candles are aggregated server-side from
  live ticks, never synthesised on the client. Candle `time` is Unix **seconds**.
