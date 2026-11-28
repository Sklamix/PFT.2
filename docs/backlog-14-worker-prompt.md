# Воркер-промпт: беклог з 14 пунктів (термінал, акаунти, AI, оффери)

> Один послідовний промпт. Виконуй **пакети в порядку §2**, окремий коміт на кожен пакет.  
> Якщо чогось немає в цьому документі — це поза скоупом. Не «покращуй» сусідній код.

---

## §0. Що в цьому документі

14 пунктів від власника продукту, згруповані в 6 пакетів. Для кожного: **симптом → причина  
(з файлом і рядком) → що зробити → як приймати**. Причини вказані там, де я їх перевірив  
по коду; де не перевіряв — так і написано, і тоді спершу відтвори, потім прав.

Референс-скріншоти — у вкладенні до задачі (14 файлів, порядок збігається з пунктами;  
для останніх пунктів нумерація картинок зсунута, орієнтуйся на опис).

---

## §1. Жорсткі правила

1. **Один пункт = один сенс.** Не змішуй рефакторинг із правкою поведінки в одному коміті.
2. **Не додавай npm-залежностей.** Іконки — `lucide-react`, графіки — наявний `recharts`.
3. **Не змінюй `app/globals.css`** і глобальні токени.
4. **Гроші й ліміти рахуються тільки на сервері.** Ніяких обчислень ціни/знижки/права на  
   reset у браузері.
5. **Будь-яка нова таблиця в Prisma їде через `prisma/sql/*.sql`** і реєструється в  
   `scripts/production-migration-executor.ts` (позиція в маніфесті + postcondition).  
   `prisma db push` у прод не використовується. Це не формальність: саме через пропущений  
   маніфест ми вже отримали зламану комісію в проді.
6. **Не ламай fail-closed.** Якщо фіча недоступна або даних немає — краще нічого не  
   показати, ніж показати неправду (це стосується офферів і кнопки reset).
7. **Кожна правка поведінки → регресійний тест** у `scripts/*.test.ts` (стиль проєкту:  
   `node --test`, без БД, фейкові залежності).

---

## §2. Порядок пакетів

| Пакет | Пункти      | Тема                                                    | Ризик    |
| ----- | ----------- | ------------------------------------------------------- | -------- |
| 1     | 1, 2, 12    | Термінал: переповнення, символ у графіку, висота метрик | низький  |
| 2     | 6, 7, 13, 9 | Прибрати зайве, статуси, Market Closed                  | низький  |
| 3     | 3, 5, 8     | Гроші: reset, Payouts-навігація, лист про breach        | середній |
| 4     | 4           | AI-поради замість відмови                               | середній |
| 5     | 11          | Згортання сайдбара                                      | середній |
| 6     | 10          | Оффери (нова фіча: БД + API + адмінка + картка)         | високий  |

Пакет 6 роби **після** пакета 5: картка оффера живе в сайдбарі й має ховатися разом із ним.

---

# ПАКЕТ 1 — ТЕРМІНАЛ

## Пункт 1. Trade History роздуває Order Ticket

**Симптом.** Відкриваєш вкладку *Trade history* — права колонка Order Ticket стає високою,  
між блоком SL/TP і кнопкою *Execute trade* з'являється велика порожня чорна зона (вона  
обведена червоним на скріншоті). Місце зникає дарма.

**Причина.** Висоту всього ряду задає таблиця історії: 12+ рядків тягнуть `<section>` у  
`PositionsTable`, а `OrderPanel` — сусід у тому ж flex-рядку (`TerminalWorkspace.tsx:283`:  
`flex min-h-0 flex-1 flex-col gap-3 p-3 lg:flex-row`) — розтягується на ту саму висоту.  
Таблиця при цьому не має власної межі висоти: `components/ui/table.tsx:8` — це  
`div.relative.w-full.overflow-x-auto`, вертикального скролу немає.

**Що зробити.**

1. `PositionsTable.tsx` — обмежити висоту списку, щоб він скролився **всередині** панелі:  
   контейнер таблиці отримує `max-h-[clamp(180px,32dvh,420px)] overflow-y-auto` (для вкладок  
   *positions* і *history* однаково). Шапка таблиці — `sticky top-0 z-10 bg-card`.
2. `PositionsTable.tsx:150` — на `<section>` додати `min-w-0 overflow-hidden`.
3. `OrderPanel.tsx:278` — залишити `lg:w-80`, додати `lg:min-w-80 lg:max-w-80 lg:self-start`,  
   щоб тікет ніколи не розтягувався під сусіда.
4. Горизонтальний скрол: таблиця історії має 8 колонок і на 1280px не влазить. Замість  
   «нехай сторінка скролиться» — `table-fixed` + явні ширини колонок (`Closed` 92px,  
   `Symbol` 84px, `Side` 56px, `Lots` 56px, `Entry`/`Exit` по 88px, `Realized P&L` 96px,  
   `Reason` решта) і `truncate` на `Reason`.
5. Корінь терміналу (`TerminalWorkspace.tsx:225`) — `overflow-x-hidden`, щоб жодна таблиця  
   не могла розтягнути сторінку.

**Приймання.**

- [ ] 50 закритих угод у *Trade history* → горизонтального скролу сторінки немає
- [ ] Order Ticket має рівно 320px і не має порожньої зони нижче SL/TP
- [ ] Таблиця скролиться всередині панелі, шапка лишається видимою
- [ ] На 1280px нічого не обрізається

---

## Пункт 2. Перенести SYMBOL у панель графіка

**Симптом.** Блок `SYMBOL EUR/USD` стоїть у шапці поруч із BID/ASK/SPREAD. Він займає  
найцінніше місце в шапці, хоча логічно належить графіку. На скріншоті червона стрілка веде  
від нього до заголовка `PRICE ACTION`.

**Що зробити.**

1. Витягни `SymbolPicker` з `components/terminal/TerminalHeader.tsx:172` в окремий файл  
   `components/terminal/SymbolPicker.tsx`. Експортуй дві форми:
   - `SymbolPicker` — поточна (210×52, з підписом `SYMBOL`), для сумісності;
   - `SymbolPickerCompact` — 210×32, без зовнішнього підпису зверху: `SYMBOL` 9px uppercase  
     зліва над значенням не потрібен, достатньо `EUR/USD` 13px/600 + `ChevronDown`.
2. `TerminalHeader.tsx:51` — прибрати `<SymbolPicker />` з ряду котирувань. Ряд лишається:  
   `BID · ASK · SPREAD · 24H` + чипи статусу + NOTIFICATIONS + годинник. Перевір, що після  
   видалення не лишилось «дірки» — котирування мають притиснутись ліворуч.
3. `TradingChart.tsx:1191` — замість `<p>Price action</p>` поставити `SymbolPickerCompact`.  
   Заголовок панелі стає: `[SYMBOL EUR/USD ▾]` … `[1m 5m 15m 1h 4h 1d] [0.18] [SELL][BUY]`.  
   Текст `Price action` прибрати з екрана, але зберегти доступність: `aria-label="Price action"`  
   на `<section>`.
4. Поведінку не чіпати: пошук, обране, групи, `setSelectedSymbol` — усе переїжджає як є.

**Приймання.**

- [ ] У шапці терміналу немає блоку SYMBOL
- [ ] У панелі графіка зліва є селектор символу; зміна символу оновлює графік, BID/ASK і тікет
- [ ] Клавіатура: селектор відкривається Enter/Space, стрілки працюють
- [ ] На 1280px заголовок графіка не переноситься у два рядки

---

## Пункт 12. Звузити ряд метрик

|                                                                                         |        |                                                  |
| --------------------------------------------------------------------------------------- | ------ | ------------------------------------------------ |
| **Симптом.** Ряд \`EQUITY                                                               | MARGIN | DAILY DD BUFFER`надто високий, а картка`MARGIN\` |
| непропорційно широка для одного числа `$0.00`. Через це графік нижчий, ніж міг би бути. |        |                                                  |
| На скріншоті обведено саме ці дві картки, стрілки вказують униз — у графік.             |        |                                                  |

**Що зробити** (`components/terminal/TerminalHeader.tsx`, `MetricCard` рядок 448).

1. Вертикальний padding картки: `px-6 py-5` → `px-5 py-3.5`. Висота ряду має впасти  
   приблизно зі 100px до 74–78px.
2. `EQUITY`: 40px → 34px (`text-[34px]`), `BALANCE / FREE MARGIN` лишити 16px.
3. Ширини: `EQUITY` — `lg:basis-[42%]`, `MARGIN` — `lg:basis-[13%]`, `DAILY DD BUFFER` —  
   решта. MARGIN не має бути ширшим, ніж треба для `$0.00`.
4. Прогрес-бар буфера лишається 10px — він і є головний елемент картки C.
5. Перевір, що після звуження `DAILY DD BUFFER` не ламається на 1280px (число + `% USED`  
   в один рядок).

**Приймання.**

- [ ] Ряд метрик став нижчим щонайменше на 20px, графік відповідно виріс
- [ ] `MARGIN` вужчий за `EQUITY` приблизно втричі
- [ ] Нічого не обрізається на 1280px і 1512px

---

# ПАКЕТ 2 — ПРИБРАТИ ЗАЙВЕ, СТАТУСИ, РИНОК

## Пункт 6. Дві кнопки Open Terminal на Overview

**Симптом.** На сторінці Overview дві кнопки `Open Terminal`: у шапці праворуч і в  
`QUICK LINKS`. Верхня зайва.

**Що зробити.** `components/dashboard/overview-cockpit.tsx` — видалити блок кнопки з  
`<header>` (той, що з `SquareArrowOutUpRight`). `QUICK LINKS` лишається єдиним входом.  
Шапка після цього: заголовок + підзаголовок + чіп акаунта; чіп можна притиснути праворуч  
(`ml-auto`), щоб шапка не виглядала обірваною.

**Приймання.**

- [ ] На Overview рівно одна кнопка Open Terminal
- [ ] Шапка не має порожньої правої половини
- [ ] На мобільному Quick Links доступний без горизонтального скролу

---

## Пункт 7. Contact support для breached-акаунта

**Симптом.** У банері `Account … is BREACHED …` поруч із `Reset account` стоїть посилання  
`Contact support`. Для breached-акаунта воно зайве.

**Що зробити.** `components/terminal/TerminalWorkspace.tsx`, `NoticeBar` — видалити  
`<a href="/dashboard/support">Contact support</a>` з гілки `breached`. Лишити  
`Switch to …` (якщо є) і `Reset account`.

Перевір, що посилання не дублюється деінде в цьому банері (`AppealDialog` не чіпай —  
апеляція це інший, легально потрібний шлях).

**Приймання.**

- [ ] У банері breached-акаунта немає Contact support
- [ ] `Reset account` працює, діалог відкривається

---

## Пункт 13. BREACHED носить значок FUNDED

**Симптом.** Картка `STATUS` на Overview малює зелений щит `ShieldCheck` для будь-якого  
статусу — і для `FUNDED`, і для `BREACHED`. `ACTIVE` теж отримує той самий щит.

**Причина.** `components/dashboard/overview-cockpit.tsx:315`:  
`<Kpi label="Status" icon={ShieldCheck} tone={GREEN}>` — іконка й тон захардкожені.

**Що зробити.**

1. Додати мапінг статус → іконка + тон (у тому ж файлі, поруч із `phaseLabel`):

| Статус                         | Іконка        | Тон             |
| ------------------------------ | ------------- | --------------- |
| `FUNDED`                       | `ShieldCheck` | зелений `GREEN` |
| `BREACHED*`, `EXPIRED`         | `ShieldX`     | червоний `RED`  |
| `PASSED*`                      | `BadgeCheck`  | синій `BLUE`    |
| `ACTIVE`, `PHASE_1`, `PHASE_2` | `Shield`      | синій `BLUE`    |

1. `<Kpi ... icon={statusIcon} tone={statusTone}>` — усе з мапінгу, без хардкоду.
2. Перевір решту місць, де статус малюється значком: `StatusChip` у  
   `TerminalHeader.tsx:427` (там зараз лише крапка, але колір теж бінарний  
   `ACTIVE → синій / все інше → червоний`; `FUNDED` не має виглядати як помилка —  
   додай третій тон).

**Приймання.**

- [ ] BREACHED → червоний `ShieldX`, FUNDED → зелений `ShieldCheck`, ACTIVE → синій `Shield`
- [ ] Жодного статусу, що візуально дорівнює FUNDED
- [ ] `aria-label` картки STATUS описує реальний статус

---

## Пункт 9. «Market Closed» замість «DISCONNECTED»

**Симптом.** У суботу (ринок закритий) шапка терміналу показує червоний  
`● DISCONNECTED`, хоча з'єднання з фідом у порядку — просто торгувати нічим. Трейдер читає  
це як аварію.

**Причина.** `TerminalHeader.tsx:40-43`:

```
const marketClosed = getSymbol(selectedSymbol).category === 'index' && !isIndexMarketOpen(...)
const feedLabel = live ? 'Live · indicative spread' : marketClosed ? 'Market closed' : connectionStatus.toLowerCase()
```

Прапорець `marketClosed` рахується **тільки для індексів**. Для FX/металів у вихідні  
`marketClosed === false`, тому напис падає в `connectionStatus.toLowerCase()` → `disconnected`.  
Плюс сам чип фарбується в червоний за `live`, без урахування `marketClosed`.


**Що зробити.**

1. Новий модуль `lib/market/market-hours.ts`:
   ```ts
   export function isMarketOpen(symbolId: string, at?: Date): boolean
   export function marketStatus(symbolId: string, at?: Date): 'OPEN' | 'CLOSED_WEEKEND' | 'CLOSED_HOLIDAY'
   ```
   - `index` → делегувати в наявний `isIndexMarketOpen` (`lib/market/index-sessions.ts`);
   - `forex` і `metal` → тижневе вікно **FXCM**: відкриття неділя 22:00 UTC, закриття  
     п'ятниця 21:00 UTC (та сама таблиця, що вже є для індексів — не вигадуй години,  
     візьми з того ж джерела й задокументуй посилання в коментарі);
   - `crypto` (якщо є в реєстрі) → завжди відкрито;
   - святкові дні — статичний список `HOLIDAYS_2026_2027` у тому ж файлі, з полем `label`  
     і коментарем-джерелом. Список має бути очевидно розширюваним (один масив).
2. `TerminalHeader` — використовувати `marketStatus(selectedSymbol)` замість локальної  
   перевірки індексів.
3. Чип:
   - `OPEN` + `live` → як зараз (синій `Live · indicative spread`);
   - `CLOSED_*` → **нейтральний** тон: межа `rgba(255,255,255,.10)`, фон  
     `rgba(255,255,255,.03)`, текст `#8FA3C4`, крапка сіра, напис `MARKET CLOSED`;
   - `OPEN` але фід не живий → червоний `DISCONNECTED` (як зараз). Це справжня аварія.
4. Не ховай 24h-дельту — вона лишається, просто сіра.

**Приймання.**

- [ ] У суботу на EUR/USD чип каже `MARKET CLOSED`, не червоний
- [ ] У понеділок під час сесії — `Live · indicative spread`
- [ ] Якщо фід падає в середу — `DISCONNECTED` червоний
- [ ] Тести: п'ятниця 20:59 UTC → відкрито, 21:01 → закрито; неділя 21:59 → закрито,  
  22:01 → відкрито; святковий день зі списку → закрито

---

# ПАКЕТ 3 — ГРОШІ

## Пункт 3. Кнопка Reset показує −20%, коли знижки немає

**Симптом.** На картці акаунта кнопка завжди підписана `Reset −20%`. У діалозі при цьому  
чесно написано `Standard price — no breach discount applies` і повна ціна $849.00.  
Трейдер бачить знижку, якої не отримає.

**Причина.** `components/dashboard/accounts-view.tsx:403` — текст захардкожений:  
`<RotateCcw className="size-3.5" /> Reset −20%`. Реальна логіка живе на сервері:  
`lib/accounts/reset.ts:148-150` — `withinDiscount = breached && Date.now() - breachedAt <= 48h`,

|                    |                             |
| ------------------ | --------------------------- |
| \`discountPct = 20 | 0\`. Клієнт про це не знає. |

**Що зробити.**

1. Розширити payload `/api/dashboard/accounts` (див. `lib/dashboard/accounts.ts`) полем:
   ```ts
   reset: { eligible: boolean; discountPct: number; discountValidUntil: number | null }
   ```
   Рахувати **тим самим** кодом, що й `evaluateReset` — винести чисту функцію  
   `resetDiscount(account, now)` у `lib/accounts/reset.ts` і викликати з обох місць.  
   Жодного дублювання формули.
2. `accounts-view.tsx`:
   - `discountPct > 0` → `Reset −20%`, `title="20% breach discount ends <date>"`
   - `discountPct === 0` → `Reset`, без згадки знижки
   - `eligible === false` → кнопку лишити, але `disabled` з `title` причини  
     (ліміт 30 днів / тип брейку) — краще, ніж кнопка, що веде в помилку.
3. Діалог `ResetAccountDialog` не чіпай: він уже показує правду з сервера.

**Приймання.**

- [ ] Акаунт, брейк якого старший за 48 годин → кнопка `Reset`, діалог показує повну ціну
- [ ] Свіжий брейк → `Reset −20%`, діалог показує ціну зі знижкою, суми збігаються
- [ ] Тест `scripts/reset-discount.test.ts`: 47-а година → 20%, 49-а → 0%, abuse-брейк → 0%

---

## Пункт 5. Payouts веде в термінал

**Симптом.** У `QUICK LINKS` на Overview рядок `Payouts` відкриває термінал замість сторінки  
виплат. Плюс очікується, що на сторінці виплат одразу буде обраний той самий акаунт.

**Причина.** `components/dashboard/overview-cockpit.tsx` — у блоці Quick Links обидва рядки  
мають `href="/dashboard/terminal"`; для `Payouts` це просто помилка копіпасти.

**Що зробити.**

1. `href="/dashboard/payouts"`.
2. Перед переходом зафіксувати вибір у спільному сторі:  
   `onClick={() => globalSelect(effectiveId)}` — щоб `payouts-view` (він уже читає  
   `useSelectedAccount`, рядок 255) відкрився саме на цьому акаунті.
3. `lib/stores/useSelectedAccount.ts` — додати збереження в `sessionStorage`  
   (`pft.selectedAccount`), щоб вибір переживав перезавантаження сторінки. Читати  
   в ініціалізаторі стану; на сервері (`typeof window === 'undefined'`) — безпечно падати  
   на порожній рядок, щоб не зламати гідратацію.
4. Перевір решту посилань у Quick Links і в сайдбарі на такі ж копіпасти.

**Приймання.**

- [ ] Клік на Payouts відкриває `/dashboard/payouts`, не термінал
- [ ] На сторінці виплат обраний той самий акаунт, що був на Overview
- [ ] Після F5 вибір зберігся
- [ ] Якщо обраний акаунт не має права на виплату — сторінка показує свою звичайну підказку,  
  а не падає

---

## Пункт 8. У листі про втрату акаунта — кнопка Reset зі знижкою

**Симптом.** Лист про breach каже «акаунт закрито», пропонує апеляцію й правила, але не  
каже, що можна купити новий акаунт зі знижкою 20% протягом 48 годин. Трейдер іде шукати  
це сам.

**Що зробити.**

1. `lib/email/breach-notice.ts` — додати CTA. `pftEmailShell` уже вміє `cta: { url, label }`  
   (`lib/email/pft-email.ts:47`), тому:
   ```ts
   cta: { url: `${appUrl()}/dashboard/accounts?reset=${input.accountId}`, label: `Reset account · 20% off` }
   ```
2. Нові поля в `BreachNotice`: `accountId: string`, `resetDiscountPct: number`,  
   |  |  |  
   | --- | --- |  
   `resetDiscountUntil: Date | null`. Виклик — `lib/rules/enforcement.ts:108` і `:266`:  
   рахувати знижку тим самим `resetDiscount()`, що й пункт 3 (не дублювати формулу).
3. Текст (і `text`, і `html`):
   > You can reset this account and start a fresh Phase 1 with the same size and program.  
   > A 20% breach discount applies until **<date>**; after that the standard price applies.  
   > One reset per product every 30 days.
   Якщо `resetDiscountPct === 0` — CTA не додавати взагалі (краще без кнопки, ніж із  
   неправдою). Якщо брейк abuse-типу — теж без CTA.
4. Глибоке посилання: `accounts-view.tsx` має читати `?reset=<accountId>` (useSearchParams)  
   і автоматично відкривати `ResetAccountDialog` для цього акаунта. Якщо акаунт не знайдено —  
   тихо ігнорувати.
5. `idempotencyKey` не змінюй.

**Приймання.**

- [ ] Лист зі свіжим брейком містить кнопку й дату кінця знижки
- [ ] Лист через 3 доби після брейку — без кнопки, без згадки знижки
- [ ] Перехід за посиланням відкриває сторінку акаунтів із відкритим діалогом reset
- [ ] Тест: рендер листа для обох випадків (є знижка / немає)

---

# ПАКЕТ 4 — AI

## Пункт 4. «Як мені пройти челендж?» → відмова

**Симптом.** На звичайне питання асистент віддає картку  
«I could not answer this from the official rules. Pass this request to a human support agent?».

**Що я вже перевірив (не переперевіряй).** Ретрив **не винен**. Прямий прогін  
`selectSections()`:

```
"як мені пройти челендж?"        -> 5  §1 §2 §4 §5 §6
"дай поради як пройти челендж"   -> 5  §1 §2 §4 §5 §6
"як пройти оцінку"               -> 5  §1 §4 §5 §6 §7
```

Отже ранній handoff `sections.length === 0` (`lib/ai/support-chat.ts:390`) не спрацьовує.  
Відмова народжується **пізніше**: або `verifyCitations` не приймає цитати, або  
`findForbiddenClaims` ріже відповідь, або модель сама ставить `resolved=false`.

**Причина за задумом (і чому це системно).** Контракт вимагає: *«A sentence you cannot quote  
must not appear in the answer»* (`lib/ai/pft-knowledge.ts:117`). Порада («ризикуй не більше  
1% на угоду», «не женись за відновленням збитку») **фізично не цитується** — її немає в  
rulebook. Тому модель або не дає поради взагалі, або дає й падає на гейті. Скільки не  
калібруй промпт — архітектура забороняє жанр «порада».

**Що зробити — три частини, всі обов'язкові.**

### 4.1. Крок 0: відтвори й залогуй точну причину

Не змінюй нічого, поки не побачиш, на якому саме кроці вмирає відповідь. Використай  
діагностику, яку вже додали в попередньому промпті (`docs/ai-refusal-calibration-worker-prompt.md`,  
§7): панель має показати `handoffReason` і `grounding`. Зафіксуй у звіті:

```
питання: як мені пройти челендж?
sections: §1 §2 §4 §5 §6
model.resolved: ?
citations raw: ?
verifyCitations: ok | [failures]
claim-guard hits: ?
final grounding: ?
```

Далі прав **тільки те, що підтвердилось**. Якщо це `no_citations` — див. 4.2 і 4.3.  
Якщо `claim-guard` — див. 4.4.

### 4.2. Новий цитований блок «практичний план»

Створи `lib/ai/coaching.ts` за зразком `surfaceSection()` (`lib/ai/pft-knowledge.ts:57`):

```ts
export function coachingSection(): GroundingSection
```

Вимоги до вмісту:

- 8–12 коротких речень-порад, кожне — **наслідок конкретного правила**, а не вигадка;
- жодного числа, якого немає в коді: ліміти брати з `CHALLENGES` / rulebook, не писати  
  руками «4%», «6%», «10%»;
- кожне речення самодостатнє й цитоване дослівно;
- `num` — вільний номер поза rulebook (наприклад `-2`), `kind: 'surface'`;
- підключити в `citableSections()` і в `buildPftKnowledge()` поряд із §0 і §30 — інакше  
  цитата з нього буде відкинута як `unknown_section`.

Приклад речення (стиль, не копіюй дослівно):

> «Плануй так, щоб жодна одна угода не могла вичерпати денний ліміт збитку: ліміт  
> рахується від більшого з balance/equity на початок дня.»

Це дає моделі **що цитувати**, не послаблюючи антигалюцинаційний гейт.

### 4.3. Режим поради в промпті

У `SUPPORT_SYSTEM_INSTRUCTIONS` (`lib/ai/pft-knowledge.ts:113`) додати правило:

> Questions that ask for guidance («how do I pass», «what should I do», «дай поради») are  
> answered as a short practical plan of 3–5 steps built **only** from the playbook and  
> rulebook sections. Every step must quote the sentence it follows from. Do not refuse a  
> general «how to» question: the plan is the answer. Refuse only when the facts do not  
> cover the topic at all.

і зняти суперечність: поточна фраза «A sentence you cannot quote must not appear» має  
читатися як «кожне **фактичне твердження** мусить мати цитату», а не «кожне речення».

### 4.4. Якщо винен claim-guard

`lib/ai/claim-guard.ts:30` — перевір, чи не ловить він слова на кшталт «гарантовано»,  
«точно», «завжди» у порадах. Якщо так — додай у `CLAIM_RULES` виняток для речень, які  
цитують playbook, або переформулюй playbook без тригерних слів. Не вимикай гейт.

### 4.5. Регресія (обов'язково)

`scripts/ai-coaching.test.ts`:

- «як мені пройти челендж?» → `grounding !== 'no_matching_rules'`, `citations.length >= 1`,  
  відповідь містить ≥ 3 кроки;
- те саме англійською;
- контроль: «яка погода в Києві?» → handoff (поза темою має лишитись handoff).


Додай питання в фікстуру `docs/ai-refusal-calibration-worker-prompt.md`, ДОДАТОК A, щоб  
воно назавжди лишалось у наборі «мусить проходити».

**Приймання.**

- [ ] Питання з пункту дає план із 3–5 кроків із цитатами, без картки відмови
- [ ] Питання поза темою PFT досі йде в handoff
- [ ] Жодна з 9 галюцинацій ДОДАТКУ B не проходить
- [ ] `npm run test:ai-support` і `npm run test:ai-grounding` зелені

---

# ПАКЕТ 5 — САЙДБАР

## Пункт 11. Згортання лівої панелі

**Симптом.** Панель займає 256px і не згортається. На ноутбуці це чверть екрана.

**Що зробити.**

1. `lib/stores/useSidebarCollapsed.ts` — zustand + `localStorage['pft.sidebar.collapsed']`,  
   початкове значення читати синхронно, з `mounted`-гардом проти hydration mismatch.
2. Новий `components/dashboard/sidebar-frame.tsx`:
   ```tsx
   export function SidebarFrame({ children, mobile }: { children: ReactNode; mobile?: boolean })
   ```
   Він рендерить `<aside>` + відступ для контенту + кнопку-перемикач.  
   Зараз `<aside className="fixed inset-y-0 left-0 z-40 hidden w-64 ...">` і  
   `lg:pl-64` **дублюються в 9 shell-файлах**: `overview-shell`, `accounts-shell`,  
   `payouts-shell`, `journal-shell`, `calendar-shell`, `billing-shell`, `support-shell`,  
   `settings-shell`, `TerminalShell`. Заміни дублювання на `SidebarFrame` — інакше  
   згортання працюватиме на одній сторінці з дев'яти.
3. Анімація: `transition-[width] duration-300 ease-out` на `<aside>` і  
   `transition-[padding-left]` на контейнері. Ширини: 256px ↔ 76px.  
   `motion-reduce:transition-none`.
4. У згорнутому стані: ховаються підписи, текст логотипа, бейдж `BRIDGE CONNECTED`,  
   картка користувача (лишається аватар), **і картка оффера** (пункт 10). Іконки  
   центруються, `title` + `aria-label` на кожному пункті.
5. Кнопка-перемикач — унизу панелі (там, де на скріншоті обведено), `PanelLeftClose` /  
   `PanelLeftOpen`, `aria-expanded`, `aria-controls`, `aria-label="Collapse navigation"`.
6. Стан переживає перехід між сторінками й перезавантаження.

**Приймання.**

- [ ] Кнопка згортає/розгортає панель плавно (~300ms), без стрибка контенту
- [ ] Стан зберігається після F5 і після переходу на іншу сторінку
- [ ] Працює на всіх 9 сторінках, не лише на Overview
- [ ] У згорнутому стані доступні ті самі пункти (іконки + tooltip)
- [ ] `prefers-reduced-motion` → без анімації
- [ ] Мобільний drawer не зламався

---

# ПАКЕТ 6 — ОФФЕРИ

## Пункт 10. Промо-картка в сайдбарі + керування й статистика в адмінці

**Що хочуть.** У сайдбарі, під навігацією, є вільне місце (між `Settings & KYC` і карткою  
користувача). Туди треба картку-оффер: «Black Friday −30%», «Reset зі знижкою» тощо.  
Клік по картці відкриває зовнішній сайт з оффером. Картка створюється в адмінці й **не  
існує**, поки її не створили — жодного порожнього плейсхолдера. В адмінці — список усіх  
карток (старі зберігаються) і статистика: скільки разів відкрили, скільки разів купили.

### 10.1. Дані

`prisma/schema.prisma`:

```prisma
enum PromoOfferEventKind {
  CLICK
  PURCHASE
}

model PromoOffer {
  id           String   @id @default(cuid())
  title        String
  body         String?
  ctaLabel     String   @default("Learn more")
  targetUrl    String
  tone         String   @default("blue")     // blue | green | violet
  startsAt     DateTime?
  endsAt       DateTime?
  active       Boolean  @default(false)
  sortOrder    Int      @default(0)
  archivedAt   DateTime?
  createdById  String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  events       PromoOfferEvent[]
}

model PromoOfferEvent {
  id        String              @id @default(cuid())
  offerId   String
  kind      PromoOfferEventKind
  userId    String?
  orderId   String?
  amount    Decimal?            @db.Decimal(18, 2)
  createdAt DateTime            @default(now())
  offer     PromoOffer          @relation(fields: [offerId], references: [id], onDelete: Restrict)

  @@index([offerId, kind])
  @@index([userId, createdAt])
}
```

`onDelete: Restrict` — картку не можна видалити, тільки архівувати (історія лишається).

**Міграція:** `prisma/sql/promo-offers.sql` (ідемпотентно, `CREATE TABLE IF NOT EXISTS`,  
`DO $$` guard) + позиція в `scripts/production-migration-executor.ts` з postcondition  
«таблиця існує, індекси створені». Без цього в проді таблиці не буде.

### 10.2. API

| Метод | Шлях                     | Хто     | Що                                      |
| ----- | ------------------------ | ------- | --------------------------------------- |
| GET   | `/api/offers/active`     | трейдер | одна активна картка або `null`          |
| POST  | `/api/offers/[id]/click` | трейдер | запис `CLICK`, ставить cookie атрибуції |
| GET   | `/api/admin/offers`      | ADMIN   | список + статистика                     |
| POST  | `/api/admin/offers`      | ADMIN   | створити                                |
| PATCH | `/api/admin/offers/[id]` | ADMIN   | редагувати / активувати / архівувати    |

Правила:

- `active` картка = `active = true` **і** `archivedAt = null` **і** зараз у межах  
  `[startsAt, endsAt]`. Якщо таких кілька — найменший `sortOrder`, потім найновіша.
- `/api/offers/active` віддає **тільки** `{ id, title, body, ctaLabel, tone }`. `targetUrl`  
  віддавати **не можна** — інакше клік можна обійти й статистика бреше. URL відкривається  
  через редірект із `/api/offers/[id]/click` (`302` + `Set-Cookie`).
- Атрибуція: cookie `pft_offer=<offerId>`, `httpOnly`, `SameSite=Lax`, 7 днів.
- Конверсія: у обробнику «замовлення оплачено» (webhook checkout) — якщо є cookie,  
  записати `PURCHASE` з `orderId` і сумою. Одна покупка = один запис (`@@unique` не  
  обов'язковий, але перевіряй існування перед вставкою, щоб ретрай вебхука не дублював).
- Усі адмін-роути — під наявний guard (`requireAdmin*`), не вигадуй новий.

### 10.3. Адмінка

- Нова секція `offers` у `components/admin/admin-desk.tsx` (додати в `SectionId`,  
  у масив секцій, у рендер) + `components/admin/offers-management.tsx`.  
  |  |  |  |  |  |  
  | --- | --- | --- | --- | --- |
- Список: `Title | Status (Live / Scheduled / Archived) | Period | Clicks | Purchases | |  |  |  | | --- | --- | --- |
  Revenue | CR% | дії`. Нові зверху. Архівовані — окремим фільтром, не видаляються.
- Форма: title, body, CTA label, target URL (валідація `https://`), tone, startsAt/endsAt,  
  active. Порожній `targetUrl` → збереження заборонене.
- Статистика рахується SQL-агрегацією по `PromoOfferEvent`, не в JS по всіх рядках.
- CR% = `purchases / clicks`, `—` при нулі кліків.

### 10.4. Картка в сайдбарі

`components/dashboard/promo-offer-card.tsx`:

- `useEffect` → `fetch('/api/offers/active')`; поки не завантажено або `null` → `return null`  
  (**ніякого скелетона** — картка не має «з'являтись і зникати»).
- Рендер: `<a href={'/api/offers/' + id + '/click'} target="_blank" rel="noopener noreferrer">`  
  — реальне посилання, не `onClick` + `window.open` (працює середній клік і клавіатура).
- Вигляд: `rounded-[12px]`, межа `rgba(255,255,255,.08)`, градієнт за `tone`, заголовок  
  12px/600, body 11px `#8FA3C4` (2 рядки, `line-clamp-2`), CTA-рядок 10px uppercase +  
  `ArrowUpRight`. Висота ≈ 96px.
- Місце: у `SidebarContent` після `<nav>`, перед карткою користувача, `px-3 pb-3`.
- У згорнутому сайдбарі (пункт 11) — не рендериться взагалі.
- Якщо запит упав — `null`, без retry-шторму.

**Приймання.**

- [ ] Немає жодної активної картки → у сайдбарі порожньо, верстка не зсунулась
- [ ] Створив в адмінці → картка з'явилась у трейдера після перезавантаження
- [ ] Клік відкриває сайт оффера і додає `CLICK` у статистику
- [ ] Оплачене замовлення після кліку додає `PURCHASE` з сумою
- [ ] Архівування прибирає картку в трейдера, але лишає рядок і статистику в адмінці
- [ ] `targetUrl` не видно в `/api/offers/active`
- [ ] Міграція зареєстрована в executor і проходить `npm run test:production-migrations`

---

## §3. Фінальна перевірка

```
npx tsc --noEmit
npm run lint
npm run test:unit
npm run build
```

`test:unit` обов'язковий: пункти 3, 4, 9 і 10 торкаються логіки, не лише верстки.

Візуальна перевірка (скріншот на 1512×900 до кожного пакета):

- [ ] Trade history не розтягує Order Ticket
- [ ] Символ живе в панелі графіка
- [ ] Ряд метрик нижчий, графік вищий
- [ ] На Overview одна кнопка Open Terminal
- [ ] У breached-банері немає Contact support
- [ ] BREACHED / FUNDED / ACTIVE мають різні значки
- [ ] У вихідні — `MARKET CLOSED`, не `DISCONNECTED`
- [ ] Reset без знижки підписаний `Reset`
- [ ] Payouts веде на виплати з тим самим акаунтом
- [ ] Сайдбар згортається плавно й пам'ятає стан
- [ ] Оффер-картка з'являється лише після створення в адмінці

---

## §4. Формат звіту

1. Пакет → файли → що змінено (по пунктах).
2. Для пункту 4 — лог кроку 0 (чому саме падало) і що саме це виправило.
3. Скріншоти: термінал (звичайний і breached), Overview, адмінка офферів, лист.
4. Результати `tsc / lint / test:unit / build`.
5. Що свідомо **не** зроблено і чому (наприклад, якщо пункт вимагав рішення продукту).
