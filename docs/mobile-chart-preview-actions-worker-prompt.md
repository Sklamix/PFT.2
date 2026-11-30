# Промпт для воркера: мобільний термінал — Preview SL/TP, дії з позиціями, масові операції

> Один послідовний промпт. Виконуй пакети **в порядку §5**, коміт на кожен пакет.
> Джерело істини для стилю — `docs/design/mobile-terminal-redesign-2026-11-30.md` і
> `components/mobile/mobile-design.css`. Для бізнес-логіки — веб-термінал, не вигадуй нових правил.
> У кінці — звіт за шаблоном §8 **зі скріншотами** (§7).

---

## §0. Контекст

Репозиторій: `C:/Users/User/Documents/Типовий проєкт`
Стек: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Zustand ·
`lightweight-charts` · Capacitor 8. APK — це WebView на прод-`/m`, тому APK перезбирати
не потрібно: досить задеплоїти код.

Поточний стан (перевірено, не переперевіряй навмання):

| Що | Де | Стан |
|---|---|---|
| 5 табів, новий дизайн | `components/mobile/mobile-design.css`, `components/mobile/AppTabBar.tsx` | працює |
| Чарт-застосунок | `app/m/chart/[symbol]/page.tsx` → `components/mobile/ChartScreen.tsx` | **`/m/chart` без символу → 404** |
| Шапка чарта | `components/mobile/QuoteHeader.tsx` | 6-сегмент M1–D1 + `SymbolPickerCompact` 210 px |
| Кнопки SELL/BUY | `components/mobile/TradeButtons.tsx` | завжди видимі |
| Ордер-шит | `components/mobile/OrderSheet.tsx` | локальний стейт, тільки MARKET |
| Картка позиції | `components/mobile/PositionCard.tsx` | тільки swipe-to-close, тап нічого не робить |
| Trade | `app/m/trade/page.tsx` | закриття однієї позиції + cancel pendings |
| Масові дії | `useTerminalBook.closeAll()`, `.cancelAll()` | в сторе є, у мобільному UI — немає |

Замовник просить чотири правки:

1. Таб **Chart** без вибраної пари не має скидатися на 404.
2. Перенести **Preview SL/TP з оригінального терміналу ПОВНІСТЮ** в мобільний chарт:
   - 2.1 ряд таймфреймів займає занадто багато місця → на нього ставимо **Market / Limit**;
     таймфрейми — у таблицю вибору, що відкривається на екрані;
   - 2.2 вибір символу занадто великий → зменшити до ширини назви символу;
   - 2.3 прибрати постійно видимі SELL/BUY: спочатку приховані, з'являються після вибору
     Market/Limit зверху; під ними — підсвічений режим, що саме обрано;
   - 2.4 вибір Limit/Market одразу відкриває Preview SL/TP; клік по порожньому місцю
     чарта скидає SL/TP.
3. Довгий тап по відкритій позиції відкриває меню дій: **Close / Modify / New order /
   Group operations**. Кнопку **Chart** у це меню **НЕ додавати**.
4. Масові дії (наприклад, закриття позицій) — окремо в розділі **Trade**.

---

## §0.1. Рішення, прийняті замість уточнення

Якщо код суперечить таблиці — не міняй рішення, напиши про це в звіті (§8).

| # | Рішення | Підстава |
|---|---|---|
| 1 | `/m/chart` редіректить на останній відкритий символ (`localStorage: pft.terminal.lastSymbol`), далі — символ першої OPEN-позиції, далі `EURUSD` | таб має завжди відкривати чарт, а не 404 |
| 2 | Єдине джерело правди чернетки ордера — наявний `useOrderTicketStore` | `TradingChart` уже читає звідти SL/TP/limit/lots і малює preview-лінії; новий стор дублювати не можна |
| 3 | Режим = `none / market / limit`. Початковий `none`: кнопок і ліній нет | прямо за 2.3 |
| 4 | SL/TP для market-прев'ю рахуємо тим самим `defaultPendingPrices(symbol, side, entry, 'LIMIT')`, що й у вебі (`OrderPanel.toggleDragPreview`) | "як в оригінальному терміналі" |
| 5 | LIMIT відправляємо на `POST /api/trading/pending`, MARKET — на `POST /api/trading/order` | інших маршрутів немає, бізнес-логіку не змінюємо |
| 6 | Скидання SL/TP по порожньому місцю (2.4) стосується **чернетки нового ордера**. У режимі `modify position` лишається оригінальна поведінка веба (commit при виході) | у вебі позиційні лінії комітяться, це не чернетка |
| 7 | Меню з довгого тапу — bottom sheet за референсом без пункту Chart | прямо за 3.3 |
| 8 | Масові дії = Close all positions + Cancel all pending orders | обидві вже є в сторе й на бекенді |
| 9 | Мова UI — англійська, усі рядки в `lib/mobile/copy.ts` | чинна конвенція |

---

## §1. Жорсткі правила

1. **Один пакет = один коміт.** Формат: `mobile chart N: <що зроблено>`.
2. **Не чіпай** `app/dashboard/**`, `components/dashboard/**`, `components/admin/**`,
   `components/terminal/OrderPanel.tsx`, `components/terminal/TimeframePicker.tsx`,
   `components/terminal/PositionsTable.tsx`, `app/api/trading/**`, `lib/trading/**`, `auth.ts`,
   `app/page.tsx`, `support-app/**`, `app/api/support/**`, `lib/ai/**`.
   У робочій теці є **чужий WIP** (`app/page.tsx`, `support-app/VERSION`, каталоги `app/api/support/ai/*`)
   і вже відома помилка `tsc` у `scripts/ai-faq.test.ts`. **Не виправляй і не комітуй їх.**
3. **`TradingChart.tsx` не форкати.** Дозволені лише адитивні опційні пропси з дефолтом,
   що не змінюють поведінку веба. Поточний підпис:
   `TradingChart({ compact = false, showToolbar = true }: { compact?: boolean; showToolbar?: boolean } = {})`.
4. **Не змінюй бізнес-логіку.** Маржа, ризик, ліміти, ідемпотентність — тільки через
   наявні `lib/trading/engine.ts`, валідатори й ендпоінти.
5. **Жодних нових npm-залежностей.** Жодних `alert/confirm/prompt`.
6. **Жодних нових hex-кольорів** — тільки класи з `mobile-design.css` / існуючі токени (`#4388ff`,
   `#2fd8a4`, `#fb7185`, `#f4f7ff`, `#8fa3c4`, `#526485`, `#223052`, `#0b1122`, `#02040a`).
7. Перед редагуванням файлу — прочитай його. Не вгадуй сигнатури.
8. Кожен пакет: `npx eslint <змінені файли>` → 0 problems; `npx tsc --noEmit` → **без нових**
   помилок (базова — `scripts/ai-faq.test.ts`).
9. Побачив баг поза скоупом — у звіт, не виправляй.
10. Ландшафт, графічні інструменти (тренди/Фібо), STOP / STOP-LIMIT у мобільному — **не робити**.

---

## §2. Карта файлів

**Нові:**

| Файл | Призначення |
|---|---|
| `app/m/chart/page.tsx` | редірект `/m/chart` → `/m/chart/<symbol>` (правка 1) |
| `components/mobile/MobileSymbolPicker.tsx` | компактний вибір символу у bottom sheet (2.2) |
| `components/mobile/TimeframeSheet.tsx` | таблиця вибору таймфреймів (2.1) |
| `components/mobile/OrderModeBar.tsx` | сегмент Market / Limit + поточний TF (2.1) |
| `components/mobile/PositionActionsSheet.tsx` | меню довгого тапу (правка 3) |
| `components/mobile/ProtectionSheet.tsx` | SL/TP-поля для `modify position` (3.1) |
| `components/mobile/GroupOperationsSheet.tsx` | масові дії (3.4 + правка 4) |
| `lib/mobile/useOrderMode.ts` | стейт режиму `none/market/limit` |
| `lib/mobile/usePendingOrderSubmit.ts` |submit LIMIT з ідемпотентністю/таймаутом |

**Змінювані (адитивно):**

| Файл | Що саме |
|---|---|
| `components/mobile/ChartScreen.tsx` | читає `?positionId=&intent=`, пише `lastSymbol`, нові компоненти, умовні кнопки |
| `components/mobile/QuoteHeader.tsx` | замінити сегмент TF і 210-пільний пікер на нові компоненти |
| `components/mobile/TradeButtons.tsx` | рендер тільки в режимі `market/limit` + індикатор режиму |
| `components/mobile/OrderSheet.tsx` | перейти на `useOrderTicketStore`, додати LIMIT і R:R |
| `lib/mobile/useOrderSheet.ts`, `lib/mobile/useOrderSubmit.ts` | розширити `OrderIntent`/submit режимом, не ламаючи MARKET |
| `components/mobile/PositionCard.tsx` | long-press callback (не ламає swipe) |
| `app/m/trade/page.tsx` | кнопка Group operations + підключення sheet |
| `components/terminal/TradingChart.tsx` | **єдиний** адитивний проп `onEmptyPlotPointerDown?` |
| `lib/mobile/copy.ts`, `components/mobile/mobile-design.css` | нові рядки й класи |

---

## §3. Точна поведінка

### 3.1. Правка 1 — `/m/chart` без символу

- Створи `app/m/chart/page.tsx` (клієнтський): на маунті вибирає symbol у такому порядку:
  1. `localStorage['pft.terminal.lastSymbol']`, якщо це валідний `getSymbol(id).available`;
  2. перший `position.status === 'OPEN'` із `useTerminalBook.positions`;
  3. `useTradingStore.getState().selectedSymbol`;
  4. `'EURUSD'`.
- `router.replace('/m/chart/' + encodeURIComponent(symbol))`. Покажи `m-eyebrow`
  «Loading chart…» на темному фоні, поки йде редірект. **404 більше ніколи.**
- У `ChartScreen` зберігай вибраний символ у `pft.terminal.lastSymbol` у вже наявному
  `useEffect(() => setSelectedSymbol(symbol), …)` — додай рядок, не новий ефект.
- Таб Bar href `/m/chart` **не міняй**.

### 3.2. Правка 2 — Preview SL/TP і нова шапка чарта

#### Шапка (2.1 + 2.2)

- `QuoteHeader`: залиши рядок `symbol + LIVE`. Замість `SymbolPickerCompact` постав
  `MobileSymbolPicker`: тригер — **лише назва символу + маленький chevron**, `w-auto`,
  висота 32 px, без фіксованих 210 px. Клік відкриває bottom sheet з пошуком,
  групами з `SYMBOL_GROUPS` і зірками з `useFavoritesStore`; вибір →
  `setSelectedSymbol(next)` + `router.replace('/m/chart/' + next)`.
  `SymbolPickerCompact` у `components/terminal/SymbolPicker.tsx` **не змінюй** — ним
  користується веб-чарт (`TradingChart.tsx:1206`).
- Замість 6-сегментного рядка M1–D1 постав `OrderModeBar`:
  - сегмент `[Market] [Limit]` — режим з `useOrderMode`;
  - праворуч компактна кнопка поточного TF (`M15 ▾`) — відкриває `TimeframeSheet`.
- `TimeframeSheet`: bottom sheet, таблиця/сітка 4 колонки з **усіх** `TIMEFRAMES`
  (`lib/terminal/candles.ts`: 1m…1mo), обраний — підсвічений; запис через
  `useTimeframeStore.select()`. Залиш виклик `loadStoredTimeframes()` у QuoteHeader.
  Кастомний TF і favorites-редагування — поза скоупом.
- Висота шапки має зменшитися: чарт отримує більше місця. `h-[calc(100dvh-…)]`
  у `ChartScreen` лишається, `TradingChart` лишається `compact showToolbar={false}`.

#### Режим і кнопки (2.3)

- `lib/mobile/useOrderMode.ts`: zustand `{ mode, setMode, reset }`, `mode: 'none' | 'market' | 'limit'`.
  При зміні символу (`ChartScreen` effect) викликай `reset()` і `resetForSymbol(symbol)` —
  чернетка не має переїжджати на іншу пару.
- `TradeButtons`: якщо `mode === 'none'` — **не рендерити нічого** (чарт отримує весь простір).
  Інакше рендерити наявні дві кнопки + під ними рядок `m-mode-hint`:
  `Market order` / `Limit order`, підсвічений кольором режиму, з маленьким `×` для скиду
  (`reset()` + очищення SL/TP). Жодного нового маршруту.
- Кнопка SELL/BUY у режимі `limit`: `setSide` → `openPending(symbol, side, entry, 'LIMIT')`
  (перераховує limit + SL/TP під новий бік), потім відкриває `OrderSheet`.
  У режимі `market`: `setSide`, підсадити дефолтні SL/TP (див. ниже), відкрити sheet.

#### Preview SL/TP (2.4) — повний порт

Використовуй **наявні** механізми, не пиши нову математику:

| Що портувати | Звідки | Як у мобільному |
|---|---|---|
| Дефолтні ціни SL/TP/limit | `defaultPendingPrices()` у `lib/stores/useOrderTicketStore.ts:48` | імпортуй і викликай; для MARKET — як у `OrderPanel.toggleDragPreview` (`'LIMIT'`); для LIMIT — `openPending(..., 'LIMIT')` |
| Лінії на чарті з бейджами + грошовими risk/reward | `TradingChart.buildDraftLevels()` | вже працює, якщо заповнити `useOrderTicketStore`; `draftLots` береться з `sizeLots` — тому OrderSheet має писати lots у стор |
| Side-aware clamp (SL нижче entry для BUY, TP вище; для STOP — за поточною ціною) | `TradingChart.clampDragPrice()` | не чіпай; працює автоматично |
| Drag → оновлення поля чернетки | `TradingChart.commitLevel()` → `setTicketField` | не чіпай; працює автоматично |
| Тoggling preview по полю (перше натискання підсажує дефолт, друге — прибирає) | `OrderPanel.toggleDragPreview()` | у OrderSheet: клік по рядку SL / TP |
| Підсумок R:R і ризик % equity | `OrderPanel.ProtectionSummary()` | додай рядок у OrderSheet під SL/TP |
| Скид по порожньому чарту | mới проп | див. нижче |

- Вибір `Market` або `Limit` у `OrderModeBar` **одразу**:
  1. `setMode(mode)`;
  2. для `market`: `setOrderType('market')`, `setField('limitPrice','')`, підсадити
     `defaultPendingPrices(symbol, side, entry, 'LIMIT')` у `stopLoss`/`takeProfit`;
  3. для `limit`: `openPending(symbol, side, entry, 'LIMIT')`.
  entry = `ask` для BUY / `bid` для SELL із `useMarketData()`, фолбек `getSymbol(symbol).mockBasePrice`.
- Проп для скиду: додай в `TradingChart` опційний `onEmptyPlotPointerDown?: () => void`.
  Виклич його в наявному `onPointerDownCapture` (рядок ~1246) у гілці, де зараз
  `void endProtectionEdit({ commit: true })`, **додатково**, не замінюючи:
  ```ts
  if (onEmptyPlotPointerDown) onEmptyPlotPointerDown()
  void endProtectionEdit({ commit: true })
  ```
  Дефолт `undefined` → веб поводиться як раніше. У мобільному передай колбек, який
  чистить **тільки** `stopLoss`/`takeProfit` чернетки через `setField('stopLoss','')` /
  `setField('takeProfit','')`. Режим і `limitPrice` лишаються.
- `OrderSheet`: перестаньтримати `lotsText/stopLoss/takeProfit` у локальному `useState`.
  Читай/пиши `useOrderTicketStore` (`lotsText`, `setLotsText`, `stopLoss`, `takeProfit`,
  `limitPrice`, `setField`, `sizeLots`, `marginBudget`). Зберігай чинні перевірки
  (margin, daily loss, trailing, `confirmDisabled`, `unknown`-стан без ретраю).
  У режимі `limit` покажи додаткове поле `Limit price` і badge `Limit` у шапці замість `Market`.
- R:R: `reward = |calculatePnlUsd(symbol, side, lots, entry, tp)|`,
  `risk = |calculatePnlUsd(..., sl)|`, рядок `R:R 1 : (reward/risk)` і
  `risk X% of equity` (equity з `useMobileBook().metrics.equity`).

### 3.3. Правка 3 — довгий тап по позиції

#### PositionCard

- Додай проп `onLongPress?: (position: Position) => void`.
- У наявних pointer-хендлерах запровадь timer 450 мс на `pointerdown` (запускай тільки для
  основної кнопки/тапу), `hapticImpact('medium')` при спрацюванні. Скасовуй timer при
  `pointermove` > 8 px (це swipe-to-close), `pointerup`, `pointercancel`, `pointerleave`.
  Після спрацювання приглуши клік, який іде слідом (`suppressClickRef`), щоб card не
  «закрився» випадково. **Swipe-to-close існуючий не ламай.**
- Додай `onContextMenu` (для десктопного QA) з тим самим `onLongPress`.

#### PositionActionsSheet

- Bottom sheet, як на референсі: шапка `SYMBOL · SELL 0.10`, `entry → current`, P&L,
  `#id`, `Opened: <дата>`, `S/L`, `T/P`, `Swap` (якщо поле є в даних).
- Пункти **у такому порядку**, без іконок MT5 (свої lucide-іконки в палітрі PFT):
  1. `Close position` (червоний) → вже наявний confirm-close з `app/m/trade/page.tsx`;
  2. `Modify position` → §3.3.1;
  3. `New order` → §3.3.2;
  4. `Group operations` → §3.4.
- **Пункту `Chart` НЕМАЄ.** Жодних назв/іконок MT5.

#### 3.3.1 Modify position

- Перехід: `router.push('/m/chart/' + encodeURIComponent(position.symbol) + '?positionId=' + id + '&intent=modify')`.
- `ChartScreen` читає `useSearchParams()`: якщо є `positionId` і `intent=modify`, знайди
  позицію в `useTerminalBook.positions`. Якщо є інший активний `editingPositionId` —
  спочатку `endProtectionEdit({ commit: false })`, щоб не закомітити чужу чернетку.
  Потім `beginProtectionEdit(position.id, draft)`, де `draft` = поточні SL/TP позиції,
  а якщо їх немає — дефолти від `defaultPendingPrices(symbol, side, position.entryPrice, 'LIMIT')`
  (рівно як `defaultLevels()` у `PositionsTable.tsx:41`).
- Це має перевизначити будь-який раніше вибраний `selectedPositionId`: виклич
  `selectPosition(position.id)` **після** `beginProtectionEdit` (бо `beginProtectionEdit`
  і так ставить `selectedPositionId`, але явний виклик фіксує вимогу).
- Відкрий `ProtectionSheet`: два числові поля SL/TP, що пишуть в `updateEditDraft()`,
  кнопки `Save` → `endProtectionEdit({ commit: true })` + `sync()` і
  `Cancel` → `endProtectionEdit({ commit: false })`. Поки відкрито, `TradingChart` уже
  малює пунктирні лінії з бейджем «editing» через `protectionDraft` — не дублюй.
- Якщо позиція вже закрита на момент переходу — закрий sheet і покажи toast
  `Position is no longer open`; не створюй нову чернетку.

#### 3.3.2 New order

- `router.push('/m/chart/' + encodeURIComponent(position.symbol) + '?intent=new')`.
- `ChartScreen` для `intent=new`: `reset()` режиму (кнопки приховані згідно 2.3),
  `resetForSymbol(symbol)`, очистити `protectionDraft` через `endProtectionEdit({ commit: false })`.
  Символ = символ позиції, з якої відкрили меню.

#### 3.4 Group operations (з меню)

- Пункт відкриває той самий `GroupOperationsSheet`, що й кнопка в Trade (§3.5).
  Різниця лише в тому, хто його викликав; стан спільний.

### 3.5. Правка 4 — масові дії в Trade

- У заголовку `app/m/trade/page.tsx` (поруч із бейджем `N POSITIONS`) додай кнопку
  `Group operations` (`aria-label` англійською), доступну завжди, `disabled` якщо
  `connectionState === 'OFFLINE'` або немає ні позицій, ні pending-ордерів.
- `GroupOperationsSheet`:
  - `Close all positions (N)` → `useTerminalBook.closeAll()`;
  - `Cancel all pending (M)` → `useTerminalBook.cancelAll()`;
  - перед дією —confirm-шит із точним числом; після — toast із результатом;
  - `inFlight` ref, як у `confirmClose()`, блокує подвійний клік;
  - помилку `PARTIAL`/`FAILED` від `closeAll` показуй **повністю** (там є список
    `remainingOpen` і причини), не ховай під generic error;
  - ідемпотентність: якщо `closeAll` не передає `Idempotency-Key`, додай опційний
    параметр у сторе з дефолтом `undefined` (сігнатура лишається сумісною), а ключ
    генеруй один раз на відкриття sheet. Бекенд уже підтримує `idempotencyKeyFromRequest`.
- Після успішної масової дії залиши чинний `sync()` у сторе — новий запит не роби.

---

## §4. Контракти, які не можна міняти

| Маршрут | Використання |
|---|---|
| `POST /api/trading/order` | `{accountId, symbol, side, lots, stopLoss, takeProfit, quote}` + `Idempotency-Key`. `orderType` має бути `MARKET` (або відсутній) |
| `POST /api/trading/pending` | `{accountId, symbol, side, lots, orderType:'LIMIT', limitPrice, stopLoss, takeProfit, quote}` + `Idempotency-Key` |
| `PATCH /api/trading/protection` | `{positionId, stopLoss, takeProfit}` — тільки через `updateProtection` |
| `POST /api/trading/close-all`, `POST /api/trading/cancel-all` | тільки через-store-екшени |

Загальні правила сабміту (як у `useOrderSubmit`): 15 с timeout → `status:'unknown'`,
**без авто-ретраю**, кнопка `Refresh` викликає `sync()`. Для LIMIT скопіюй цю саму
логіку в `usePendingOrderSubmit`, замінивши URL і тіло. Клієнтський `quote` бері з
`useOrderSheet.intent.quote`; бекенд перевіряє його свіжість сам.

---

## §5. Пакети (коміт на кожен)

| # | Пакет | Коміт |
|---|---|---|
| 1 | Редірект `/m/chart`, `lastSymbol`, базовий тест маршруту | `mobile chart 1: resolve a default symbol for the chart tab` |
| 2 | `useOrderMode`, `MobileSymbolPicker`, `TimeframeSheet`, `OrderModeBar`, нова шапка | `mobile chart 2: compact header with market/limit switch and timeframe table` |
| 3 | Адитивний проп `TradingChart`, скид SL/TP, OrderSheet на сторі, R:R | `mobile chart 3: wire full SL/TP preview into the mobile order draft` |
| 4 | `usePendingOrderSubmit`, LIMIT у OrderSheet/OrderIntent | `mobile chart 4: submit limit orders with the same idempotency contract` |
| 5 | Long-press у PositionCard, `PositionActionsSheet`, Modify/New order | `mobile chart 5: long-press position actions with protected modify flow` |
| 6 | `GroupOperationsSheet`, кнопка в Trade, ідемпотентний close-all | `mobile chart 6: group operations in the trade tab` |
| 7 | Copy, CSS, ESLint/TS прогон, **скріншоти**, звіт | `mobile chart 7: copy, styles and visual QA evidence` |

---

## §6. Acceptance criteria (перевір кожен пункт)

1. `/m/chart` → 200 після редіректу; жодного 404; таб Chart активний.
2. Шапка: назва символу займає стільки, скільки текст; клік відкриває sheet; TF-кнопка
   відкриває таблицю з усіма `TIMEFRAMES`; вибір змінює свічки.
3. Початковий стан чарта: **немає** SELL/BUY, **немає** SL/TP-ліній.
4. Клік `Market` → кнопки з'являються, під ними «Market order», на чарті з'являються
   пунктирні SL/TP з бейджами ціни й грошей. Те саме для `Limit` + лінія limit price.
5. Перетягування SL/TP-лінії змінює поле в sheet і не порушує side-правил.
6. Клік по порожньому чарту → SL/TP зникли, режим і limit price лишилися.
7. LIMIT-ордер створює Pending order з тим самим `limitPrice`, що в чернетці;
   подвійний клік → один ключ ідемпотентності.
8. 15-секундний таймаут → «Order status unknown», **жодного** повторного POST.
9. Long-press (450 мс) по позиції → меню з 4 пунктами; **немає** «Chart».
   Короткий тап і swipe-to-close поводяться як раніше.
10. Modify → чарт цієї позиції з пунктирними SL/TP, навіть якщо до того редагувалась
    інша позиція. Save змінює захист; Cancel — ні.
11. New order → чарт із символом позиції, режим `none`.
12. Trade → Group operations: Close all / Cancel all працюють, PARTIAL показує деталі.
13. `npx eslint` на змінених файлах — 0; `tsc` — тільки базова помилка `ai-faq.test.ts`.
14. Скріншоти зроблені й додані в коміт (§7).

---

## §7. Скріншоти (обов'язково)

 Використовуй наявний QA-фікстур `scripts/qa-visual-fixture.cjs`
 (`node scripts/qa-visual-fixture.cjs`; обліковий запис `qa.visual@pft.local` /
 `QaTerminal!2026`), dev-сервер на 3100 і headless-браузер 390×844 DPR2 з
`C:/Users/User/AppData/Local/Temp/pwtest` (там уже встановлено `playwright-core`;
chromium: `$LOCALAPPDATA/ms-playwright/chromium-1255/chrome-win64/chrome.exe`).

Збери в `docs/design/shots/` з префіксом `v2-`:

| Файл | Що показати |
|---|---|
| `v2-01-chart-idle.png` | чарт без кнопок і без ліній |
| `v2-02-market-preview.png` | Market обрано, кнопки + SL/TP-бейджі |
| `v2-03-limit-preview.png` | Limit обрано, лінія limit + SL/TP |
| `v2-04-timeframe-sheet.png` | таблиця таймфреймів відкрита |
| `v2-05-symbol-sheet.png` | компактний пікер відкритий |
| `v2-06-position-actions.png` | меню довгого тапу |
| `v2-07-modify-protection.png` | чарт у режимі modify + ProtectionSheet |
| `v2-08-group-operations.png` | масові дії у Trade |
| `v2-CONTACT.png` | зведення 4–6 ключових кадрів (Pillow вже є) |

Скріншоти мають бути з **реального застосунку після логіна**, не з макета.
Якщо браузер/фікстура недоступні — не вигадуй: познач у звіті `BLOCKED` і причину.

---

## §8. Шаблон звіту

```md
# Пакет N — <назва>
Статус: DONE | DONE частково | BLOCKED
Коміт: <hash>
Змінені файли: <список>

## Що зроблено
- …

## Перевірки
- ESLint: <0 problems / …>
- tsc: <тільки базова помилка ai-faq.test.ts / …>
- QA-критерії §6: <які саме пройшли>
- Скріншоти: <шлях до v2-*>

## Відхилення від промпта
- <рішення, припущення, знайдені баги поза скоупом>

## Блокери
- <BLOCKED-пункти й чому>
```

---

## §9. Поза скоупом

Ландшафтна орієнтація · графічні інструменти · STOP/STOP_LIMIT у мобільному ·
редагування favorites таймфреймів · кастомні TF · редизайн веб-терміналу ·
зміна бізнес-правил ризику · генерація release-APK.
