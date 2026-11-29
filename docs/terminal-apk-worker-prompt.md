# Промпт для воркера: мобільний термінал PFT (Android APK)

> Один послідовний промпт. Виконуй пакети **в порядку §4**, коміт на кожен пакет.
> Специфікація — `docs/PFT-terminal-mobile-spec.md` (вона головніша за цей файл;
> якщо суперечність — виконуй специфікацію і напиши про розбіжність у звіті).
> Нічого не додавай «від себе». Наприкінці — звіт за шаблоном §10.

---

## §0. Контекст

Репозиторій: `C:/Users/User/Documents/Типовий проєкт`
Стек: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Prisma 6 + Postgres ·
Zustand · `lightweight-charts` · Capacitor 8 (уже використовується для `support-app/`).

Задача: зробити **мобільний застосунок трейдера** — Capacitor WebView, що вантажить
новий маршрут `/m`, з входом за торговими реквізитами (Login + Server + Password),
повноекранним чартом і повним набором торгових дій наявного веб-терміналу.

**Це не редизайн веб-терміналу.** `/dashboard/terminal` має лишитися без візуальних
і поведінкових змін. Уся робота — новий паралельний мобільний шар + один новий
endpoint авторизації.

### Що вже є (не переписувати, а переиспользовати)

| Що | Де |
|---|---|
| Стан книги рахунку (sync, ордери, позиції, close) | `lib/stores/useTerminalBook.ts` |
| Стан вибраного символу / котирувань / статусу фіду | `lib/stores/useTradingStore.ts` |
| Стан картки ордера | `lib/stores/useOrderTicketStore.ts` |
| Полінг котирувань 1 с + статус | `hooks/useMarketData.ts` |
| Чарт (lightweight-charts, лінії, жести) | `components/terminal/TradingChart.tsx` |
| Список символів, категорії | `components/terminal/SymbolPicker.tsx`, `lib/constants/symbols.ts` |
| Панель ордера (логіка валідації/превʼю) | `components/terminal/OrderPanel.tsx` |
| Таблиця позицій / правила | `components/terminal/PositionsTable.tsx` |
| Авторизація трейдера (cookie, сесія, scrypt) | `lib/trader/auth.ts`, `lib/trader/accounts.ts` |
| Rate limit / login risk / step-up | `lib/trader/rate-limit.ts`, `lib/trader/login-risk.ts`, `lib/email/codes.ts` |
| Гард акаунта | `lib/trader/guard.ts` (`authorizeAccount`) |
| Двигун (маржа, ризик, ордери) | `lib/trading/engine.ts` — **єдине джерело правди** |
| Кредити/сервери акаунта | `TradingAccount.mt5Login`, `.mt5Server`, `.leverage`, `.displayId` |
| Capacitor-зразок | `support-app/` (`capacitor.config.json`, `rebuild-apk.sh`) |

### Ключові факти (перевірено, не переперевіряй навмання)

- Сесія трейдера — httpOnly cookie `pft_trader`, HMAC, TTL 7 днів, один активний сеанс
  (`lib/trader/auth.ts`: `issueTraderSession`, `applyTraderCookie`, `requireTrader`).
- Пароль трейдера перевіряється `authenticateTrader(email, password)` —
  **переиспользуй її, не пиши нову перевірку хеша**.
- `TradingAccount.mt5Login` **не має `@unique`** — резолв акаунта роби через
  `findFirst` + звірку `mt5Server`, див. §5.1.
- Кольори свічок у чарті: `UP = '#10b981'`, `DOWN = '#f43f5e'` (`TradingChart.tsx:33-34`).
- `POST /api/trading/sync` віддає **всю книгу** (account + positions + pending + events) —
  це і є bootstrap застосунку.
- `POST /api/trading/order` приймає `{accountId, symbol, side, lots, stopLoss?, takeProfit?, quote?}`
  і читає `Idempotency-Key` з заголовка (`idempotencyKeyFromRequest`).

---

## §0.1. Припущення, прийняті замість уточнення

Якщо припущення суперечить коду — **не змінюй** рішення, напиши в звіті (§10).

| # | Припущення | Підстава |
|---|---|---|
| 1 | «Password» у формі входу = пароль, який трейдер **сам встановив** за посиланням із provisioning-листа (той самий, що на веб-логіні). Окремого «торгового» пароля брокера в системі **не існує** | `authenticateTrader` уже вміє його перевіряти; нових секретів і міграцій не треба |
| 1.1 | **Відновлення пароля в застосунку не робиться взагалі** — ні посилання, ні екрана, ні листа | рішення власника: працюємо через реквізити челенджу, окремого reset-флоу не існує |
| 2 | Сервер у формі — селект із вільним ввідом, значення з `mt5Server` | у трейдера може бути кілька серверів |
| 3 | Сесія для застосунку — та сама, що на вебі (без окремого TTL) | одна модель безпеки, менше коду |
| 4 | Ландшафт, біометрія, push, локалізація — **не робити** | поза скоупом етапу 1 (§12 специфікації) |
| 5 | Мова UI — англійська, рядки в одному `lib/mobile/copy.ts` | трейдери міжнародні |
| 6 | Таб «History» бере дані з `tradeHistory` у відповіді `sync`/`account` | нового endpoint не треба |

---

## §1. Жорсткі правила

1. **Один пакет = один коміт.** Повідомлення: `mobile N: <що зроблено>`.
2. **Не чіпай** `app/dashboard/**`, `components/dashboard/**`, `components/admin/**`,
   `android/**`, `support-app/**`, `lib/ai/**`, `app/api/support/**`, `auth.ts`.
   Веб-термінал має лишитися ідентичним.
3. **Не змінюй бізнес-логіку.** Ризик, маржа, ліміти, закриття — тільки через
   `lib/trading/engine.ts`. Якщо на клієнті «бракує» числа — бери його з `sync`.
4. **Жодних нових npm-залежностей** у корені. Дозволено лише в `terminal-app/`:
   `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/haptics`,
   `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/keyboard`.
5. **Жодних нових hex.** Тільки токени (`bg-background`, `bg-card`, `border-border`,
   `text-muted-foreground`, `text-primary`) + `#10b981`/`#f43f5e` для P/L і сторін.
6. **Жодних `alert/confirm/prompt`.** Тільки власні sheet/dialog.
7. **Міграції БД заборонені.** Етап 1 не потребує жодної.
8. Кожен пакет завершується зеленими `npx tsc --noEmit` і `npm run lint`
   (без нових попереджень; базовий рівень зафіксуй перед стартом).
9. **Не роби «покращень» поза списком.** Побачив баг — у звіт, не виправляй.
10. Перед редагуванням файлу — **прочитай його**. Не вгадуй сигнатури функцій.

---

## §2. Карта файлів

**Нові:**

```
app/m/layout.tsx                     мобільний shell: viewport, safe-area, тема, error boundary
app/m/page.tsx                       Quotes (таб 1)
app/m/login/page.tsx                 вхід за реквізитами
app/m/chart/[symbol]/page.tsx        чарт (таб 2)
app/m/trade/page.tsx                 позиції + pending (таб 3)
app/m/history/page.tsx               історія (таб 4)
app/m/more/page.tsx                  акаунт, правила, вихід (таб 5)

components/mobile/AppTabBar.tsx
components/mobile/AccountStrip.tsx
components/mobile/SymbolRow.tsx
components/mobile/ChartScreen.tsx
components/mobile/QuoteHeader.tsx
components/mobile/TradeButtons.tsx
components/mobile/OrderSheet.tsx
components/mobile/RiskRail.tsx
components/mobile/PositionCard.tsx
components/mobile/HistoryList.tsx
components/mobile/CredentialsCard.tsx
components/mobile/MobileGuard.tsx     сесія/акаунт/редиректи
components/mobile/mobile-theme.css    (за потреби; інакше — Tailwind-утиліти)

lib/mobile/copy.ts                    усі рядки UI
lib/mobile/format.ts                  ціни/пункти/лот/гроші (mono, tabular)
lib/mobile/useMobileBook.ts           обгортка над useTerminalBook + активний акаунт
lib/mobile/useConnection.ts           статус фіду, backoff, stale/offline
lib/mobile/useOrderSubmit.ts          in-flight lock + Idempotency-Key
lib/mobile/useRememberedLogin.ts      login/server у localStorage

app/api/auth/terminal-login/route.ts
app/api/auth/terminal-servers/route.ts
lib/trader/login-by-account.ts        резолв mt5Login → user + server-перевірка

terminal-app/                         Capacitor-проєкт (package.json, capacitor.config.json, android/)
terminal-app/rebuild-apk.sh           за зразком support-app/rebuild-apk.sh
docs/PFT-terminal-mobile-qa.md        чекліст ручного прогону (заповнює воркер)
```

---

## §3. Дизайн-контракт (коротко; повне — §6 специфікації)

- Фон `bg-background` (#070b16), картки `bg-card` (#111a2d), бордер `border-border` (#223052).
- Акцент дії — `bg-primary` (#4388ff) з `text-background`; SELL — `#f43f5e`, BUY — `#10b981`.
- Усі числа — `font-mono tabular-nums`.
- Висоти: top bar 52, tab bar 56 + safe-area, SELL/BUY 64, рядок списку 56.
- Тач-таргети ≥ 48 dp, проміжок ≥ 8 dp.
- Ніякого горизонтального скролу, ніяких `<table>`, ніякого hover-залежного UX.
- Портрет-lock: `viewport` у `app/m/layout.tsx` + `android:screenOrientation="portrait"` у маніфесті.
- Safe area: `pt-[env(safe-area-inset-top)]`, `pb-[calc(56px+env(safe-area-inset-bottom))]`.

---

## §4. Пакети

### Пакет 1 — авторизація за торговими реквізитами

**Файли:** `lib/trader/login-by-account.ts`, `app/api/auth/terminal-login/route.ts`,
`app/api/auth/terminal-servers/route.ts`, `scripts/terminal-login.test.ts`.

`login-by-account.ts`:
```ts
export async function resolveAccountByLogin(login: string, server: string):
  Promise<{ accountId: string; userId: string; email: string; mt5Server: string } | null>
```
- `login` тримиться; `server` — trim + case-insensitive порівняння з `mt5Server`.
- `prisma.tradingAccount.findFirst({ where: { mt5Login: login, archivedAt: null },
  select: { id, userId, mt5Server, user: { select: { email, role, archivedAt } } },
  orderBy: { createdAt: 'desc' } })`.
- Якщо `mt5Login` збігається в кількох акаунтів різних користувачів — `null` + `console.warn`
  (без деталей у відповідь).
- Повертає `null`, якщо сервер не збігається або `user.archivedAt != null` / `role !== 'TRADER'`.

`POST /api/auth/terminal-login`:
- Body: `{ login, server, password }`, усі — рядки, обовʼязкові, `login` ≤ 32, `server` ≤ 64.
- Rate limit **до** резолву: `terminal-login:<login>` 10/15 хв, `terminal-login-ip:<ip>` 100/15 хв
  (переиспользуй `isRateLimited`, `clientIp`).
- Резолв → `authenticateTrader(email, password)` → `null` = 401 `{ error: 'Invalid login, server or password.' }`.
- Login-risk (як у `/api/auth/login`): ризиковий → `issueStepUpEmailCode(email)` → `200 { stepUp: true }`.
- Успіх: `issueTraderSession`, `applyTraderCookie`, `recordSuccessfulLogin`,
  `resetRateLimit` обох ключів, `recordActivity({ action: 'TRADER_LOGIN', metadata: { method: 'terminal-credentials' } })`,
  запис активного акаунта (той самий механізм, що `/api/terminal/active-account`).
- Відповідь `200 { trader, accountId }`.

`GET /api/auth/terminal-servers`: `distinct mt5Server` з активних акаунтів, сортування,
`Cache-Control: public, max-age=600`. Тіло: `{ servers: string[] }`. Жодних інших полів.

**Тести** (`scripts/terminal-login.test.ts`, стиль як `scripts/auth-policy.test.ts`):
резолв за логіном; невідповідний сервер → null; архівований акаунт → null;
дубль логіна в різних юзерів → null; сервер case-insensitive; 401 не розрізняє причини.

**Готово, коли:** curl-логін повертає cookie і `accountId`; невірний пароль — 401 з єдиним текстом;
11-та спроба — 429; тести зелені.

---

### Пакет 2 — мобільний shell і навігація

**Файли:** `app/m/layout.tsx`, `components/mobile/AppTabBar.tsx`,
`components/mobile/MobileGuard.tsx`, `lib/mobile/copy.ts`, `lib/mobile/useMobileBook.ts`.

- `layout.tsx`: `'use client'` не потрібен; `viewport` з `themeColor: '#02040a'`,
  `width=device-width, initialScale=1, viewportFit=cover`, `userScalable=false`.
  Обгортка: `min-h-dvh bg-background text-foreground` + error boundary (`app/m/error.tsx`)
  із кнопкою `Reload`.
- `MobileGuard`: якщо `GET /api/auth/me` → 401 → `redirect('/m/login')`;
  якщо акаунтів немає → екран `No trading accounts yet` + посилання на білінг.
  Активний акаунт: `?account=` → `POST /api/terminal/active-account` → `useTerminalBook.init(accountId)`.
- `AppTabBar`: 5 табів (`Quotes`, `Chart`, `Trade`, `History`, `More`), іконки lucide
  (`Search`, `CandlestickChart`, `Layers`, `History`, `Menu`), active = `text-primary`
  + 2 px індикатор. Висота 56 + safe-area, `position: fixed`.
- `useMobileBook`: тонка обгортка — `init`, `sync` кожні 2 с (тільки коли таб видимий,
  `document.visibilityState === 'visible'`), експорт `account`, `positions`, `pending`,
  `metrics`, `refresh()`. **Ніякої нової логіки розрахунків.**

**Готово, коли:** `/m` без сесії веде на `/m/login`; з сесією показує таб-бар і порожній
каркас; back на корені показує діалог виходу (не закриває WebView одразу).

---

### Пакет 3 — екран входу

**Файли:** `app/m/login/page.tsx`, `lib/mobile/useRememberedLogin.ts`.

- Три поля з §5.2 специфікації; `inputMode="numeric"` для логіна, `autoComplete="current-password"`.
- Server: `<select>` зі списку `/api/auth/terminal-servers` + пункт `Other…` → текстове поле.
  Якщо список не завантажився — поле одразу текстове (форма не має ставати недоступною).
- `Sign in`: disabled поки поля порожні або йде запит; spinner у кнопці.
- Помилки — inline під полем, `role="alert"`, без Alert.
- `{ stepUp: true }` → екран 6-значного коду (`/api/auth/step-up-code`, `/api/auth/verify-step-up`),
  після успіху — `router.replace('/m')`.
- Запамʼятовуємо `login` + `server` у `localStorage` (`pft.terminal.login`), **не пароль**.
- **Жодного посилання на відновлення пароля, реєстрацію чи «потрібна допомога з входом».** На екрані лише три поля і кнопка.
- Клавіатура не перекриває кнопку (перевірити на 360×640).

**Готово, коли:** вхід реальним демо-акаунтом відкриває `/m`; після вбивства застосунку
login і server уже заповнені; невірний пароль дає один текст помилки.

---

### Пакет 4 — Quotes

**Файли:** `app/m/page.tsx`, `components/mobile/AccountStrip.tsx`,
`components/mobile/SymbolRow.tsx`, `components/mobile/RiskRail.tsx`, `lib/mobile/format.ts`.

- `AccountStrip`: `Equity`, `Free margin`, компактний DD-бар (daily/trailing, як у
  `PositionsTable` Rules monitor — **значення з `metrics`, не рахувати**).
- Список символів з `lib/constants/symbols.ts`, групи з §5.3 специфікації.
- Пошук по `symbol` і `displayName`; `Favorites` — `lib/stores/useFavoritesStore.ts`.
- Рядок: `symbol` (600), `displayName` (muted, 12 px), `bid`/`ask` (mono, tabular),
  `change%` (колір за знаком), `spread` у пунктах.
- Тап → `router.push('/m/chart/' + symbol)`. Long-press 400 мс + `Haptics.impact` → Order sheet.
- Skeleton на першому завантаженні (не спінер на весь екран).

**Готово, коли:** 40+ символів скролляться 60 fps, пошук миттєвий, довге натискання
відкриває sheet із правильним символом.

---

### Пакет 5 — Chart

**Файли:** `app/m/chart/[symbol]/page.tsx`, `components/mobile/ChartScreen.tsx`,
`components/mobile/QuoteHeader.tsx`, `components/mobile/TradeButtons.tsx`.

- Обгортка над `TradingChart` — **переиспользуй компонент**, додавши (лише за потреби)
  пропси `compact`/`hideToolbar`; не форкай 1463 рядки.
- Заголовок 52 dp: `SYMBOL ▾` (відкриває SymbolPicker), TF-дропдаун
  (`M1 M5 M15 H1 H4 D1`), індикатор `● LIVE/STALE/OFFLINE`.
- Підзаголовок 28 dp: ціна, спред, зміна за день.
- Чарт — `flex-1`, повноекранно, без зовнішніх падінгів; права шкала 64 dp.
- `TradeButtons` 64 dp: SELL (bid) зліва, BUY (ask) справа, `active:scale-[0.99]`,
  haptic `impact('medium')`, при `STALE/OFFLINE` — disabled + `Waiting for live price`.
- Тап по кнопці → Order sheet із зафіксованим боком і `quote`-снепшотом.
- Приховати зайве з десктопного чарта: контекстне меню, тулбар малювання — етап 1 їх не має.

**Готово, коли:** чарт займає весь екран між заголовком і кнопками; зум/скрол працюють
пальцем; лінії позицій видно; перехід між символами не перезавантажує сторінку.

---

### Пакет 6 — Order sheet

**Файли:** `components/mobile/OrderSheet.tsx`, `lib/mobile/useOrderSubmit.ts`.

- Bottom sheet 78% (наявний `components/ui/sheet.tsx` зі стороною `bottom`).
- Логіку валідації лотів і превʼю маржі/піп-вартості **переиспользуй** з
  `components/terminal/OrderPanel.tsx` та `lib/stores/useOrderTicketStore.ts` —
  винеси спільні обчислення в `lib/terminal/*`, якщо вони зашиті в JSX.
- `Risk rail`: `Daily loss used → після SL`, `Trailing floor` і відстань у пунктах.
  Значення — з `metrics` книги; нічого не рахувати локально, крім «після SL» (лінійна формула
  з уже наявного превʼю в `OrderPanel`).
- `useOrderSubmit`: 
  - guard `inFlight` (ref) → повторний тап ігнорується;
  - `Idempotency-Key: crypto.randomUUID()` генерується **на відкриття sheet** і не змінюється
    при повторній спробі того ж інтенту;
  - таймаут 15 с → стан `unknown` з текстом `Order status unknown — check Positions` і кнопкою
    `Refresh` (без авто-ретраю);
  - успіх → закрити sheet, тост `Order filled`, `haptic('light')`;
  - помилка → inline у sheet, кнопка знову активна.
- Під час `submitting` закриття sheet заблоковане.

**Готово, коли:** 20 швидких тапів по Confirm створюють рівно один ордер; SL/TP
передаються у правильних полях; при вимкненій мережі показується `unknown`, а не «успіх».

---

### Пакет 7 — Trade

**Файли:** `app/m/trade/page.tsx`, `components/mobile/PositionCard.tsx`.

- Зверху 2×2: `Equity`, `Balance`, `Daily`, `Trailing` (mono, кольори за станом).
- `Open positions` — картки: символ + бік-чип + лоти, P/L великим (колір за знаком),
  `SL`/`TP` дрібним, свайп ліворуч → `Close`.
- Закриття — bottom-sheet підтвердження (P/L, `Close` primary, `Cancel` ghost),
  запит `POST /api/trading/close`, той самий `inFlight`-guard.
- `Pending orders` — картки з `Cancel`.
- Порожні стани з §5.6 специфікації.
- P/L оновлюється з `sync` кожні 2 с, без «стрибків» (не перемонтовувати список —
  стабільний `key`).

**Готово, коли:** закриття позиції оновлює картку без перезавантаження; свайп не
конфліктує з вертикальним скролом.

---

### Пакет 8 — History і More

**Файли:** `app/m/history/page.tsx`, `components/mobile/HistoryList.tsx`,
`app/m/more/page.tsx`, `components/mobile/CredentialsCard.tsx`.

- History: групування за днями, sticky-хедер із денним P/L, фільтри `All/Winners/Losers`,
  період `7d/30d/All`. Дані — `tradeHistory` з книги/`/api/trading/account`.
- More: `CredentialsCard` (Account ID, Account Login, Server, Platform, Leverage) з copy +
  `Haptics.selection`; пароль не показується; `Risk rules` — числа з книги, текст із
  `docs/PFT-rulebook-v1.md` (не вигадувати); `Switch account` (якщо акаунтів > 1);
  `Log out` → `POST /api/auth/logout` + очищення локального стану (login/server лишити).

**Готово, коли:** copy кладе правильне значення в буфер; logout повертає на `/m/login`
без залишків сесії; після повторного входу відкривається той самий рахунок.

---

### Пакет 9 — Capacitor-проєкт і APK

**Файли:** `terminal-app/**`, `terminal-app/rebuild-apk.sh`, `.gitignore` (рядок на keystore).

- `capacitor.config.json` за зразком `support-app/`:
  `appId: com.pft.terminal`, `appName: PFT Terminal`, `server.url` з env
  `CAPACITOR_SERVER_URL` (дефолт `https://pft-app-prod.vercel.app/m`),
  `android.backgroundColor: '#070b16'`, `allowMixedContent: false`, `androidScheme: 'https'`.
- Плагіни: `@capacitor/haptics`, `@capacitor/status-bar` (dark style, колір `#070b16`),
  `@capacitor/splash-screen` (`#070b16`, 600 мс), `@capacitor/keyboard` (`resize: 'body'`).
- Маніфест: `screenOrientation="portrait"`, дозволи лише `INTERNET` + `VIBRATE`,
  `android:usesCleartextTraffic="false"`.
- `versionName 1.0.0`, `versionCode 1`.
- `rebuild-apk.sh`: `npm i && npx cap sync android && cd android && ./gradlew assembleRelease`,
  копіює артефакт у корінь як `PFT-Terminal-1.0.0.apk`.
- Keystore — **не комітити**; шлях через `TERMINAL_KEYSTORE` env, у скрипті — перевірка наявності.

**Готово, коли:** APK збирається, встановлюється на чистий пристрій, холодний старт
≤ 2.5 с, splash без білого кадру, застосунок не крутиться в ландшафт.

---

### Пакет 10 — Стабільність і звіт

**Файли:** `lib/mobile/useConnection.ts` (якщо ще не створений), `docs/PFT-terminal-mobile-qa.md`.

- `useConnection`: `LIVE` (age < 3 с), `STALE` (≥ 3 с), `OFFLINE` (2 послідовні помилки);
  backoff 1→2→4→8→15 с; при поверненні `visibilitychange` — негайний ретрай;
  при `online` event — скидання backoff.
- Глобальний банер `Connection lost — retrying` (не тост), read-only режим.
- Пройти чекліст §11 специфікації на пристрої, записати результат у `docs/PFT-terminal-mobile-qa.md`
  (таблиця: пункт · очікування · фактично · скріншот/відео · статус).

**Готово, коли:** усі пункти §11 «Стабільність» — `PASS`, або в звіті є обґрунтований
`BLOCKED` з причиною.

---

## §5. Контракти API (не змінюй формати без потреби)

### 5.1 `POST /api/auth/terminal-login`
```jsonc
// req
{ "login": "5189546534", "server": "PFT-Live-Server", "password": "secret" }
// 200
{ "trader": { "sub": "...", "email": "...", "name": "..." }, "accountId": "clx..." }
// 200 (ризиковий вхід)
{ "stepUp": true }
// 401
{ "error": "Invalid login, server or password." }
// 429
{ "error": "Too many attempts. Try again in a few minutes." }
```

### 5.2 `GET /api/auth/terminal-servers`
```json
{ "servers": ["PFT-Demo-Server", "PFT-Live-Server"] }
```

### 5.3 Наявні (не змінювати контракт)
- `POST /api/trading/sync` → `{ account, positions, pendingOrders, events, ... }`
- `GET /api/trading/quotes` → `{ quotes: [{ symbol, bid, ask, providerTime }], asOf }`
- `GET /api/trading/candles?symbol=EURUSD&timeframe=15m`
- `POST /api/trading/order` (заголовок `Idempotency-Key`)
- `POST /api/trading/close`
- `POST /api/terminal/active-account` → `{ accountId }`
- `POST /api/auth/logout`

---

## §6. Реалізаційні нотатки

- **Не форкай `TradingChart`.** Додай пропси (`compact?: boolean`, `showToolbar?: boolean`,
  `onQuoteTap?`), дефолти — поточна поведінка. Веб не має відчути змін.
- **Не форкай `OrderPanel`.** Витягни обчислення (маржа, піп-вартість, превʼю SL/TP)
  у чисті функції в `lib/terminal/`, якщо вони зараз у JSX; і веб, і мобільний
  мають кликати ті самі функції.
- **Не дублюй `useTerminalBook`.** Мобільний шар — обгортка (активний акаунт + visibility-пауза).
- Полінг: quotes 1 с, sync 2 с, **пауза при `document.hidden`** (економія батареї).
- Усі `fetch` — `cache: 'no-store'`, `AbortController` на розмонтування.
- Жодного `console.log` у проді; помилки — в наявний логер, без тіла запиту з паролем.
- `haptics` — тільки якщо платформа нативна (`Capacitor.isNativePlatform()`), інакше no-op.
- Форматування: `lib/mobile/format.ts` — `formatPrice(symbol, value)`, `formatMoney`,
  `formatPips`, `formatLots`. Не форматуй числа інлайн у JSX.

---

## §7. Перевірка перед комітом (кожен пакет)

```bash
npx tsc --noEmit
npm run lint
node scripts/run-db-free-tests.cjs --import tsx --test scripts/terminal-login.test.ts   # після пакета 1
```

Веб-регресія (після пакетів 5–6, де чіпаємо спільні компоненти):
- `/dashboard/terminal` відкривається, чарт малюється, ордер проходить;
- скріншот до/після — ідентичні (додай у звіт).

---

## §8. Заборонено

- Змінювати `app/dashboard/**`, `components/dashboard/**`, `components/admin/**`,
  `auth.ts`, `android/**`, `support-app/**`.
- Додавати бібліотеки UI, чартів, форм, іконок.
- Робити будь-який reset/відновлення пароля, реєстрацію, «забули пароль» — у застосунку цього немає (D3.1).
- Додавати ландшафтну орієнтацію, графічні інструменти (трендові лінії, Фібо), мультичарт.
- Писати нову перевірку пароля / новий формат сесії / нову таблицю.
- Рахувати маржу, P/L, ліміти на клієнті.
- Використовувати `alert/confirm/prompt`, `<table>`, hover-дії, світлу тему.
- Копіювати тексти, іконки чи розкладку MT5.
- Комітити keystore, `*.apk`, `node_modules`, `.env*`.

---

## §9. Порядок виконання

1. Зафіксуй базові `tsc`/`lint` (кількість попереджень) і запиши в звіт.
2. Пакети 1→10 послідовно, коміт на кожен.
3. Після пакета 9 — збери APK і прожени чекліст на пристрої.
4. Заповни `docs/PFT-terminal-mobile-qa.md`.
5. Звіт за §10.

Якщо пакет неможливий без порушення §8 — **зупинись на цьому пакеті**, опиши
блокер у звіті, переходь до наступного.

---

## §10. Шаблон звіту

```markdown
# Mobile terminal — звіт

## Стан
| Пакет | Статус | Коміт | Примітка |
|---|---|---|---|
| 1 … 10 | DONE / BLOCKED | abc1234 | |

## Що зроблено
- (по пакетах, 1–2 рядки)

## Перевірки
- tsc: OK (0 errors)
- lint: OK (N warnings, база була M)
- terminal-login tests: X passed
- веб-регресія /dashboard/terminal: OK (+ скріншоти)
- APK: PFT-Terminal-1.0.0.apk, встановлено на <пристрій>, cold start <X> с

## Розбіжності з специфікацією
- (що саме, чому, що зробив)

## Знайдені баги поза скоупом
- (файл:рядок — опис; НЕ виправляти)

## Ризики
- (що варто знати власнику)
```
