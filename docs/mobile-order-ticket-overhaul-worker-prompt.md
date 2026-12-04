# Промпт воркеру: Mobile order ticket, вибір ордера і швидкість Preview

## 0. База, межі та жорсткі правила

**База:** чистий worktree від `origin/main` @ `3d765e9` (не від локальної гілки з WIP).
Перевір перед стартом: `git fetch origin && git log --oneline -1 origin/main` → `3d765e9`.

**Не можна змінювати:**
- `app/api/trading/**`, `lib/trading/**`, `auth.ts`, `proxy.ts`, `middleware.ts` — торговий рушій, ризик і сесія недоторканні.
- десктопний термінал: `components/terminal/OrderPanel.tsx`, `TerminalWorkspace.tsx`, `app/dashboard/**`.
- `terminal-app/android/**` — APK-обгортку не перезбирати, нативні зміни не потрібні.
- Існуючі виправлення не відкочувати: `4fa7e9f`, `ed82084`, `d886484`, `cb1b97f`, `8644a22`, `0362036`, `c412e5b`, `3d765e9`.

**Єдиний дозволений бекенд-дотик:** адитивний `GET` у `app/api/settings/preferences/route.ts` (див. пакет 2). `PATCH` не змінювати.

**Обов'язково після кожного пакета:** `npx tsc --noEmit`, `npx eslint` на змінених файлах, відповідний db-free тест. Після пакета 6 — `git push origin main` (fast-forward, без force).

**QA:** реальні ордери не відкривати. Використовувати існуючого QA-трейдера; якщо його немає — скріншоти на мок-даних і чесно написати про це у звіті.

---

## 1. Що реально зламано (перевірено в коді, не здогадки)

### 1.1 Preview «відстає» під час свайпу (правка 1)

`components/terminal/TradingChart.tsx`:

1. `setDragPreview()` викликається на **кожен** `pointermove` і робить `setState` у компоненті на ~1590 рядків. Кожен рух пальця = повний ререндер чарта й оверлея.
2. Ефект синхронізації цінових ліній (≈ рядки 871–896) у кінці викликає `setOverlayRevision(v => v + 1)`. Оскільки він залежить від `dragPreview`, кожен рух дає **другий** ререндер.
3. `renderedLevels` (≈ 898–918) залежить від `overlayRevision`, тому після кожного руху перераховується ще раз.
4. Рядки рівнів не мемоізовані: на кожен рух ререндеряться **усі** рівні, а не лише той, який тягнуть.

Наслідок на телефоні: лінія (native price line) оновлюється імперативно й виглядає правильною, а бейдж-Preview встигає перемалюватися із запізненням або застигає на старому `y`, поки палець рухається.

### 1.2 Нижня панель і тикет (правки 2.0–2.2)

- `components/mobile/TradeButtons.tsx` малює нижню смугу `SELL | BUY` і підпис `LIMIT ORDER` — це та панель, яку треба **прибрати**.
- `components/mobile/OrderSheet.tsx` — поточний тикет (лот, ціна, SL/TP, маржа). Він не має згорнутого стану й не має перемикача типів ордера.
- `components/mobile/OrderModeBar.tsx` — верхній сегмент `Market | Limit`; його лишаємо, але він має коректно знімати редагування (правка 5.1).
- `lib/mobile/useOrderMode.ts` — стан `none | market | limit`.
- `lib/stores/useOrderTicketStore.ts` — `openPending()`, `clearDraft()`, `advancedOrderTypes`, `pendingType`.
- `lib/mobile/usePendingOrderSubmit.ts` — після успіху закриває шит, але **не скидає mode і не чистить draft**, тому Preview лишається на чарті (правка 4.1).

**Налаштування типів ордерів.** У веб-версії є перемикач «STOP & STOP-LIMIT ORDERS» → `advancedOrderTypes` у `User`. `lib/settings/preferences.ts` уже має `getUserPreferences()`, але **GET-ендпоінта немає**, тому мобільний застосунок не може його прочитати.

### 1.3 Вибір ордера (правки 4.0, 5, 5.1, 5.2)

- `buildChartLevels()` малює позиції: вибрана — кольорова, решта — `muted` (сірі). Це вже правильно.
- Pending-ордери малюються **завжди кольоровими й інтерактивними**, без поняття «вибраний».
- `selectLevel()` вміє вибирати лише позицію (`beginProtectionEdit`), для pending — ні.
- Немає `selectedOrderId` у сторі, тому «показувати лише вибраний ордер» зараз неможливо.
- `modifyPending()` приймає **лише** `limitPrice`/`stopPrice`; `PATCH /api/trading/pending` не знає SL/TP. Отже для pending SL/TP — **тільки показ**, не редагування.

### 1.4 Вихід (правка 3)

- `components/mobile/MobileGuard.tsx` на апаратну Back показує власний діалог «Exit PFT Terminal?». Потрібен тост «Повторіть дію, якщо бажаєте вийти» і вихід лише з другого натискання.
- Нативного методу виходу немає. `window.close()` у WebView не працює.

---

## 2. Пакети

### Пакет 1 — Швидкість Preview при свайпі (правка 1)

**Файл:** `components/terminal/TradingChart.tsx`.

**Зробити:**

1. Прибрати `setOverlayRevision()` з ефекту синхронізації цінових ліній. Лінії оновлюються імперативно через `applyOptions()` — цього достатньо, зайвий ререндер не потрібен.
2. Обмежити оновлення preview одним разом на кадр:
   - у `moveDrag()` писати останню ціну в `pendingPreviewRef`, а `setDragPreview` викликати з `requestAnimationFrame` (скасовувати попередній rAF);
   - `dragPreviewRef` оновлювати синхронно, щоб `endDrag` бачив актуальне значення навіть до кадру.
3. Винести рядок рівня в `const ChartLevelRow = memo(...)` (або `useMemo`-масив елементів) так, щоб при русі перерендерювався **лише** рівень, який тягнуть. Пропси: `level`, `y`, `labelY`, `badge`, `dragging`. Не передавати весь `levels` у кожен рядок.
4. Не змінювати поведінку:
   - короткий тап по порожньому місцю чарта → `clearPreview()` (як зараз);
   - тап по рівню → вибір (пакет 5);
   - `pointercancel` → скасувати preview без коміту;
   - коміт рівно один раз на жест.

**Готово, коли:**
- під час перетягування бейдж і лінія рухаються синхронно, без «залипання» на старому `y`;
- у профайлері на один `pointermove` припадає не більше одного ререндеру рядків;
- `dragPreview` гарантовано очищається після `pointerup`/`pointercancel`;
- після жесту значення в сторі дорівнює останній позиції бейджа.

---

### Пакет 2 — Тикет: прибрати нижню панель, згорнутий/розгорнутий стан, типи ордерів (правки 2.0, 2.1, 2.2)

**Файли:**
- `components/mobile/ChartScreen.tsx`
- `components/mobile/TradeButtons.tsx` (видалити з рендера; файл можна лишити, але не імпортувати)
- `components/mobile/OrderTicketSheet.tsx` (новий)
- `components/mobile/OrderSheet.tsx` (переробити в розгорнутий вміст тикета)
- `components/mobile/OrderModeBar.tsx`
- `lib/mobile/useOrderMode.ts`
- `lib/stores/useOrderTicketStore.ts`
- `app/api/settings/preferences/route.ts` (адитивний GET)
- `lib/mobile/useTraderPreferences.ts` (новий, якщо потрібен)
- `lib/mobile/copy.ts` (нові рядки)

**2.0 Прибрати панель.** У `ChartScreen` більше немає `<TradeButtons />`. Замість неї — тикет, що виїжджає знизу.

**2.1 Згорнутий тикет (як на референсі):**
- Висота ~88–96 px, закруглений верх, ручка-«грабер» по центру.
- Один рядок: символ + шеврон (відкриває `MobileSymbolPicker`), круглі кнопки `SL` і `TP`, синя кнопка-стрілка «підтвердити».
- Тап по ручці або свайп угору по ручці → розгорнутий стан.
- Тап по `SL`/`TP` → фокус на відповідне поле в розгорнутому стані (або інлайн-редагування, якщо встигаєш зробити акуратно).
- Стрілка неактивна, поки немає свіжої котировки або лот невалідний.

**Розгорнутий стан (референс MT5, без зайвого):**
- Рядок об'єму: поле лотів + юніт «Лоти» + слайдер (можна лишити наявний `LOT_PRESETS`/інпут, головне — компактно).
- Рядок маржі: `Маржа ≈ … USD` ліворуч, `Вільно: … USD` праворуч.
- Рядок ціни: поле `limitPrice` зі стрілками кроку (для Market — поточна ціна, редаговане не потрібно).
- Блок `SL` (оранжевий) і `TP` (зелений) з числовими полями та підписами ризику/прибутку в USD.
- Велика кнопка підтвердження з динамічним підписом: `Встановити Buy Limit`, `Sell Limit`, `Купити за ринком`, `Продати за ринком` тощо.
- **Ніякої експірації, ніякого коментаря, нічого зайвого.**

**2.2 Типи ордерів:**
- Рядок табів унизу розгорнутого тикета (горизонтальний скрол або свайп):
  - завжди: `Виконання за ринком`, `Buy Limit`, `Sell Limit`;
  - якщо `advancedOrderTypes === true`: додатково `Buy Stop`, `Sell Stop`, `Buy Stop Limit`, `Sell Stop Limit`.
- Свайп вліво/вправо по рядку табів перемикає тип (не конфліктувати з вертикальним свайпом шита: горизонтальний жест ловити лише коли `|dx| > |dy| + 8`).
- Перемикання типу оновлює `pendingType`/`orderType`, підпис кнопки й Preview на чарті.
- Верхній сегмент `Market | Limit` лишається: `Market` відкриває тикет у режимі market, `Limit` — у режимі limit (зі згорнутим станом).

**Налаштування:**
- Додати `GET` у `app/api/settings/preferences/route.ts`:
  ```ts
  export async function GET() {
    const { session, error } = await requireTrader()
    if (error) return error
    return NextResponse.json({ preferences: await getUserPreferences(session.sub) })
  }
  ```
  (`dynamic = 'force-dynamic'` уже стоїть.)
- На мобільному один раз після входу завантажити `advancedOrderTypes` і викликати `setAdvancedOrderTypes(...)`, щоб табів було 3 або 7. Не дублювати логіку в кількох компонентах.

**Готово, коли:**
- нижньої смуги `SELL | BUY` з підписом `LIMIT ORDER` більше немає;
- натискання `Limit` зверху відкриває згорнутий тикет знизу, а не повноекранний шит;
- свайп угору по ручці розгортає тикет;
- за замовчуванням рівно три типи; після ввімкнення перемикача у веб-налаштуваннях і перезаходу — сім;
- горизонтальний свайп перемикає тип і підпис кнопки;
- жодної експірації/коментаря.

---

### Пакет 3 — Limit сам визначає Buy/Sell і не перетинає ціну (правка 2.3)

**Файли:** `components/terminal/TradingChart.tsx`, `lib/stores/useOrderTicketStore.ts`, `lib/mobile/orderSide.ts` (новий чистий хелпер).

**Правило:**
- Під час режиму `limit` лінія `limitPrice` не може перетнути ринок.
- Якщо `limitPrice < ask` → це **BUY LIMIT** (сторона BUY), максимум `ask − step`.
- Якщо `limitPrice > bid` → це **SELL LIMIT** (сторона SELL), мінімум `bid + step`.
- Перетин заборонений: `clampLimitPrice(raw, bid, ask, step)` повертає `{ price, side }`.
- Коли сторона змінюється, стор оновлює `side`; SL/TP перевіряються на валідність для нової сторони (SL нижче entry для BUY, вище — для SELL; TP навпаки). Якщо значення невалідне — пересіяти дефолти `defaultPendingPrices()` для нової сторони, інакше лишити як є.
- Підпис таба й кнопки оновлюється автоматично (`Buy Limit` ↔ `Sell Limit`).
- Для Market це правило не застосовується.

**Чистий хелпер + тест:** `resolveLimitOrder(price, bid, ask, step)` → `{ price, side }`. Покрити: ціна нижче ринку, вище ринку, рівно на ринку, екстремальні значення, `bid === ask`.

**Готово, коли:** тягнеш лінію нижче ціни — завжди Buy Limit; вище — завжди Sell Limit; перетягнути на інший бік неможливо; підпис і стор у сторі збігаються.

---

### Пакет 4 — Вихід подвійним Back (правка 3)

**Файли:** `components/mobile/MobileGuard.tsx`, `lib/mobile/pftShell.ts` (новий), `terminal-app/android/app/src/main/java/com/pft/terminal/PftUpdaterPlugin.java` (або новий `PftShellPlugin.java`).

**Поведінка:**
- Перший Back на `/m`: тост `Повторіть дію, якщо бажаєте вийти`, без діалогу, без виходу. Вікно — 2 секунди.
- Другий Back протягом 2 с: нативний вихід.
- Back на інших екранах — стандартна навігація назад (не вихід).
- Існуючий діалог «Exit PFT Terminal?» прибрати.

**Нативний вихід:** додати метод `exitApp()` (у наявний плагін або окремий `@CapacitorPlugin(name = "PftShell")`), який викликає `getActivity().finishAffinity()`. JS-обгортка `lib/mobile/pftShell.ts` з перевіркою `Capacitor.isNativePlatform()`; на вебі — no-op.

**Готово, коли:** перший Back показує тост і застосунок лишається; другий протягом 2 с закриває його; після 2 с знову потрібні два натискання.

---

### Пакет 5 — Модель вибору ордера (правки 4.0, 4.1, 5, 5.1, 5.2)

**Файли:** `lib/stores/useTerminalBook.ts`, `components/terminal/TradingChart.tsx`, `components/mobile/ChartScreen.tsx`, `app/m/trade/page.tsx`, `components/mobile/PositionCard.tsx` (за потреби), `lib/mobile/usePendingOrderSubmit.ts`, `components/mobile/OrderModeBar.tsx`, `components/mobile/OrderTicketSheet.tsx`.

**5.0 Стан вибору:**
- Додати в `useTerminalBook`: `selectedOrderId: string | null`, `selectOrder(id: string | null)`.
- Інваріант: одночасно вибраний **або** позиція, **або** pending-ордер, **або** нічого. `selectOrder` очищає `selectedPositionId`; `selectPosition` очищає `selectedOrderId`.
- `selectOrder(null)` не чіпає draft.

**4.0 Незаблокований ордер — сірий:**
- Pending-рівні: `muted = selectedOrderId !== order.id`, `interactive = !muted`.
- Сірий pending не світиться кольором і не тягнеться. Тап по сірому → `selectOrder(order.id)`.
- Позиції поводяться як зараз (вибрана кольорова, решта сірі).

**4.1 Після відкриття Limit:**
- На успішний submit у `usePendingOrderSubmit`: `useOrderMode.getState().reset()` (чистить draft і mode), `selectPosition(null)`, `selectOrder(null)`.
- На чарті лишається тільки сірий уже відкритий ордер зі своїми SL/TP/Limit.
- Новий ордер не стає вибраним автоматично.

**5 Лише вибраний ордер на чарті:**
- Якщо `selectedPositionId` або `selectedOrderId` заданий — `buildChartLevels` повертає рівні **лише** цієї сутності; усі інші позиції, pending і draft-рівні приховані.
- Для вибраної позиції показуються entry/SL/TP (як зараз).
- Для вибраного pending — limit/stop + SL/TP (SL/TP **неінтерактивні**, бо API їх не приймає; Limit/Stop тягнеться).
- Draft Preview ховається, поки є вибір.

**5.1 Новий ордер під час редагування:**
- `OrderModeBar.choose()` на початку: `await endProtectionEdit({ commit: true })`, `selectPosition(null)`, `selectOrder(null)`.
- Після цього — звичайний старт draft. Старий ордер стає сірим.

**5.2 Меню під час редагування:**
- Вибір позиції або pending відкриває `OrderTicketSheet` у розгорнутому стані, заповнений значеннями цього ордера (limit/stop, SL/TP, лот).
- Таби типів показуються; для наявного ордера зміна типу перетворює його (LIMIT ↔ STOP) лише якщо це підтримує API; інакше таби лишаються візуально, але зміна типу вимкнена з поясненням. **Не вигадуй нових API-полів.**

**Вибір з Trade:**
- Pending-рядок у `app/m/trade/page.tsx` стає кнопкою: `router.push('/m/chart/SYMBOL?orderId=ID&intent=modify')`.
- `ChartScreen` читає `orderId` + `intent=modify`, викликає `selectOrder(orderId)` і відкриває тикет.
- Позиції — як зараз (`positionId` + `intent=modify`).

**Готово, коли:**
- невибраний pending — сірий і не тягнеться;
- вибраний pending — кольоровий, тягнеться й показується **єдиним** на чарті;
- після відкриття Limit Preview зникає, лишається сірий відкритий ордер;
- натискання Market/Limit під час редагування знімає виділення й робить ордер сірим;
- вибір через Trade-таб і через тап по лінії на чарті дає однаковий результат.

---

### Пакет 6 — Тести, скріншоти, звіт

**Тести (db-free, `node scripts/run-db-free-tests.cjs --import tsx --test ...`):**
- `scripts/mobile-order-ticket.test.ts`:
  - `resolveLimitOrder` (пакет 3) — 6+ кейсів;
  - `clampLimitPrice` не перетинає `bid/ask`;
  - статичні перевірки: `TradeButtons` не імпортується в `ChartScreen`; `GET` існує в preferences route; `selectedOrderId` є в сторі; `exitApp` викликається з `pftShell`;
  - після успішного submit викликається `reset()` (перевірка за джерелом).
- Розширити `scripts/mobile-chart-preview-regression.test.ts`: `buildChartLevels` ховає чужі рівні при виборі; pending `muted` без вибору.

**Скріншоти 390×844, DPR 2** у `docs/design/shots/`:
- `ticket-01-collapsed.png` — згорнутий тикет (як референс);
- `ticket-02-expanded.png` — розгорнутий, без експірації;
- `ticket-03-tabs-default.png` — 3 типи;
- `ticket-04-tabs-advanced.png` — 7 типів;
- `ticket-05-limit-buy.png` / `ticket-06-limit-sell.png` — авто-сторона;
- `ticket-07-selected-only.png` — на чарті лише вибраний ордер;
- `ticket-08-double-back-toast.png` — тост виходу.

**Звіт:** `docs/reports/mobile-order-ticket-2026-12-04.md` — таблиця пакетів, коміти, що перевірено, що ні, блокери.

---

## 3. Усі файли, які треба відкрити

| Файл | Навіщо |
|---|---|
| `components/terminal/TradingChart.tsx` | drag, рівні, вибір, приховування |
| `components/mobile/ChartScreen.tsx` | прибрати TradeButtons, intent=modify для ордера |
| `components/mobile/TradeButtons.tsx` | видалити з рендера |
| `components/mobile/OrderSheet.tsx` | переробити в розгорнутий тикет |
| `components/mobile/OrderTicketSheet.tsx` | новий: згорнутий/розгорнутий, таби, свайпи |
| `components/mobile/OrderModeBar.tsx` | верхній сегмент, зняття редагування |
| `components/mobile/MobileGuard.tsx` | подвійний Back |
| `components/mobile/MobileSymbolPicker.tsx` | символ у тикеті (наявний) |
| `components/mobile/ProtectionSheet.tsx` | не ламати редагування позиції |
| `lib/mobile/useOrderMode.ts` | mode none/market/limit |
| `lib/mobile/usePendingOrderSubmit.ts` | reset після успіху |
| `lib/mobile/useOrderSubmit.ts` | market-сабміт, для симетрії |
| `lib/stores/useOrderTicketStore.ts` | draft, side, pendingType, advancedOrderTypes |
| `lib/stores/useTerminalBook.ts` | selectedOrderId, selectOrder, modifyPending |
| `lib/mobile/orderSide.ts` | новий: `resolveLimitOrder` / clamp (пакет 3) |
| `lib/mobile/useTraderPreferences.ts` | новий: гідратація `advancedOrderTypes` (пакет 2) |
| `lib/mobile/pftShell.ts` | новий: `exitApp()` (пакет 4) |
| `lib/mobile/copy.ts` | нові рядки |
| `lib/mobile/format.ts` | форматування цін/грошей |
| `lib/constants/symbols.ts` | `getSymbol`, `defaultPendingPrices` |
| `components/mobile/mobile-design.css` | стилі тикета, сірого рівня, тоста |
| `app/m/trade/page.tsx` | вибір pending |
| `app/api/settings/preferences/route.ts` | адитивний GET |
| `lib/settings/preferences.ts` | `getUserPreferences` |
| `terminal-app/android/.../PftUpdaterPlugin.java` | `exitApp()` (або новий плагін) |
| `scripts/mobile-chart-preview-regression.test.ts` | розширити |
| `scripts/mobile-order-ticket.test.ts` | новий |

---

## 4. Критерії приймання (усі разом)

- [ ] Preview під час свайпу рухається синхронно з лінією, без застигання.
- [ ] Нижньої панелі `SELL | BUY` / `LIMIT ORDER` немає.
- [ ] `Limit` відкриває згорнутий тикет знизу; свайп угору — розгортає.
- [ ] Розгорнутий тикет без експірації та коментаря.
- [ ] За замовчуванням 3 типи ордерів; з `advancedOrderTypes` — 7.
- [ ] Горизонтальний свайп перемикає тип.
- [ ] Limit нижче ціни = Buy Limit, вище = Sell Limit; перетин заблокований.
- [ ] Перший Back — тост, другий протягом 2 с — вихід.
- [ ] Невибраний ордер сірий і не тягнеться.
- [ ] Після відкриття Limit Preview зникає, лишається сірий ордер.
- [ ] Вибраний ордер — єдиний на чарті.
- [ ] Новий ордер під час редагування знімає виділення.
- [ ] Під час редагування видно тикет із табами.
- [ ] `tsc --noEmit` — 0; eslint — 0 нових; тести — усі pass.

---

## 5. Шаблон звіту

```md
# Mobile order ticket — звіт

## Пакети
| # | Коміт | Що зроблено | Перевірка |

## Діагностика drag
- до/після: кількість ререндерів на pointermove, FPS, де застигав бейдж

## Скріншоти
ticket-01 … ticket-08

## Що не перевірено
- пристрій/adb, реальні ордери, тощо

## Блокери
```

---

## 6. Поза межами

- Редагування SL/TP у **pending**-ордера (потрібен новий контракт PATCH — окрема задача).
- Експірація, коментар, часткове закриття, трейлінг.
- Push-сповіщення, автооновлення.
- Будь-які зміни в торговому рушії, auth, APK-обгортці.
