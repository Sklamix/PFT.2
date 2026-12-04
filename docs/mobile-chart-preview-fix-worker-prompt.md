# Промпт для воркера: 5 дефектів мобільного чарта (Preview SL/TP + вибір символу)

> Один послідовний промпт. Виконуй пакети **в порядку §5**, коміт на кожен пакет.
> Джерело стилю: `docs/design/mobile-terminal-redesign-2026-11-30.md`,
> `components/mobile/mobile-design.css`. Бізнес-логіку не вигадуй — вона вже є у веб-терміналі.
> Робота стосується тільки `/m` (APK — WebView на прод-`/m`, **APK перезбирати не потрібно**).

---

## §0. Контекст і що саме зламано

Репозиторій: `C:/Users/User/Documents/Типовий проєкт`
Стек: Next.js (App Router) · React 19 · TypeScript · Tailwind v4 · Zustand ·
`lightweight-charts` · Base UI Dialog (`components/ui/sheet.tsx`) · Capacitor WebView `com.pft.terminal`.

Скріншоти замовника (підключені до запиту):

| # | Файл | Симптом |
|---|---|---|
| 1 | `clipboard-2026-12-01T13-15-43-047Z-5a5339c5.png` | ігровий чарт, селектор `EURUSD` у шапці, режим **не обраний** (ані Market, ані Limit) |
| 2 | `photo_5_2026-12-01_15-00-29.jpg` | тап по `EURUSD` відкриває список символів **на весь екран**: він не скролиться, пошук не працює, клавіатура перекриває список, вийти неможливо |
| 3 | `photo_1_2026-12-01_15-00-29.jpg` | `TP 1.09165` і `SL 1.08925` малюються, хоча **Market/Limit не обрано** і кнопок SELL/BUY немає |
| 4 | `photo_3_2026-12-01_15-00-29.jpg` | обрано `Limit`, з'являється `BUY LIMIT · PREVIEW 1.08994`; після переміщення/зуму чарта **SL/TP зникають**, лишається тільки Limit |
| 5 | `photo_2_2026-12-01_15-00-29.jpg` | режим **не обраний**, але на чарті висить самотня лінія `BUY LIMIT · PREVIEW 1.08991` |

### Перевірені причини (не переперевіряй навмання, але прочитай код перед правкою)

1. `components/mobile/MobileSymbolPicker.tsx`: `<SheetContent side="bottom" className="flex h-[72dvh] …">`.
   `components/ui/sheet.tsx` використовує Base UI Dialog: у popup автоматично фокусується перший
   фокусований елемент (пошуковий `<input>`), тому на Android одразу відкривається клавіатура.
   Разом із `Keyboard.resize: 'body'` у `terminal-app/capacitor.config.json` і scroll-lock тіла
   діалога це дає «повноекранний» штор з перекритим списком і недоступним виходом.
   Власний X у шапці відсутній (є лише дефолтний `absolute top-3 right-3` із `SheetContent`,
   який перекривається лічильником символів і/або клавіатурою).
2. `components/mobile/ChartScreen.tsx` → `clearPreview()` викликається з
   `TradingChart.onEmptyPlotPointerDown` на **ANY pointerdown** по порожньому чарту
   (`onPointerDownCapture` у `TradingChart.tsx`) і чистить `stopLoss`/`takeProfit`,
   але має `if (mode === 'none') return`. Тобто: (a) будь-який початок pan/zoom знищує
   SL/TP; (b) у режимі `none` старі значення не чистятся взагалі.
3. `lib/mobile/useOrderMode.ts`: `reset()` тільки ставить `mode: 'none'` і **не чистить чернетку**.
   `useOrderTicketStore.resetForSymbol()` має `if (get().symbol === symbol) return`, тому
   при повторному вході в `/m/chart/<той самий symbol>` і `?intent=new` старі `limitPrice`,
   `stopLoss`, `takeProfit`, `orderType: 'pending'` залишаються в сторі.
4. `TradingChart.buildDraftLevels()` малює `draft:sl`/`draft:tp`, щойно поля числові,
   **не перевіряючи режим**; `draft:limit`/`draft:stop` — щойно `orderType === 'pending'`.
   Тому stale-стор дає одночасно і «TP/SL без режиму» (фото 3), і «самотній Limit» (фото 5).
5. Перетягуванняpreview:
   - hit-area рівня — `h-3` (12 CSS px) із `touch-none`, бейдж має `pointer-events-none`;
     Випадковий тап по бейджу або повз смужку = не drag, а pan чарта + `clearPreview()`;
   - `startDrag()` приймає тільки `event.button === 0`; `endDrag()` вважає рух менше 1 px
     кліком і викликає `endProtectionEdit({commit:true})` замість `commitLevel()`;
   - `clampDragPrice()` для draft SL/TP використовує `level.draftEntry`, зафіксований на
     момент рендеру; для market-прев'ю це живий ask/bid, який змінюється кожен тік —
     тому.price може «прилипати» до поточної ціни;
   - навіть успішний `setField()` не рятує, якщо стор чиститься тим самим `clearPreview()`
     або `buildDraftLevels()` відкидає рівень через `draftSymbol !== symbol`.

**Не припускай, ніби ти знаєш точну причину №5:** спочатку інструментуй послідовність
`pointerdown → pointermove → pointerup` у емуляції touch і зніми
`useOrderTicketStore.getState()` до/після, потім виправ. У звіті напиши, яка саме
причина була основною.

---

## §0.1. Рішення, прийняті замість уточнення

Якщо код суперечить таблиці — не змінюй рішення, напиши про це в звіті.

| # | Рішення | Підстава |
|---|---|---|
| 1 | Єдине джерело істини чернетки — наявний `useOrderTicketStore`; новий стор не створювати | чарт уже читає звідти SL/TP/limit/lots |
| 2 | Режим `none` = **жодних** draft-ліній на чарті, навіть якщо в сторі залишились старі значення | фото 3 і 5 |
| 3 | Клік по порожньому чарту **не має** заважати pan/zoom. Якщо лишаємо clear-on-tap — тільки свідомий тап без руху (≤6 px, ≤350 мс, один покажчик, без wheel/pinch) | фото 4; п. 2.4 старого промпта уточнюється цим документом |
| 4 | `TradingChart.tsx` не форкати: тільки **адитивні опційні пропси з дефолтом**, що зберігають поведінку веба | веб-термінал не можна ламати |
| 5 | Для market-прев'ю ліній `limit`/`stop` не буває; для limit-прев'ю вони є разом із SL/TP | логіка `OrderModeBar` + `defaultPendingPrices` |
| 6 | Перетягування **draft**-рівнів не робить жодного requests до API; тільки `setField()` у стор | preview ≠ modification реального ордера |
| 7 | Лінійні позиційні SL/TP і веб-поведінка `endProtectionEdit({commit:true})` лишаються незмінними | це існуюча бізнес-логіка |
| 8 | Мова нових рядків — англійська, рядки в `lib/mobile/copy.ts` | чинна конвенція |
| 9 | База роботи — `origin/main`, не локальна `main` (вона `ahead 3 / behind 15` із чужими WIP) | не перетирай чужу роботу |

---

## §1. Жорсткі правила

1. **Один пакет = один коміт.** Формат: `fix(mobile): <що зроблено>`.
2. Створи чисту робочу теку з `origin/main` (`git worktree add … origin/main`), працюй там.
   Локальна `main` містить чужі коміти (`20bec60`, backlog/support) — **не ребейз, не force-push,
   не перезаписуй їх**. Коміти пуш у `origin/main` після завершення всіх пакетів.
3. **Не чіпай:** `app/dashboard/**`, `components/dashboard/**`, `components/admin/**`,
   `components/terminal/OrderPanel.tsx`, `components/terminal/TimeframePicker.tsx`,
   `components/terminal/PositionsTable.tsx`, `app/api/trading/**`, `lib/trading/**`,
   `auth.ts`, `app/page.tsx`, `support-app/**`, `app/api/support/**`, `lib/ai/**`,
   `terminal-app/android/**` (APK перезбирати не треба).
4. **`TradingChart.tsx` — тільки адитивні пропси.** Поточний підпис:
   `TradingChart({ compact = false, showToolbar = true, onEmptyPlotPointerDown }: … = {})`.
   Дозволяється додати, наприклад, `previewMode?: 'none' | 'market' | 'limit'`
   і/або `tapToClear?: boolean` із дефолтами, що відтворюють поточну поведінку веба.
   Заборонено змінювати існуючі гілки без перевірки `compact`/дефолтного шляху.
5. **Жодних нових npm-залежностей**, `alert/confirm/prompt`, нових hex-кольорів.
   Палітра — з `mobile-design.css`: `#4388ff`, `#2fd8a4`, `#fb7185`, `#f4f7ff`,
   `#8fa3c4`, `#526485`, `#223052`, `#0b1122`, `#02040a`.
6. Перед редагуванням — прочитай файл. Не вгадуй сигнатури.
7. Кожен пакет: `npx eslint <змінені файли>` → 0 problems; `npx tsc --noEmit` → без нових
   помилок; db-free тест пакета → pass.
8. Побачив баг поза скоупом — у звіт, не виправляй.
9. Не створюй реальні ордери на живому рахунку під час QA. Перевіряй стан стора/UI,
   не POST.

---

## §2. Карта файлів

| Файл | Що робити |
|---|---|
| `components/mobile/MobileSymbolPicker.tsx` | пакет 1: керований пошук, X, висота/клавіатура, скрол |
| `components/mobile/mobile-design.css` | пакети 1 і 5: `--sheet-*` / hit-area класи, без нових кольорів |
| `lib/mobile/copy.ts` | нові рядки (`clearLevels`, `search`, `close` тощо) |
| `lib/mobile/useOrderMode.ts` | пакет 2: `reset()` чистить чернетку через спільний helper |
| `lib/stores/useOrderTicketStore.ts` | пакет 2: `clearDraft()`, явне очищення в `resetForSymbol` |
| `components/mobile/ChartScreen.tsx` | пакети 2–3: передає `previewMode`, тап-vs-drag, повний reset |
| `components/mobile/TradeButtons.tsx`, `components/mobile/OrderModeBar.tsx` | пакет 2: не пересівати SL/TP після dragged-змін (не відкочувати `4fa7e9f`) |
| `components/terminal/TradingChart.tsx` | пакети 2–3–5: **адитивно** `previewMode`, tap-детекція, drag-хіт-area |
| `components/mobile/OrderSheet.tsx` | пакет 5: інпути показують актуальні значення зі стора після drag |
| `scripts/mobile-chart-preview-regression.test.ts` | новий db-free тест, пакет 5 |
| `docs/design/shots/fix-01…fix-06.png`, `docs/reports/mobile-chart-preview-fix-2026-12-01.md` | докази й звіт |

---

## §3. Детальні вимоги до правок

### Пакет 1 — вибір символу: вихід, скрол, пошук, клавіатура (фото 2)

**Поведінка, яку має побачити користувач APK (390×844, портрет):**

- Тап по `EURUSD` відкриває **bottom sheet**, а не повноекранний некерований шар:
  над шторкою видно частину чарта, висота ≤ `70dvh` у закритому стані клавіатури.
- Шторка **не фокусує** пошук автоматично: клавіатура не відкривається самим відкриттям.
  Base UI focus-менеджмент має отримати інший перший фокусований елемент
  (наприклад, видимий X у шапці до `<input>` у DOM) або явне керування initial focus.
- У шапці шторки — **явний X** з `aria-label`, видимий завжди, включно з відкритою клавіатурою.
  Закриття: X, тап по backdrop, `Escape`, апаратна Back. Після закриття фокус повертається
  на кнопку символу, шторка не блокує подальші тапи.
- Пошук: тап у поле → клавіатура → введення `xau` фільтрує до `XAUUSD` за id/name;
  `Enter` вибирає перший доступний результат; порожній результат показує
  `MOBILE_COPY.quotes.noMatches(query)`.
- Список гортається пальцем **завжди**, включно з відкритою клавіатурою: всі групи
  (`Favorites / FX / INDICES / METALS / CRYPTO`) доступні, останій елемент досяжний.
  Використай `overflow-y:auto`, `overscroll-contain`, `-webkit-overflow-scrolling:touch`,
  `touch-action:pan-y` на скрол-контейнері; жоден батько не має обрізати висоту
  (`min-h-0 flex-1`).
- Коли клавіатура відкрита, висота шторки й скрол-області перераховуються через
  `visualViewport` resize або Capacitor Keyboard events (`resize: 'body'` уже в конфігу).
  Поле введення й X не перекриваються. Не покладайся лише на `100dvh`.
- Вибір доступного символу закриває шторку, робить `router.replace('/m/chart/<id>')`
  і не змінює режим ордера (режим скидається ефектом `ChartScreen`, див. пакет 2).

**Заборонено:** прибирати focus-трап Base UI повністю, ставити `position:fixed` на список,
додавати нову бібліотеку для клавіатури, змінювати `terminal-app/**`.

**Готово, коли:** емуляція 390×844 + реальний_scenario з фото 2 відтворені,
скріншоти `fix-01-symbol-closed-keyboard.png`, `fix-02-symbol-search.png`,
`fix-03-symbol-scrolled.png` зроблені, тап X закриває шторку з клавіатурою.

---

### Пакет 2 — режим `none` = немає жодної draft-лінії (фото 3 і 5)

**Вимоги:**

1. У `useOrderTicketStore` додай `clearDraft()`:
   `limitPrice:''`, `stopPrice:''`, `stopLoss:''`, `takeProfit:''`,
   `orderType:'market'`, `pendingType:'LIMIT'`; **не** чіпай `symbol`, `side`, `sizeLots`,
   `lotsText`, `marginBudget`, `advancedOrderTypes`.
2. `resetForSymbol(symbol)` має очищати чернетку **завжди при явному виклику**
   (прибери early-return або додай окремий `forceResetForSymbol` — вибери один варіант
   і перевір усіх викликачів; заборонено лишати стан, коли той самий символ не очистився).
3. `useOrderMode.reset()` (і `setMode('none')`, якщо використовується) викликає
   `useOrderTicketStore.getState().clearDraft()`. Уникай циклічних імпортів;
   `useOrderTicketStore` не має імпортувати `useOrderMode`.
4. У `ChartScreen` на mount, `?intent=new`, символ-чейндж і виході з режиму
   викликай **один спільний** helper, а не розкидані `setField('…','')`.
5. У `TradingChart` додай опційний `previewMode?: 'none' | 'market' | 'limit'`
   (дефолт — поточний веб-шлях). Коли `previewMode === 'none'`, `buildDraftLevels()`
   повертає `[]` незалежно від вмісту store. Коли `previewMode === 'market'` — відфільтруй
   `draft:limit`/`draft:stop`. `ChartScreen` передає поточний `mode` з `useOrderMode`.
6. Не відкочуй виправлення `4fa7e9f`: перетягнуті SL/TP не пересіваються
   при відкритті `OrderSheet` і повторному тапі по активному сегменту.

**Готово, коли:** у стані `none` (свіжий вхід, той самий символ, `intent=new`, X у `TradeButtons`,
закриття шити) чарт не показує ані TP/SL, ані LIMIT; кнопок SELL/BUY немає.
Веб-термінал (без `previewMode`) виглядає й поводиться як раніше.

---

### Пакет 3 — pan/zoom не знищує Preview (фото 4)

**Вимоги:**

1. Прибери виклик `onEmptyPlotPointerDown()` із `onPointerDownCapture` до завершення
   детекції «тап». Виклик має відбуватися тільки на `pointerup`, якщо виконуються
   **всі** умови: один покажчик, рух ≤ 6 CSS px від `pointerdown`, тривалість ≤ 350 мс,
   не `wheel`, не `pinch`, не drag рівня, не UI елемент (`[data-chart-ui]`).
   `pointercancel`, другий покажчик, wheel і будь-який pan → скасовують clear.
2. Логіка має працювати **тільки** коли `onEmptyPlotPointerDown` передано
   (тобто тільки мобільний шлях); дефолтний веб-шлях лишається без змін.
3. `endProtectionEdit({commit:true})` для реальної позиції залиш на існуючому
   шляху — не ламай web-контракт редагування захисту.
4. Після pan/zoom/свайпу по чарту значення `stopLoss`/`takeProfit`/`limitPrice`
   у сторі **не змінюються**, а лінії залишаються на своїх цінах.

**Готово, коли:** в емуляції: вибрати Limit → побачити 3 preview-лінії →
свайпнути чарт на 100–150 px → зумити колесом → зробити ще пару свайпів →
усі 3 лінії на місці (скрін `fix-04-pan-keeps-preview.png`);
свідомий короткий тап по порожньому місцю (якщо залишили цю поведінку) чистить
тільки draft SL/TP і не зачитує режим.

---

### Пакет 4 — перетягування Preview TP/SL реально змінює значення (головна правка)

**Діагностика (обов'язкова перед кодом):** увімкнути лог у тимчасовому коді або
використати Playwright `page.evaluate` на емульованому мобільному чарті;
протягнути бейдж TP на ~30–50 px вгору; зняти
`useOrderTicketStore.getState().takeProfit` до/після `pointerup`. Записати
результат у звіт.

**Вимоги до фіксу:**

1. Збільш hit-area draft-рівнів із 12 px до **≥24 CSS px** (адитивний клас для
   `compact`/мобільного шляху, наприклад `m-chart-level-hit`), зберігши точну
   позицію лінії. Бейдж із ціною має бути теж доступний для drag (не `pointer-events-none`
   на всьому, що крутиться під пальцем), або мати власний `onPointerDown`, що
   запускає той самий `startDrag`.
2. `touch-action:none` на hit-area, `select-none`, стабільний `tabIndex`, ARIA `slider`
   лишаються. На батьківських шарах не ставити `pointer-events:none` на шляху
   до hit-area (поточний `pointer-events-none absolute inset-0 z-10` має
   зберігати `pointer-events-auto` на самому рівні).
3. `startDrag` / `moveDrag` / `endDrag` мають працювати з touch-покажчиками
   не покладаючись виключно на `setPointerCapture`: додай fallback на
   `window` pointermove/pointerup з cleanup у `endDrag`/`cancelDrag`/`unmount`.
   Не допустити подвійного коміту (ref `committed` на одну подію).
4. `endDrag` комітить draft, якщо сумарний рух ≥ 3 px **або** кінцева ціна відрізняється
   від початкової; не підміняй коміт викликом `endProtectionEdit` для draft-рівнів.
   Для реальних позиційних SL/TP залиш поточну web-поведінку.
5. `clampDragPrice` для draft-рівнів рахуй `draftEntry` із **живих** котирувань
   на момент drag (або з поточного `limitPrice` для LIMIT), а не зі stale-снапшоту
   рендеру. А саме: SL для BUY < entry, TP для BUY > entry (і навпаки для SELL),
   snap до `10 ** -priceDecimals`, мінімальний крок — 1 point/tick.
6. `commitLevel` для `draftField` пише `setField(field, price.toFixed(decimals))`,
   показує haptic + `levelNotice` «preview updated», не робить fetch.
7. Після коміту: бейдж і лінія одразу показують нову ціну; значення не зникає при
   pan/zoom; `OrderSheet` показує нове значення в полі SL/TP (не пересіває дефолтами);
   повторне відкриття шити й тап по активному сегменту Market/Limit нічого не змінюють.
8. Не зламай клавіатурні стрілки/Enter для slider і drag реальних SL/TP позицій.

**Готово, коли:** інструментований тест показує зміну `takeProfit` і `stopLoss`
у сторі після touch-drag; є скріншоти до/після `fix-05-drag-before.png`,
`fix-06-drag-after.png`; значення в `OrderSheet` збігається з бейджем.

---

### Пакет 5 — регресійні тести, копірайт, QA-докази

**Тест `scripts/mobile-chart-preview-regression.test.ts` (db-free, `node:test`):**

- перевіряє, що `useOrderMode.reset()` викликає `clearDraft`;
- що `clearDraft()` не чіпає `sizeLots`/`side`/`symbol`;
- що `resetForSymbol()` очищує price-поля навіть для того самого символу;
- що `TradingChart` має `previewMode` з дефолтом і гейт для draft-рівнів;
- що виклик `onEmptyPlotPointerDown` відбувається на pointerup із перевіркою руху
  (source-level regex acceptable, як у `scripts/mobile-pending-order.test.ts`);
- що `commitLevel` для `draftField` не містить `fetch(`/`modifyPending(`;
- що `OrderSheet` читає значення зі стора, а не локально підміняє після drag.

Запуск: `node scripts/run-db-free-tests.cjs --import tsx --test scripts/mobile-chart-preview-regression.test.ts`.

**QA (обов'язково):**

- 390×844, DPR 2, емуляція touch; локальний dev-сервер або вже задеплоєний `/m`.
- Прогнати сценарії 1–5 із §0 і зняти скріни в `docs/design/shots/fix-*.png`.
- Після залишення змін — короткий smoke: `/m/chart` → `/m/chart/EURUSD` →
  вибір символу → Market → Limit → Modify position (якщо є QA-позиція).
- Не роби реальних POST на ордери. Якщо QA-акаунт недоступний — чесно помітити
  BLOCKED у звіті й надати скріншоти з тієї самої версії коду, що й прод.

---

## §4. Що не є цією роботою

- Зміна бізнес-логіки ризику/маржі/ідемпотентності, нові ендпоінти.
- Збірка/підпис APK (WebView вантажить прод, достатньо деплою вебу).
- Ландшафт, графічні інструменти, STOP / STOP-LIMIT у мобільному UI.
- Робота з чужими WIP-файлами з локальної `main`.

---

## §5. Порядок пакетів і коміти

| Пакет | Коміт | Файли |
|---|---|---|
| 1 | `fix(mobile): make symbol sheet scrollable and closable with keyboard` | `MobileSymbolPicker.tsx`, CSS, copy |
| 2 | `fix(mobile): clear order draft when mode leaves market or limit` | `useOrderMode.ts`, `useOrderTicketStore.ts`, `ChartScreen.tsx`, `TradingChart.tsx`, `TradeButtons.tsx`, `OrderModeBar.tsx` |
| 3 | `fix(mobile): keep preview levels while panning chart` | `TradingChart.tsx`, `ChartScreen.tsx` |
| 4 | `fix(mobile): commit dragged SL/TP preview levels` | `TradingChart.tsx`, `OrderSheet.tsx`, CSS |
| 5 | `fix(mobile): chart preview regression tests and QA evidence` | `scripts/mobile-chart-preview-regression.test.ts`, `docs/design/shots/fix-*`, `docs/reports/mobile-chart-preview-fix-2026-12-01.md` |

Після кожного коміту — eslint + tsc + відповідний тест. Після пакета 5 — `git push origin main`.
Якщо пуш відхилено через чужі коміти — **не force-push**, доповідай у звіті.

---

## §6. Шаблон звіту (обов'язково)

```md
# Mobile chart preview fix — <дата>

## Пакет 1 — …
Статус: DONE/BLOCKED · Коміт: <hash> · Файли: …
### Що зроблено
### Перевірки
- eslint: …; tsc: …; тест: …
- QA: <сценарій> → PASS/FAIL (скрін fix-01…)
### Відхилення / блокери

## Пакет 2 — … (аналогічно)
…
## Пакет 5 — …
…
## Діагностика перетягування (пакет 4)
- Що показав інструментований pointer-тест: …
- Основна причина: …

## Підсумок
- Коміти: <список>
- Push: <ok/відхилено, причина>
- Скріншоти: <список файлів>
- Ризики: …
```

---

## §7. Фінальний чеклист перед звітом

- [ ] У режимі `none` немає TP/SL і LIMIT-ліній навіть після переходу з іншого символу.
- [ ] Вибір символу закривається X/backdrop/Escape/Back, список скролиться з клавіатурою.
- [ ] Pan/zoom не чистить preview; свідомий тап (якщо лишили) чистить тільки draft.
- [ ] Touch-drag TP і SL змінює значення в сторі, бейджі й OrderSheet.
- [ ] Веб-термінал без нових пропсів поводиться як раніше.
- [ ] Усі коміти запушено, APK не перезбирали, реальних ордерів не створювали.
