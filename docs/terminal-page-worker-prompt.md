# Промпт воркеру: сторінка `/terminal`, тизер на головній, PWA для `/m`

> Термінал — це те, за що нам платять. Зараз на головній про нього два абзаци й
> один застарілий мокап. Це завдання робить термінал окремим продуктом зі своєю
> сторінкою, і робить обіцянку «встановлюється на телефон» правдою, а не текстом.

Макет, який треба реалізувати: `docs/mockups/pft-terminal-page.html`
(відкрити у браузері; внизу сторінки — варіант компактної секції для головної).

---

## 0. Роль і результат

Ти — фронтенд-воркер у Next.js App Router репозиторію `PFT.2`. Ти робиш три
пов'язані речі:

1. **Нова публічна сторінка `/terminal`** — повноцінна продуктова сторінка
   терміналу (7 секцій, як у макеті).
2. **Заміна секції на головній**: `components/dashboard-preview.tsx` (старий
   мокап з вигаданим інтерфейсом) → компактний тизер, що веде на `/terminal`.
3. **Справжній PWA для `/m`**: манифест, іконки, standalone-режим, install-prompt.
   Зараз `public/staff-manifest.webmanifest` є тільки для персоналу, у
   торгового терміналу манифесту немає взагалі.

Результат: зміни в робочому дереві + звіт за формою §11.
**Нічого не комітити, не пушити, не деплоїти** без окремої команди.

---

## 1. Що є зараз (перевірено в коді 30.11.2026)

| Річ | Стан |
|---|---|
| `app/terminal/` | **не існує** — сторінку створюєш з нуля |
| `components/dashboard-preview.tsx` | мокап: `portal.pft.trade/accounts/PFT-200481`, $27,200, win rate 64.2%, «11 / 4 min» — інтерфейс **не відповідає** реальному терміналу |
| `components/equity-chart.tsx` | `EQUITY_START = 100_000`, використовується **тільки** в `dashboard-preview.tsx` |
| `components/payout-countdown.tsx` | `CYCLE_MS = 14 днів` — суперечить правилу «payout не частіше ніж раз на 7 днів» |
| `app/m/*` | реальний мобільний термінал: `/m`, `/m/chart/[symbol]`, `/m/trade`, `/m/history`, `/m/more` |
| Манифест трейдера | **немає**. Є лише `public/staff-manifest.webmanifest` (scope `/staff`) |
| `sharp` | встановлений (можна генерувати PNG-іконки з `public/icon.svg`) |
| Plerdy | стоїть тільки на `/` (`components/analytics/plerdy.tsx`), політика §5 уже згадує «public marketing pages» |
| Аналітика | `lib/analytics/events.ts` — allowlist із 15 подій, спільний з `app/api/events/route.ts` |
| Дизайн-токени | `app/globals.css`: `--background #070b16`, `--card #111a2d`, `--primary #4388ff`, `--highlight #55d6e8`, `--muted-foreground #8fa3c4`, `--border #223052`, `--danger #f43f5e`, `--warning #f59e0b` |
| Sitemap / robots | не існують — не створюй їх у цьому завданні |

---

## 2. Обов'язкове читання перед першим рядком коду

1. `CLAUDE.md` і `AGENTS.md` у корені — правила репозиторію.
2. `app/page.tsx`, `components/site-header.tsx`, `components/site-footer.tsx`,
   `components/section-heading.tsx` — щоб не винаходити власний каркас.
3. `components/terminal/TerminalHeader.tsx`, `TerminalWorkspace.tsx`,
   `OrderPanel.tsx`, `PositionsTable.tsx` — **реальний** вигляд терміналу
   (кольори, підписи Bid/Ask/Spread/24h, статуси акаунта).
4. `app/m/page.tsx`, `app/m/layout.tsx`, `components/mobile/MobileGuard.tsx`,
   `components/mobile/AppTabBar.tsx` — що реально вміє мобільна версія.
5. `docs/PFT-rulebook-v1.md` §9 (news), §10 (overnight), §11 (consistency),
   розділ про payout-цикл — **єдине джерело фактів про правила**.
6. `docs/mockups/pft-terminal-page.html` — візуальний референс.
7. `docs/kyc-didit-worker-prompt.md` — приклад того, як у цьому репо пишуть ТЗ
   (структура, рівень деталізації).

---

## 3. Жорсткі правила

1. **Не вигадуй факти про продукт.** Плечі, спред, комісії, час виплат,
   кількість символів — тільки з коду або `docs/PFT-rulebook-v1.md`. Якщо факту
   немає — не пиши його взагалі. Краще менше цифр, ніж цифра, яку потім
   доведеться відкликати.
2. **Демо-дані — це скріншот інтерфейсу, а не обіцянка дохідності.** Жодних
   «traders earned $X», «середній прибуток», відгуків і логотипів брокерів.
   Числа з §8 — це один узгоджений набір, вони мусять сходитись між собою.
3. **Ніяких нових npm-залежностей.** Все на тому, що вже є: `next`, `lucide-react`,
   `tailwind`, `sharp` (для іконок, одноразово через скрипт).
4. **Детермінований SSR.** Ніяких `Math.random()` і `Date.now()` у тілі рендера —
   це дає hydration mismatch. «Живі» елементи (таймер) — тільки в клієнтських
   компонентах із `useEffect` і стабільним початковим станом (`--:--`).
5. **Не ламай існуюче.** Якорі `#challenges`, `#how-it-works`, `#faq`, `#payouts`
   на головній мають лишитись робочими. Трекінг (`data-home-reveal`,
   `ViewTracker`, `TrackedLink`) — зберегти.
6. **Доступність:** один `<h1>` на сторінку, `<section aria-labelledby>`,
   контраст ≥ 4.5:1 для тексту, `alt` або `aria-hidden` для декоративних SVG,
   фокус-стилі не видаляти.
7. **`prefers-reduced-motion`:** будь-які анімації (машина, reveal, marquee)
   вимикаються. Перевір існуючий `HomeMotion` — нові секції не мають його ламати.
8. **Мобільний пріоритет:** без горизонтального скролу на 360px. Перевірка —
   `document.documentElement.scrollWidth === window.innerWidth`.
9. **Не чіпай торгову логіку** в `lib/trading/*`, `lib/stores/*`, API-роути
   ордерів. Це виключно маркетинг + PWA-обгортка.
10. **Plerdy** підключи і на `/terminal` (це публічна маркетингова сторінка,
    політика це вже покриває). На `/m`, `/dashboard`, `/admin` — **не** підключати.

---

## 4. Завдання A — сторінка `/terminal`

### 4.1. Маршрут і метадані

- Файл: `app/terminal/page.tsx` (server component).
- `export const metadata`: `title: 'PFT Terminal — the desk you actually trade on'`,
  `description` (1 речення, без цифр-обіцянок), `openGraph`, `alternates.canonical: '/terminal'`.
- Розмітка: `<SiteHeader />` + `<main>` + `<SiteFooter />` — той самий каркас, що
  на головній. **Не** дублюй навігацію власним кодом.
- `<PlerdyScript />` — у кінці сторінки.

### 4.2. Секції (порядок обов'язковий)

| # | Секція | `id` | Суть |
|---|---|---|---|
| 1 | Hero | — | H1, підзаголовок, 2 CTA, 4 метрики, телефон праворуч |
| 2 | Смуга метрик | — | 4 факти в рамці (uptime, refresh, order types, guards) |
| 3 | Workspace | `workspace` | великий макет реального терміналу |
| 4 | Mobile | `mobile` | телефон + 3 кроки встановлення + чипи пристроїв |
| 5 | Features | `features` | 6 карток |
| 6 | FAQ | `faq` | 5 питань |
| 7 | Final CTA | — | 2 кнопки: Start a challenge / Log in |

**Hero.**
- `h1`: «Your desk. Not a dashboard.» (друга частина — акцентним кольором
  `--highlight`).
- Підзаголовок: 2–3 речення про те, що термінал власний, не white-label, і
  відкривається в браузері та ставиться на телефон.
- CTA: primary «Open the terminal» → `/m`; ghost «Install on your phone» →
  скрол до `#mobile`.
- Метрики під CTA — **тільки перевірені** (див. §8.1): `80%` profit split,
  `7 days` payout cycle, `24/5` live feed, `0` dealing desk.
  Не вигадуй «38 ms order ack», «120+ symbols», «99.98% uptime» — цих цифр
  немає ні в коді, ні в рулбуку.
- Праворуч — телефон із живим виглядом: заголовок «PFT Terminal», акаунт,
  велика ціна, свічковий/лінійний графік (inline SVG), 6 рядків метрик,
  дві кнопки SELL/BUY, таб-бар. Дані — з §8.

**Workspace.**
- Велике вікно-мокап: верхня смуга з трьома «світлофорами» і URL
  `portal.pft.trade/m/trade?account=PFT-200481`.
- Ліва колонка-сайдбар: Overview / Analytics / Payouts / Certificates / Settings.
- Центр: шапка акаунта (ID, план, бейдж `Active — Funded`), рядок котировок
  Bid / Ask / Spread / 24h / Equity / Open P&L, графік, таблиця позицій (3 рядки).
- Права колонка: order ticket (SELL/BUY, Volume, SL, TP, Risk, Place order),
  блок Daily loss buffer з прогресом, блок Next payout.
- Усе — **статична розмітка**, без реального стану. Ніяких підключень до
  `useTradingStore`.
- На ≤980px права колонка і сайдбар ховаються, таблиця скролиться всередині
  контейнера (не ламає сторінку).

**Mobile.**
- Ліворуч: H2 «The same terminal, in one hand.», абзац, 3 кроки
  (1 — відкрити на телефоні, 2 — Add to Home Screen, 3 — торгувати зі
  «великого пальця»), чипи: iPhone/iPad, Android/tablet, Push alerts.
- Праворуч: телефон із списком позицій, міні-графіком equity, блоком
  Daily buffer і трьома плитками (Realised / Trades / Win rate).
- **Не обіцяй офлайн-режим**, якщо не робиш service worker (див. §6.4).

**Features — 6 карток, кожна з іконкою `lucide-react`, H3 і 1–2 речення:**
1. Live broker feed — котировки з біржового потоку з провайдерським таймстампом.
2. Guards, not surprises — daily loss / max drawdown перераховуються на кожному тіку.
3. Payout clock — зворотний відлік до вікна виплати в робочому просторі.
4. Economic calendar — high-impact події та news-вікно на графіку.
5. Price alerts — рівень на графіку → email при пробої.
6. Verifiable record — сертифікат із публічним ID на кожну виплату/проходження.

Кожна картка мусить описувати те, що **реально є** в коді. Якщо фічі немає —
викинь картку, а не переписуй її в майбутній час.

**FAQ (5 питань):** той самий акаунт, що й челендж; чи треба щось встановлювати;
чи працює на планшеті; чи живі котировки; чи можна торгувати з телефона й
дивитись із десктопа. Відповіді — короткі, по 1–2 речення, без обіцянок поза
реальністю.

### 4.3. Компоненти

- Винеси секції у `components/terminal-page/*.tsx` (по файлу на секцію), щоб
  `app/terminal/page.tsx` лишався читабельним.
- Спільні дрібниці (бейдж, плитка метрики, «світлофори» вікна) — локальні
  підкомпоненти в тих самих файлах, не в `components/ui`.
- `SectionHeading` переюзай там, де доречно (він приймає `id`, `eyebrow`,
  `title`, `description`, `align`).

---

## 5. Завдання B — тизер на головній замість старого мокапа

1. Створи `components/terminal-teaser.tsx`: двоколонковий блок
   (текст + міні-вікно терміналу), як у нижній частині макета.
   - Eyebrow «The terminal», H2 «The desk you actually trade on.», 1–2 речення,
     посилання «Explore the terminal →» на `/terminal`.
   - Міні-вікно: 4 метрики (Bid / Ask / Equity / Open P&L) + маленький графік.
   - `id="terminal"`, `data-home-reveal`, `aria-labelledby`.
2. У `app/page.tsx` заміни `<DashboardPreview />` на `<TerminalTeaser />`
   (позиція в потоці — та сама, між `RulesSection` і `FaqSection`).
3. Видали `components/dashboard-preview.tsx` і `components/equity-chart.tsx`,
   якщо після заміни на них не лишилось посилань (`grep` обов'язковий).
4. `components/payout-countdown.tsx`: **використай на `/terminal`** у блоці
   «Next payout», але виправ `CYCLE_MS` на 7 днів — зараз там 14, що суперечить
   правилу «не частіше ніж раз на 7 днів». Якщо не впевнений у правилі — не
   показуй таймер взагалі, а покажи статичні цифри з §8.
5. У `components/site-header.tsx` додай пункт навігації «Terminal» → `/terminal`
   (десктоп). У `components/site-footer.tsx` — посилання в колонці продукту.
   Перевір, що мобільне меню не переповнюється.

---

## 6. Завдання C — PWA для `/m`

### 6.1. Манифест

Створи `app/manifest.ts` (MetadataRoute.Manifest):

```ts
{
  name: 'PFT Terminal',
  short_name: 'Terminal',
  description: '...',
  id: '/m',
  start_url: '/m',
  scope: '/m',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#070b16',
  theme_color: '#070b16',
  icons: [
    { src: '/icons/terminal-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/terminal-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icons/terminal-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}
```

Важливо: `scope: '/m'` означає, що встановлюваність працює **тільки** для `/m`.
Це навмисно — не роби весь сайт PWA.

### 6.2. Іконки

- Згенеруй PNG з `public/icon.svg` через `sharp` одноразовим скриптом
  (`scripts/generate-terminal-icons.mjs`), поклади в `public/icons/`.
- Maskable-версія: той самий логотип із safe-zone (логотип ≤ 80% полотна,
  фон `#070b16`), інакше Android обріже краї.
- Скрипт лиши в репо (він ідемпотентний), але **не** додавай його в `postinstall`.

### 6.3. Метадані iOS

У `app/m/layout.tsx` додай до `metadata`:

```ts
appleWebApp: { capable: true, title: 'PFT Terminal', statusBarStyle: 'black-translucent' },
```

і `viewport.viewportFit: 'cover'` уже стоїть — не дублюй.

### 6.4. Service worker — НЕ додавати

Standalone-режим працює без SW. Кешування HTML авторизованих сторінок на
спільному пристрої — це ризик показати чужий акаунт. Якщо колись і додавати,
то тільки для статичних ассетів і з network-first для навігації. У цьому
завданні — **ні**.

Відповідно: прибери з копії будь-які обіцянки офлайну.

### 6.5. Install prompt

Компонент `components/mobile/InstallPrompt.tsx` (клієнтський):

- Слухає `beforeinstallprompt`, зберігає подію, показує компактну плашку
  знизу після 20–30 с або другого візиту (лічильник у `localStorage`).
- Кнопка «Install» викликає `prompt()`; після `appinstalled` — плашка більше
  не показується (`localStorage: pft.install.done`).
- Dismiss зберігається (`pft.install.dismissed`), не показувати повторно 30 днів.
- **iOS Safari** не має `beforeinstallprompt`: показуй інструкцію
  «Share → Add to Home Screen» замість кнопки. Визначай платформу без нових
  залежностей (`navigator.userAgent`).
- Плашка не має перекривати таб-бар (`AppTabBar`) і safe-area.

---

## 7. Аналітика

Додай у `lib/analytics/events.ts` (це allowlist, спільний з ingest-роутом):

```
'terminal_page_view',
'terminal_teaser_click',
'terminal_install_click',
'terminal_install_dismissed',
'terminal_open_cta_click',
```

Використання:
- `/terminal` — `<ViewTracker id="workspace" event="terminal_page_view" />`
  або один виклик на маунті сторінки.
- Тизер — `TrackedLink` на `/terminal` з `terminal_teaser_click`.
- Кнопки «Open the terminal» / «Install» — `terminal_open_cta_click`,
  `terminal_install_click`.
- InstallPrompt — `terminal_install_dismissed`.

Не додавай події, які ніде не викликаються.

---

## 8. Демо-дані та факти (єдине джерело)

### 8.1. Перевірені факти про продукт (можна писати на сторінці)

| Факт | Значення | Звідки |
|---|---|---|
| Символів у терміналі | **44** (28 forex, 12 indices, 3 metals, 1 crypto) | `lib/constants/symbols.ts` |
| Типів ордерів | **4** (market, limit, stop, stop-limit) | `lib/trading/types.ts`, `PendingOrderType` |
| Правил брейку | **14** | `lib/rules/breach-matrix.ts` → `BreachKind` |
| Оновлення котировок на `/m` | **1 с** | `app/m/page.tsx`, `POLL_MS` |
| Синхронізація ризику | **2 с** | `components/terminal/TerminalWorkspace.tsx`, `RISK_SYNC_MS` |
| Спліт | **80%** | рулбук |
| Цикл виплат | **7 днів** (не 14) | рулбук, §payout |
| Максимальний розмір | **$25,000** | `ACCOUNT_TIERS`, 50k+ недоступні |

**Заборонені до використання цифри** (їх немає ніде, крім старих мокапів):
`38 ms`, `120+ symbols`, `17 order types`, `6 drawdown guards`, `99.98% uptime`.
Якщо вони вже стоять у макеті — заміни на рядки з таблиці вище.

### 8.2. Демо-дані акаунта (мусять сходитись між собою)

| Поле | Значення |
|---|---|
| Акаунт | `PFT-200481`, $25,000, 2-Step, Funded |
| Стартовий баланс | $25,000.00 |
| Закритий P&L | +$2,102.60 |
| Відкритий P&L | +$182.00 |
| **Equity** | **$27,284.60** (= 25,000 + 2,102.60 + 182.00) |
| Загальний P&L | +$2,284.60 (+9.14%) |
| Спліт 80% | $1,827.68 |
| Win rate | 64.2% |
| Trading days | 11 / 4 min |
| Daily loss limit | $5,000; used $1,240; left $3,760 |
| Margin used / free | $1,084.00 / $26,200.60 |
| Bid / Ask EURUSD | 1.08432 / 1.08447 (spread 0.8) |
| 24h | +0.34% |
| Позиції | EURUSD Buy 0.50 @1.08190 → 1.08440 = **+$125.00**<br>XAUUSD Sell 0.10 @2684.40 → 2671.80 = **+$126.00**<br>GBPUSD Buy 0.30 @1.26940 → 1.26710 = **−$69.00** |
| Сума відкритих | 125 + 126 − 69 = **+$182.00** ✔ |
| Order ticket | Volume 0.50, SL 1.08100, TP 1.09150, Risk $174 (0.6%) |
| Next payout | 03d 12h 41m |

Перевір арифметику перед здачею: сума трьох позицій **дорівнює** Open P&L,
`Equity − Margin used = Free margin`. Якщо міняєш одне число — перерахуй решту.

---

## 9. Критерії приймання

1. `/terminal` відкривається (200), має рівно один `<h1>`, унікальні
   `title`/`description`, canonical `/terminal`.
2. На сторінці немає жодного числа, яке суперечить §8 або рулбуку.
3. `grep -r "dashboard-preview\|DashboardPreview"` — 0 результатів;
   `equity-chart` або видалений, або має живого споживача.
4. Головна: секція-тизер стоїть на місці старого мокапа, посилання веде на
   `/terminal`, `data-home-reveal` збережено, якорі `#challenges`,
   `#how-it-works`, `#faq`, `#payouts` працюють.
5. Мобільний (390×844 і 360px): горизонтального скролу немає
   (`scrollWidth === innerWidth`), таблиця позицій скролиться всередині вікна.
6. `/manifest.webmanifest` віддається 200, `start_url` і `scope` — `/m`,
   іконки 192/512/maskable існують фізично і відкриваються.
7. Chrome DevTools → Application → Manifest: без помилок, «Installability:
   installable» на `/m`.
8. На `/m` плашка встановлення з'являється, «Install» викликає системний
   промпт, dismiss не повертається після перезавантаження.
9. Plerdy вантажиться на `/terminal` і **не** вантажиться на `/m`
   (`window.__plerdyCode === undefined`).
10. `npx tsc --noEmit` — 0 помилок; `npm run lint` — 0 errors;
    `npm run test:unit` — 0 fail.
11. Lighthouse mobile на `/terminal`: Performance ≥ 85, Accessibility ≥ 95,
    Best Practices ≥ 95. CLS < 0.1.
12. `prefers-reduced-motion: reduce` — анімації вимкнені, контент читається.

---

## 10. Команди перевірки

```bash
npx tsc --noEmit
npm run lint
npm run test:unit

# сторінка і манифест
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/terminal
curl -s http://localhost:3000/manifest.webmanifest | head -c 400

# скрізь, де міг лишитись старий мокап
grep -rn "dashboard-preview\|DashboardPreview" app components

# горизонтальний скрол (у консолі браузера на 360px)
# document.documentElement.scrollWidth === window.innerWidth
```

Скріншоти для звіту: `/terminal` 1512×900 і 390×844, головна 1512×900
(секція-тизер), `/m` 390×844 (з плашкою встановлення).

---

## 11. Формат звіту

```md
# Звіт: сторінка /terminal + тизер + PWA

## 1. Що зроблено
- файли створені / змінені / видалені (шляхи)

## 2. Демо-дані
- таблиця чисел, які реально на сторінці, і перевірка арифметики

## 3. PWA
- вміст manifest.webmanifest
- які іконки згенеровані, чим
- як поводиться install prompt на Android / iOS / desktop

## 4. Перевірки
- tsc / lint / test:unit — результат
- Lighthouse mobile: Perf / A11y / BP / CLS
- скріншоти (списком файлів)

## 5. Що НЕ зроблено і чому
- кожен пункт із причиною (немає факту, немає даних, потребує рішення власника)
```

---

## 12. Поза скоупом

- Не змінюй тарифи, ціни, checkout, KYC, правила челенджів.
- Не чіпай `lib/trading/*`, `app/api/trading/*`, `app/m/trade` логіку.
- Не додавай service worker, push-нотифікації, офлайн-режим.
- Не роби нову навігацію/футер з нуля — тільки пункти в існуючих.
- Не додавай i18n: сторінка англійською, як решта сайту.
- Не переноси `/terminal` в інший домен чи піддомен.

---

## 13. Одне речення, яке вирішує суперечки

Якщо сумніваєшся, чи можна щось написати — питай себе: **«чи зможемо ми
показати це в продукті, якщо клієнт попросить?»** Якщо ні — не пиши.
