# /terminal: інтерактивний воркспейс + меню завантаження — звіт

ТЗ: `docs/terminal-interactive/worker-prompt.md`. Сторінка `app/terminal/page.tsx` **не змінювалася**. Усе — клієнтське демо без реальних позицій, ордерів, API, БД чи акаунтів.

## Що зроблено

### Задача 1 — клікабельний воркспейс
Архітектура за §3.1:
- `components/terminal-page/workspace.tsx` **лишився серверним** компонентом: `<section>`, `<SectionHeading>`, shell `home-card cosmic-card` + `WindowBar`, рендер `<WorkspaceDemo />`. Жодних клієнтських хуків/івентів тут.
- `components/terminal-page/workspace-demo.tsx` — новий `'use client'`. Єдиний стан через `useState` (`active`, `side`, `placed`); без `localStorage`, URL-параметрів, глобальних сторів. Стартує з `Overview` щоразу.
- `components/terminal-page/workspace-panels.tsx` — чисті презентаційні панелі (без власних хуків).

Навігація (§3.2) — 5 пунктів, `<button type="button">`, не лінки, назви за §3.2:
`Overview` (LayoutDashboard) · `Trading accounts` (Layers) · `Payouts & certificates` (Award) · `Trading journal` (BookOpen) · `Settings & KYC` (ShieldCheck).
Джерело іконок/назв звірено з `components/dashboard/nav-config.ts`; реальні маршрути `/dashboard/*` **не лінкуються**.

Панелі (§3.3):
1. **Overview** — перенесено як є: шапка акаунта, смуга котировок (Bid/Ask/Spread/24h/Equity/Open P&L), `TerminalChart`, таблиця `POSITIONS`. Статус `Active — Funded`, без зеленого `Live`.
2. **Trading accounts** — дві картки: `Funded` та `Evaluation`; план, фаза, equity, смуга використаного дроудауну. Числа лише з `DEMO`.
3. **Payouts & certificates** — 3 рядки історії виплат (дата/сума/`Paid`), «Next payout» з `PayoutCountdown` (перевикористаний, не переписаний), картка сертифіката з публічним ID `DEMO.certificateId`.
4. **Trading journal** — win rate `DEMO.winRate`, дні `DEMO.tradingDays`, три останні угоди з `POSITIONS` (символ, напрям, результат).
5. **Settings & KYC** — лише read-only рядки: плече, блекаут навколо новин, статус верифікації. Без тумблерів.

Правила вмісту: **усі числа лише з `demo-data.ts`**; нові значення додано в `DEMO`; жодних нових продуктових обіцянок; нейтральні підписи (`Snapshot`, `Demo`, `Read-only`, `Preview`), без `Live` на демо-даних.

Ордер-тікет (§3.4): `SELL`/`BUY` — кнопки з видимим активним станом (`aria-pressed`, `ring`); синій BUY / danger SELL у десктопному мокапі (НЕ уніфіковано з мобільним `--m-buy/--m-sell`, як вимагає §5); `Volume/Stop loss/Take profit/Risk` — статичні; `Place order` — кнопка з інлайн-підтвердженням `Demo only — no order is sent.` (`role="status"`). Нічого не відправляє, нікуди не веде.

Мобільна поведінка (§3.5): на `< lg` один `tablist` як горизонтальний сегментований перемикач (іконка + короткий підпис `Overview/Accounts/Payouts/Journal/Settings`, `overflow-x-auto`); активний пункт підсвічений як на десктопі; тікет — компактний блок **під** панеллю; `min-w-0`, таблиця позицій скролиться всередині; на 360/390px немає горизонтального overflow сторінки (перевірено через CDP `scrollWidth`).

Доступність (§3.6): `role="tablist"`, `role="tab"` + `aria-selected` + `aria-controls`, `role="tabpanel"` + `aria-labelledby`, `tabIndex` roving; `ArrowLeft/ArrowRight` перемикають фокус, `Home/End` — перший/останній; `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight` на всіх контролах; усі іконки `aria-hidden="true"`; `aria-pressed` для SELL/BUY.

### Задача 2 — меню завантаження (APK + iOS)
`components/terminal-page/download-menu.tsx` — новий `'use client'`.
Контракт (§4.1): `const APK_URL = '/downloads/pft-terminal.apk'`; `const APK_AVAILABLE = false`. Один перемикач в одному місці.

- **Android**: показується завжди. `APK_AVAILABLE=false` → `disabled`/`aria-disabled="true"`, `cursor-not-allowed`, приглушений колір, бейдж `Soon`, підпис «Build in review»; клік нічого не робить, **не веде на 404**. `APK_AVAILABLE=true` → той самий пункт стає `<a href={APK_URL} download>`, нічого більше не змінюється. Подія `terminal_download_android` — лише коли `APK_AVAILABLE===true` і пункт натиснуто.
- **iOS**: завжди; без бекенду і зовнішніх посилань; клік розкриває три кроки `1. Відкрий у Safari · 2. Натисни Share · 3. Add to Home Screen`.
- Тригер: `Download` + `Download` (lucide); другорядний стиль з `Log in` (`h-12 rounded-full border border-white/15 px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200`).
- Панель: `absolute`, ~260px, `rounded-2xl border border-white/10 bg-card/95 backdrop-blur-xl`, тінь; `max-w-[calc(100vw-2rem)]`; `aria-haspopup="menu"`, `aria-expanded`, `role="menu"`/`role="menuitem"`, `aria-expanded` на iOS.
- Закриття: `Escape`, клік поза панеллю (`pointerdown`), вибір пункту (Android / повторний iOS); після закриття фокус на тригер. Клавіатура: `ArrowDown/ArrowUp`, `Home/End`, `Escape`; на відкритті фокус на перший пункт.
- Розміщення: **hero**, поруч із `Open the terminal` (`components/terminal-page/hero.tsx`, вставка `<DownloadMenu />`); в інші секції не додано. Копірайт hero не змінено.

### Аналітика (§6)
`lib/analytics/events.ts` — додано рівно три івенти `terminal_download_open`, `terminal_download_android`, `terminal_download_ios`. Виклики через `trackEvent` (`lib/analytics/track.ts`): open→`terminal_download_open`, android→`terminal_download_android` (лише коли `APK_AVAILABLE===true`), ios→`terminal_download_ios`. Більше нічого в аналітиці не змінено; `app/api/events/route.ts` читає той самий масив, не чіпав.

### Дані (§3.3)
`components/terminal-page/demo-data.ts` — нові лише демо-значення в `DEMO`, без нових «вигаданих метрик»: `evaluationPlan`, `evaluationPhase`, `evaluationClosedPnl`, `evaluationEquity`, `evaluationDrawdownUsed`, `evaluationDrawdownLimit`, `evaluationDrawdownLeft`, `payoutHistory` (3×`Paid`; перша сума = `share80`), `certificateId`, `leverage`, `newsBlackout`, `kycStatus`. Арифметика в шапці файлу оновлена:
- equity = startingBalance + closedPnl + openPnl = 25000 + 2102.6 + 182 = 27284.6
- evaluation equity = startingBalance + evaluationClosedPnl = 25000 + 1140 = 26140
- evaluation drawdown left = limit − used = 5000 − 860 = 4140
- share80 = 80% totalPnl = 1827.68; sum of open positions = openPnl = 182; payout history — snapshot.
`POSITIONS` не змінено. Дизайн-токени не змінені; **BUY/SELL кольори не уніфіковані** (десктопний мокап синій/`danger`, мобільний `phone.tsx` зелений).

## Створені / змінені файли
**Створено:**
- `components/terminal-page/workspace-demo.tsx`
- `components/terminal-page/workspace-panels.tsx`
- `components/terminal-page/download-menu.tsx`
- `docs/terminal-interactive/evidence/{workspace-1440,workspace-1024,workspace-390,download-open-1440,download-ios-steps-390,panel-payouts-1440}.png`
- `docs/terminal-interactive/report.md`

**Змінено (лише мої правки):**
- `components/terminal-page/workspace.tsx` (серверна обгортка, лишено серверним)
- `components/terminal-page/demo-data.ts`
- `components/terminal-page/hero.tsx` (імпорт + `<DownloadMenu />`, нічого іншого)
- `lib/analytics/events.ts` (+3 івенти)

**Не змінено:** `app/terminal/page.tsx`, `features`, `faq`, `final-cta`, `hero`-копірайт (окрім вставки), `phone.tsx`, `chart.tsx`, `payout-countdown.tsx`, `tracked-link.tsx`, `track.ts`, `app/api/events/route.ts`, `/m`, `/dashboard`, `components/mobile/*`, `components/terminal/*`, все поза вище.

## Що перевірено і як (§9, §8)
- `npx tsc --noEmit` → **0 помилок**.
- `npm run lint` → **0 errors у змінених файлах** (`npx eslint <my files>` чисто); репозиторій загалом дає **1 попередня помилка** у `app/api/support/ai/visitor-chat/route.ts:56` (`expiresAt` не використовується) — це НЕ мої зміни; +86 warnings (багато попередніх у `components/terminal/*`, мої файли — 0).
- `npm run test:unit` → мої зміни не впливають; **2 набори падають через середовище, не через код** (див. нижче). Решта перевірених наборів (test:market-hours … test:scroll-craft) — **0 fail**.
- `npm run build` → **успішний** (prisma generate + `next build`, 61 маршрутів, `/terminal` ƒ).
- Браузер (вбудований Chromium + окремий headless Chrome CDP): `/terminal`, **консоль без помилок**; кліки/клавіатура перевірені:
  - усі 5 пунктів перемикають панель, `aria-selected` коректний, `aria-labelledby` оновлюється, `aria-controls`→`workspace-panel`, старт `Overview`, roving tabindex `-1/0`, `ArrowRight→Accounts`, `End→Settings & KYC`, `Home→Overview`, `ArrowLeft` wraparound;
  - `SELL`/`BUY` toggle `aria-pressed`, `Place order` → `Demo only — no order is sent.`;
  - `Download` `aria-haspopup=menu`+`aria-expanded`, `role=menu/menuitem`, Android `aria-disabled=true` + `Soon` + `Build in review`, **клік Android нічого не робить** і `location.pathname` лишається `/terminal`, iOS `aria-expanded` + 3 кроки + **немає `<a href>`**, `Escape` закриває + фокус на тригер, клік поза закриває + фокус на тригер;
  - аналітика `POST /api/events` → 204 для open/ios; `terminal_download_android` не спрацьовує при `APK_AVAILABLE=false`;
- Адаптивність через CDP `Emulation.setDeviceMetricsOverride` + `Page.captureScreenshot`: **1440 / 1024 / 390 / 360**, `document.documentElement.scrollWidth === innerWidth`, **немає горизонтального overflow**; повністю клікабельно. Скріншоти — у `docs/terminal-interactive/evidence/`.

Примітка: у цьому середовищі модель **не підтримує читання зображень**, тому PNG-докази збережено, але не переглянуті візуально; функціональні перевірки виконані через a11y-снапшоти, DOM-запити та `scrollWidth`.

## Свідомо НЕ зроблено (§7 + захисти)
- Реальні позиції/ордери/торгові виклики, `fetch` до `/api/*`, Prisma, авторизація; реєстрація/створення акаунта. (Аналітика лишається наявним `trackEvent`→`/api/events`, це вимагає §6.)
- Не змінено `/m`, `/dashboard`, `components/mobile/*` (лише читання для звірки дизайну); не чіпав `components/terminal/*`.
- Немає service worker; **без нових npm-залежностей** (тимчасовий `.tmp-cdp.cjs` для знімків використовував наявний `ws`, після використання видалений).
- Не змінено копірайт інших секцій (`hero`, `features`, `faq`, `final-cta`), окрім вставки `<DownloadMenu />`.
- Не додав нових кольорів, не «вирівнював» BUY/SELL, не поставив `Live`, без вигаданих метрик/обіцянок; Android поки `Soon` (`APK_AVAILABLE=false`); `public/downloads/pft-terminal.apk` **не створено**; iOS без App Store / зовнішніх посилань.
- **Нічого не комітити й не пушити**; зміни лишено в робочому дереві. (`graphify update .` оновив гітігнорований `graphify-out/`.)

## Попередні проблеми (НЕ мої зміни)
- `npm run lint`: 1 попередня помилка у `app/api/support/ai/visitor-chat/route.ts:56`.
- `npm run test:unit`: `test:runtime-smoke` → `scripts/prisma-proxy-195.test.ts` (2 fail) і `test:diagnostics` → `scripts/ai-support-diagnostics.test.ts` (8 fail): `TypeError [ERR_INVALID_ARG_VALUE]: The property 'options.exports' cannot be used with 'options.namedExports'` + Prisma `$transaction` mock internals — несумісність наявних `node --test` `mock.module` з поточною Node (v24) / `@prisma/client@6.19.3`; жоден із цих тестів не імпортує мої файли.
- `THREE.Clock` deprecation warning з `phone.tsx` (попереднє), не моє.
- **Одночасність:** інший процес у цьому репозиторії править `components/terminal-page/phone.tsx`, створює `components/terminal-page/phone-stage.tsx` і змінює `app/api/support/ai/visitor-chat/route.ts`. Ці зміни **не мої** і не чіпалися. Під час перевірки dev-сервер тимчасово віддавав 502/парс-помилки `phone.tsx`, поки той процес писав файл; фінальний `npx tsc`, `npm run lint`, `npm run build` та production `next start` `/terminal` без помилок консолі. (Я запускав `npm run build` паралельно з dev-сервером; для чистої перевірки підняв `next start` на окремому порту.)
