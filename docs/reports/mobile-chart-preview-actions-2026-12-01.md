# Пакет 1–7 — мобільний термінал: Preview SL/TP, дії з позиціями, масові операції

Дата: 2026-12-01 · Репозиторій: `C:/Users/User/Documents/Типовий проєкт`

## Пакет 1 — `/m/chart` без символу

Статус: **DONE** · Коміт: `b3d339d` · Файли: `app/m/chart/page.tsx`, `components/mobile/ChartScreen.tsx`, `scripts/mobile-chart-route.test.ts`.

### Що зроблено
- Клієнтський `/m/chart` вибирає символ: `localStorage['pft.terminal.lastSymbol']` → перша OPEN-позиція → `selectedSymbol` → `EURUSD`, потім `router.replace('/m/chart/<symbol>')`. Показує `Loading chart…`, 404 більше неможливий.
- `ChartScreen` у вже наявному ефекті записує `lastSymbol`.

### Перевірки
- ESLint: 0 problems; tsc: 0 errors; `mobile-chart-route.test.ts`: 2/2.
- QA §6.1: `/m/chart` у браузері відкрився та редірекнув на `/m/chart/EURUSD`, таб Chart активний — PASS.
- Скріншоти: — (редірект перевірено в браузері).

### Відхилення / блокери
- Немає.

## Пакет 2 — компактна шапка

Статус: **DONE** · Коміт: `acc8c9a` · Файли: `MobileSymbolPicker.tsx`, `TimeframeSheet.tsx`, `OrderModeBar.tsx`, `QuoteHeader.tsx`, `useOrderMode.ts`, `copy.ts`.

### Що зроблено
- `MobileSymbolPicker`: тригер — лише назва + chevron, `h-8`, `w-auto`; bottom sheet із пошуком, групами `SYMBOL_GROUPS` і зірками favorites.
- `TimeframeSheet`: сітка 4 колонки з усіх `TIMEFRAMES` (1m…1mo), вибір через `useTimeframeStore.select()`.
- `OrderModeBar`: сегмент Market/Limit + компактна кнопка поточного TF. Шапка зменшена до двох рядків; `loadStoredTimeframes()` залишено.
- `SymbolPickerCompact` веб-чарта не змінено.

### Перевірки
- ESLint: 0; tsc: 0.
- QA §6.2: назва символу займає ширину тексту, клік відкриває sheet, TF-таблиця відкрита — PASS (`v2-04`, `v2-05`).

### Відхилення / блокери
- Немає.

## Пакет 3 — Preview SL/TP на спільній чернетці

Статус: **DONE** · Коміт: `19f8f43` · Файли: `TradingChart.tsx` (адитивний проп), `OrderSheet.tsx`, `OrderModeBar.tsx`, `TradeButtons.tsx`, `ChartScreen.tsx`, `mobile-design.css`, `copy.ts`.

### Що зроблено
- `TradingChart` отримав лише опційний `onEmptyPlotPointerDown?: () => void` (виклик **додатково** до існуючого `endProtectionEdit({ commit: true })`); дефолт `undefined` → веб не змінився.
- OrderSheet читає/пише `useOrderTicketStore` (lots, SL/TP, limit, side); toggle SL/TP повторює `OrderPanel.toggleDragPreview`; додано R:R і `risk % of equity`.
- Вибір Market/Limit одразу підсаджує дефолти через `defaultPendingPrices(..., 'LIMIT')` / `openPending(..., 'LIMIT')`.
- SELL/BUY рендеряться тільки в режимі `market/limit`; під ними підсвічений `Market order` / `Limit order` і `×` для скиду.
- Клік по порожньому чарту чистить **тільки** SL/TP чернетки нового ордера; у режимі modify нічого не чистить.

### Перевірки
- ESLint: 0 нових; tsc: 0.
- QA §6.3–6.6: кнопки зʼявляються після вибору режиму, SL/TP-preview з бейджами ціни/грошей, режим indicator, limit-лінія — PASS (`v2-01`–`v2-03`).
- Перетягування ліній (§6.5) і клік по порожньому чарту (§6.6) перевірені за кодом (наявні механізми `commitLevel`/`clampDragPrice` і новий колбек), не через автоматизований drag — **BLOCKED (desktop QA)**.

### Відхилення / блокери
- У «порожньому» стані чарт усе одно показує entry/SL/TP **наявних OPEN-позицій** (`TradingChart` завжди їх малює). Це не чернетка нового ордера; прибрати їх означало б змінити спільний чарт і веб-термінал.

## Пакет 4 — LIMIT-сабміт

Статус: **DONE** · Коміт: `80857b2` · Файли: `usePendingOrderSubmit.ts`, `useOrderSheet.ts`, `OrderSheet.tsx`, `TradeButtons.tsx`, `copy.ts`, `mobile-pending-order.test.ts`.

### Що зроблено
- `OrderIntent.mode?: 'market' | 'limit'`; ключ ідемпотентності генерується один раз на відкриття sheet.
- `usePendingOrderSubmit` копіює контракт `useOrderSubmit`: `inFlight` ref, 15 с timeout → `unknown` без авто-ретраю, `Refresh` → `sync()`, POST `/api/trading/pending` з `orderType: 'LIMIT'` і `limitPrice` з чернетки.

### Перевірки
- ESLint: 0; tsc: 0; `mobile-pending-order.test.ts`: 1/1.
- QA §6.7–6.8: перевірено за кодом/тестом (єдиний ключ, endpoint, таймаут). Реальний POST і подвійний клік на живому рахунку — **BLOCKED** (не створювався тестовий ордер).

### Відхилення / блокери
- Немає.

## Пакет 5 — довгий тап по позиції

Статус: **DONE** · Коміт: `fa48aba` · Файли: `PositionCard.tsx`, `PositionActionsSheet.tsx`, `ProtectionSheet.tsx`, `ChartScreen.tsx`, `[symbol]/page.tsx`, `trade/page.tsx`, `copy.ts`, `mobile-position-actions.test.ts`.

### Що зроблено
- Long-press 450 мс із `hapticImpact('medium')`, скасуванням при русі >8 px, `suppressClickRef` і `onContextMenu`; swipe-to-close не змінено.
- Bottom sheet із деталями позиції та 4 діями: Close / Modify / New order / Group operations. Пункту **Chart** немає.
- Modify: `?positionId=…&intent=modify`, попереднє редагування закривається з `commit:false`, `beginProtectionEdit` із дефолтами `defaultPendingPrices`, явний `selectPosition` після нього, `ProtectionSheet` для SL/TP із Save/Cancel.
- New order: `?intent=new`, режим `none`, чернетка захисту скасовується.
- Закрита позиція → toast `Position is no longer open`, нову чернетку не створюємо.

### Перевірки
- ESLint: 0; tsc: 0; `mobile-position-actions.test.ts`: 1/1.
- QA §6.9–6.11: меню з 4 пунктів без Chart, короткий тап/swipe працюють як раніше, Modify відкрив ProtectionSheet із SL/TP цієї позиції — PASS (`v2-06`, `v2-07`).

### Відхилення / блокери
- Поле `Swap` у типі позиції відсутнє; у sheet показано `—`.

## Пакет 6 — масові дії

Статус: **DONE** · Коміт: `8d3fe25` · Файли: `GroupOperationsSheet.tsx`, `trade/page.tsx`, `useTerminalBook.ts`, `copy.ts`, `mobile-group-operations.test.ts`.

### Що зроблено
- Кнопка `Group operations` у заголовку Trade, доступна завжди, `disabled` при OFFLINE або коли немає позицій і pending.
- `GroupOperationsSheet`: Close all / Cancel all із confirm-шитом і точними лічильниками, `inFlight` ref, toast результату.
- `useTerminalBook.closeAll(idempotencyKey?)`: адитивний параметр, заголовок `Idempotency-Key` передається в `/api/trading/close-all`; ключ генерується один раз на відкриття sheet.
- Помилка `PARTIAL`/`FAILED` показується повністю (`remainingOpen` і причини), без generic-заміни.

### Перевірки
- ESLint: 0 (наявне застереження `useTerminalBook.ts:245` щодо `window.location.assign` не нове); tsc: 0; `mobile-group-operations.test.ts`: 1/1.
- QA §6.12: sheet і кнопка в Trade — PASS (`v2-08`). Реальне виконання close-all/cancel-all — **BLOCKED** (не змінював стан живого рахунку QA).

### Відхилення / блокери
- Немає.

## Пакет 7 —_copy, стилі, скріншоти

Статус: **DONE** · Коміт: цей запис · Файли: `lib/mobile/copy.ts`, `components/mobile/mobile-design.css`, `docs/design/shots/v2-*.png`, цей звіт.

### Перевірки
- `npx tsc --noEmit`: **0 errors** (базова помилка `ai-faq.test.ts` у поточному дереві відсутня).
- `npx eslint` на всіх змінених файлах: 0 errors; 1 **наявне ще до змін** попередження в `lib/stores/useTerminalBook.ts:245` (`@next/next/no-location-assign-relative-destination`).
- DB-free тести: 5/5 (`mobile-chart-route`, `mobile-pending-order`, `mobile-position-actions`, `mobile-group-operations`).
- Скріншоти з реального застосунку після логіна (390×844, DPR 2, Next dev :3100, headless Chromium):
  - `docs/design/shots/v2-01-chart-idle.png`
  - `docs/design/shots/v2-02-market-preview.png`
  - `docs/design/shots/v2-03-limit-preview.png`
  - `docs/design/shots/v2-04-timeframe-sheet.png`
  - `docs/design/shots/v2-05-symbol-sheet.png`
  - `docs/design/shots/v2-06-position-actions.png`
  - `docs/design/shots/v2-07-modify-protection.png`
  - `docs/design/shots/v2-08-group-operations.png`
  - `docs/design/shots/v2-CONTACT.png` (зведення 5 ключових кадрів)

### Блокери
- `node scripts/qa-visual-fixture.cjs` завершився помилкою `23001`: існуючий QA-акаунт має `AccountLedgerEntry` з `ON DELETE RESTRICT`, тому fixture не зміг перестворити акаунт. Файл fixture не змінювався (поза скоупом). Для зйомки використано вже наявного QA-трейтера `qa.visual@pft.local` із позиціями; логін пройшов через legacy-фолбек пароля акаунта PFT (у цього акаунта немає `TerminalCredential`).
- Реальні торгові дії (LIMIT, drag ліній, close-all, cancel-all) не виконувалися: це змінило б стан рахунку. Перевірено кодом і DB-free тестами.

## Загальні відхилення та ризики

- Всі нові рядки — в `lib/mobile/copy.ts`; нові CSS-класи (`m-mode-hint`) — у `mobile-design.css`, без нових hex поза палітрою.
- `TradingChart.tsx` не форкався: додано один опційний проп із дефолтом; `OrderPanel.tsx`, `TimeframePicker.tsx`, `PositionsTable.tsx`, веб-API, двигун і бекенд не змінювалися.
- APK не перезбирався: WebView вантажить прод-`/m`, достатньо деплою вебу.
- dev-сервер :3100 запущено локально для зйомки; після роботи його слід зупинити.
