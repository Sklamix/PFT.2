# PFT Terminal — native (Kotlin / Compose)

The native replacement for the Capacitor WebView app in `../terminal-app/`.
Architecture and milestones: `../docs/native-app-plan.md`.

Status: **M1 + M3** — sign-in, live quotes, account header, offline cache,
native candlestick chart (symbol search, favourites, timeframes, pan/zoom).
Order ticket, history and settings are not here yet.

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

The native app uses the terminal login, not the website login:

| Field | Value (local demo data) |
|---|---|
| Login | `5100982140` (the account's `mt5Login`) |
| Server | `PFT-Demo-Server` |
| Password | `TRADER_DEMO_PASSWORD` from `.env.development.local` |

The server list comes from `/api/auth/terminal-servers`, so it always matches the
accounts that exist in the database.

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
- **Bottom bar is iOS 26 "Liquid Glass".** A floating capsule inset from the
  edges, translucent so the list scrolls underneath, a lit top rim, and a
  second glass pill that springs to the selected slot. Content runs under it
  on purpose (`Scaffold` reserves only the top inset; the list pads its own
  bottom), because glass with nothing behind it is just a panel.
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

## Known gaps in M1

- `quotes: []` is a valid server answer (market closed, e.g. weekends). The list
  then shows "No prices available", not an error.
- The APK is ~20 MB because `material-icons-extended` is compiled in without R8
  shrinking. Enabling minification for release and dropping to the core icon set
  is part of M5.
- No push, no in-app update, no order ticket yet.
- A fresh local database has no tick history, so the chart shows "Building
  history" until the tick store fills — candles are aggregated server-side from
  live ticks, never synthesised on the client. Candle `time` is Unix **seconds**.
