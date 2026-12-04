# /terminal: інтерактивний воркспейс + завантаження застосунку

**ТЗ для воркера.** Репозиторій: PFT Terminal (Next.js App Router, TypeScript, Tailwind v4).
Сторінка: `/terminal` → `app/terminal/page.tsx`.

---

## 0. Мета двома реченнями

Зробити мокап воркспейсу на `/terminal` **клікабельним** — щоб відвідувач міг перемикати
розділи й тицяти кнопки, як у справжньому терміналі, — і додати **меню завантаження
застосунку** з двома пунктами: Android (APK, поки недоступний) та iOS (кнопка встановлення).

Усе — **демо на клієнті**. Жодних реальних позицій, ордерів, API, БД чи окремого акаунта.

---

## 1. Що вже є в коді (перевірено, не вигадуй іншого)

| Файл | Що там зараз |
|---|---|
| `app/terminal/page.tsx` | Рендерить `TerminalHero`, `MetricsStrip`, `WorkspaceSection`, `FeaturesSection`, `FaqSection`, `TerminalFinalCta` (рядки 32–38) |
| `components/terminal-page/workspace.tsx` | `WorkspaceSection` — **серверний** компонент. Мокап воркспейсу |
| `components/terminal-page/demo-data.ts` | `DEMO` (рядки 10–42) і `POSITIONS` (44–48) — **єдине джерело всіх чисел** |
| `components/terminal-page/chart.tsx` | `TerminalChart` — чистий SVG, детермінований, без `Math.random` |
| `components/terminal-page/phone.tsx` | `Phone` — мокап телефону, `variant: 'quotes' \| 'positions'` |
| `components/payout-countdown.tsx` | `PayoutCountdown` — уже клієнтський, переиспользуй, не переписуй |
| `components/analytics/tracked-link.tsx` | `TrackedLink` — `<a>` + один analytics-івент |
| `lib/analytics/events.ts` | Білий список івентів (рядки 8–29). Додаєш івент — додаєш **тільки сюди** |
| `components/dashboard/nav-config.ts` | `DASHBOARD_VIEWS` (рядки 3–12) — **реальні** назви розділів дашборда |
| `components/mobile/mobile-design.css` | Дизайн-система мобільного терміналу (`--m-up`, `--m-down`, `--m-buy`, `--m-sell`, `.m-panel`, `.m-tab` …) |
| `components/mobile/AppTabBar.tsx` | Реальний таб-бар застосунку: Quotes / Chart / Trade / History / More |

**Де зараз проблема.** У `workspace.tsx`:
- сайдбар — це `<span>`, не кнопки (рядки 62–71), тому нічого не натискається;
- сайдбар і ордер-тікет сховані під `lg:` (рядки 58 і 131) — **на телефоні їх просто немає**;
- вміст центру зашитий під «Overview»;
- кнопки `SELL`/`BUY`/`Place order` — теж `<span>`.

**Чого немає зовсім:** жодної згадки `.apk`, Play Store чи App Store у репозиторії; каталогу
`public/downloads/` не існує. Тобто меню завантаження треба створити з нуля.

---

## 2. Референси

### 2.1 Що саме зробити клікабельним

![Мокап воркспейсу: червоним обведено сайдбар і весь макет](./assets/workspace-clickable.png)

Червоне коло зліва — пункти `Overview / Analytics / Payouts / Certificates / Settings`.
Друге коло — весь макет: усе, що виглядає як контрол, має бути контролом.

### 2.2 Як має виглядати меню завантаження

![Ескіз: кнопка Download, під нею два пункти — Android та iOS](./assets/download-menu-sketch.png)

Кнопка **Download** → розкривається невелика панель із двома пунктами: **Android** та **iOS**.

---

## 3. Задача 1 — клікабельний воркспейс

### 3.1 Архітектура (обов'язково)

`workspace.tsx` **лишити серверним** компонентом. Інтерактивну частину винести в новий
клієнтський компонент:

```
components/terminal-page/workspace.tsx        → серверна обгортка: <section>, <SectionHeading>, рендер <WorkspaceDemo />
components/terminal-page/workspace-demo.tsx   → 'use client': стан активної вкладки, панелі, тікет
components/terminal-page/workspace-panels.tsx → (за бажанням) чисті презентаційні панелі
```

Стан — **тільки** `useState` усередині `WorkspaceDemo`. Без `localStorage`, без URL-параметрів,
без глобальних сторів: демо має починатися з «Overview» при кожному заході.

### 3.2 Навігація: 5 пунктів, назви — реальні

Мокап має 5 пунктів, але підписи мусять збігатися з реальним дашбордом
(`components/dashboard/nav-config.ts`). Використай саме ці:

| Пункт у мокапі | Реальна назва | Іконка (lucide) | Реальний маршрут (для довідки, **не лінкуй**) |
|---|---|---|---|
| Overview | `Overview` | `LayoutDashboard` | `/dashboard/overview` |
| Accounts | `Trading accounts` | `Layers` | `/dashboard/accounts` |
| Payouts | `Payouts & certificates` | `Award` | `/dashboard/payouts` |
| Journal | `Trading journal` | `BookOpen` | `/dashboard/journal` |
| Settings | `Settings & KYC` | `ShieldCheck` | `/dashboard/settings` |

> **Не роби з них посилання.** Це демо-перемикачі, а не навігація в дашборд: у відвідувача
> без акаунта вони ведуть у нікуди. Використовуй `<button type="button">`.

### 3.3 Панелі

Перемикання має міняти центральну колонку. П'ять станів:

1. **Overview** — те, що вже є зараз: шапка акаунта, смуга котировок (Bid/Ask/Spread/24h/Equity/Open P&L),
   `TerminalChart`, таблиця позицій. Нічого не ламай, просто перенеси.
2. **Trading accounts** — дві картки акаунтів: одна `Funded`, друга `Evaluation`. У кожній: план,
   фаза, equity, смуга використаного дроудауну. Числа — з `DEMO`.
3. **Payouts & certificates** — три рядки історії виплат (дата, сума, статус `Paid`), блок
   «Next payout» з `PayoutCountdown`, і картка сертифіката з публічним ID.
4. **Trading journal** — win rate `DEMO.winRate`, торгові дні `DEMO.tradingDays`, три останні угоди
   (символ, напрям, результат) — візьми з `POSITIONS`, не вигадуй нових.
5. **Settings & KYC** — лише **read-only** рядки: плече, блекаут навколо новин, статус верифікації.
   Ніяких тумблерів, які вдають, що щось зберігають.

Правила вмісту панелей:
- Усі числа — **тільки** з `demo-data.ts`. Якщо для панелі потрібне нове число — додай його в
  `DEMO` і **онови арифметику у шапці файлу** (`equity = startingBalance + closedPnl + openPnl` тощо).
- Жодних нових продуктивних обіцянок (типу «99.98% uptime», «38 ms»). Дизайн — так, вигадки — ні.
- Не став зелений бейдж `Live` на демо-дані. Нейтральні підписи (`Preview`, `Demo`, `Snapshot`).

### 3.4 Ордер-тікет

- `SELL` / `BUY` — кнопки, що перемикають вибрану сторону (видимий активний стан).
- `Volume / Stop loss / Take profit / Risk` — лиши статичними рядками. Не роби числові інпути.
- `Place order` — кнопка, яка показує **інлайн-підтвердження** під собою:
  «Demo only — no order is sent.» Нічого не відправляє, нікуди не веде.

### 3.5 Мобільна поведінка (це ключова частина задачі)

Зараз на `< lg` сайдбар і тікет зникають, і мокап стає неклікабельним. Треба:

- на `< lg` замість сайдбара — **горизонтальний сегментований перемикач** з тими ж 5 пунктами
  (іконка + короткий підпис), з горизонтальним скролом, якщо не влазить;
- активний пункт підсвічується так само, як у десктопному сайдбарі;
- ордер-тікет на мобільному — компактний блок **під** панеллю, не праворуч;
- на 360px не має бути горизонтального overflow сторінки (сама таблиця позицій скролиться всередині).

### 3.6 Доступність

- Патерн табів: контейнер `role="tablist"`, кнопки `role="tab"` + `aria-selected` + `aria-controls`,
  панель `role="tabpanel"` + `aria-labelledby`.
- Стрілки ← → переводять фокус між табами (roving tabindex). `Home`/`End` — на перший/останній.
- Видимий `focus-visible:ring-2 focus-visible:ring-highlight` на всіх контролах.
- Усі іконки — `aria-hidden="true"`.

---

## 4. Задача 2 — меню завантаження (APK + iOS)

### 4.1 Компонент

Новий файл: `components/terminal-page/download-menu.tsx`, `'use client'`.

Контракт:

```ts
// Файлу ще немає — він з'явиться, коли зберуть APK. Перемикач має бути в одному місці.
const APK_URL = '/downloads/pft-terminal.apk'
const APK_AVAILABLE = false
```

- `APK_AVAILABLE = false` → пункт **Android** показується, але `disabled` (`aria-disabled="true"`,
  `cursor-not-allowed`, приглушений колір) з бейджем `Soon` і підписом «Build in review».
  Клік нічого не робить і **не веде на 404**.
- `APK_AVAILABLE = true` → той самий пункт стає справжнім `<a href={APK_URL} download>`.
  Нічого більше міняти не треба — це вся умова.
- Пункт **iOS** існує завжди і працює без бекенду: при кліку розкриває три короткі кроки
  «1. Відкрий у Safari · 2. Натисни Share · 3. Add to Home Screen». Жодних зовнішніх посилань,
  бо застосунку в App Store ще немає.

### 4.2 Поведінка та вигляд

- Тригер: кнопка `Download` з іконкою `Download` (lucide). У hero зараз **одна** кнопка (синя
  `Open the terminal`), тому другорядний стиль бери з кнопки `Log in` у `final-cta.tsx` (рядки 26–32):
  `h-12 rounded-full border border-white/15 px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200`.
- Панель: `absolute`, ширина ~260px, `rounded-2xl border border-white/10 bg-card/95 backdrop-blur-xl`,
  тінь як у карток сторінки. На мобільному — `max-w-[calc(100vw-2rem)]`, не вилазить за екран.
- `aria-haspopup="menu"`, `aria-expanded`, `role="menu"` / `role="menuitem"`.
- Закриття: `Escape`, клік поза панеллю, вибір пункту. Після закриття фокус повертається на тригер.
- Місце на сторінці: **hero**, поруч із «Open the terminal». В інші секції не додавай.

---

## 5. Дизайн: чим звірятися

**Правило:** якщо мокап і реальний компонент розходяться — правий реальний компонент.

- Токени — `app/globals.css`: `--primary #4388ff`, `--highlight #55d6e8`, `--border #223052`,
  `--card #111a2d`, `--muted-foreground #8fa3c4`, `--danger #f43f5e`, `--warning #f59e0b`,
  `--background #070b16`.
- Мобільний застосунок — `components/mobile/mobile-design.css` і `components/mobile/*.tsx`:
  `--m-up #2fd8a4`, `--m-down #fb7185`, `--m-buy #22c98f`, `--m-sell #f43f5e`.
- **Кольори BUY/SELL не уніфікуй — у продукті вони різні, і це навмисно:**
  - десктопний `components/terminal/OrderPanel.tsx` → `BUY` = `primary` (синій), `SELL` = `danger`;
  - мобільний застосунок (`--m-buy`) → `BUY` = зелений, `SELL` = `--m-sell`.
  Тобто `workspace.tsx` тримає синій BUY, а `phone.tsx` — зелений. **Не «вирівнюй» це.**
- Не вводь нових кольорів понад наявні. Не додавай нових залежностей.

---

## 6. Аналітика

Додай у `lib/analytics/events.ts` (рядки 8–29) три івенти:

```ts
'terminal_download_open',
'terminal_download_android',
'terminal_download_ios',
```

Виклики — через `trackEvent` з `lib/analytics/track.ts`:
- `terminal_download_open` — при відкритті меню;
- `terminal_download_android` — лише коли `APK_AVAILABLE === true` і пункт реально натиснуто;
- `terminal_download_ios` — при розкритті інструкції.

Більше нічого в аналітиці не чіпай. Роут `app/api/events/route.ts` читає той самий масив —
окремо правити його не треба.

---

## 7. Заборонено

- Реальні позиції, ордери, торгові виклики, `fetch` до `/api/*`, Prisma, авторизація.
- Реєстрація або створення будь-якого акаунта «для демо».
- Зміни в `/m`, `/dashboard`, `components/mobile/*` (окрім читання для звірки дизайну).
- Service worker.
- Нові npm-залежності.
- Вигадані метрики й продуктові обіцянки.
- Правки копірайту інших секцій (`hero`, `features`, `faq`, `final-cta`), окрім вставки
  `<DownloadMenu />` у hero.
- `git commit`, `git push`, деплой.

---

## 8. Критерії приймання

1. Кожен із 5 пунктів перемикає панель; активний стан видно; стан скидається на «Overview» при перезаході.
2. На 1440 / 1024 / 390 px макет повністю клікабельний, горизонтального overflow немає.
3. `SELL`/`BUY` перемикають сторону; `Place order` показує «Demo only — no order is sent.».
4. Меню `Download` відкривається, закривається по `Escape` і кліку поза; Android — `Soon` і
   неактивний; iOS — розкриває три кроки; жоден пункт не веде на 404.
5. Перемикання вкладок і меню працює з клавіатури; `aria-selected` / `aria-expanded` коректні.
6. `workspace.tsx` лишився серверним компонентом; інтерактив — у `workspace-demo.tsx`.
7. Усі числа на сторінці походять з `demo-data.ts`; арифметика в шапці файлу оновлена, якщо додав числа.
8. Немає помилок у консолі браузера на `/terminal`.

---

## 9. Перевірка перед здачею

```bash
npx tsc --noEmit          # 0 помилок
npm run lint              # 0 errors (warnings не рахуються, якщо не нові)
npm run test:unit         # 0 fail
npm run build             # успішний білд
```

Плюс скріншоти в `docs/terminal-interactive/evidence/`:
`workspace-1440.png`, `workspace-1024.png`, `workspace-390.png`,
`download-open-1440.png`, `download-ios-steps-390.png`, `panel-payouts-1440.png`.

---

## 10. Звіт

Напиши `docs/terminal-interactive/report.md`: що зроблено, які файли створені/змінені, що
перевірено і як, що свідомо не робив і чому. Нічого не комітити й не пушити — зміни лишити
в робочому дереві.
