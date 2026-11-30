# Звіт: сторінка /terminal + тизер + PWA

Виконано за `docs/terminal-page-worker-prompt.md`. **Нічого не закомічено, не запушено, не задеплоєно** — усі зміни в робочому дереві.

## 1. Що зроблено

### Створено
- `app/terminal/page.tsx` — server component з унікальними `title`/`description`, `openGraph`, `canonical: /terminal`, каркасом `SiteHeader` + `main` + `SiteFooter`, `<ViewTracker id="workspace" event="terminal_page_view" />` і `<PlerdyScript />`.
- `components/terminal-page/` — по файлу на секцію: `hero.tsx`, `metrics-strip.tsx`, `workspace.tsx`, `mobile-section.tsx`, `features.tsx`, `faq.tsx`, `final-cta.tsx`; спільні `demo-data.ts`, `chart.tsx`, `phone.tsx`.
- `components/terminal-teaser.tsx` — компактний тизер з `id="terminal"`, `data-home-reveal`, `aria-labelledby`, `TrackedLink` на `/terminal`.
- `app/manifest.ts` — маніфест з `id`/`start_url`/`scope = /m`, `display: standalone`, `orientation: portrait`, кольорами `#070b16` і трьома PNG-іконками.
- `scripts/generate-terminal-icons.mjs` — ідемпотентна генерація іконок із `public/icon.svg` через `sharp` (не в `postinstall`).
- `public/icons/terminal-192.png`, `terminal-512.png`, `terminal-maskable-512.png`.
- `components/mobile/InstallPrompt.tsx` — плашка встановлення з `beforeinstallprompt`, iOS-інструкцією, dismiss/visited/done у `localStorage`, подіями аналітики.
- `docs/terminal-evidence/` — скріншоти (див. §4).

### Змінено
- `app/page.tsx` — `<DashboardPreview />` → `<TerminalTeaser />` на тій самій позиції (між `RulesSection` і `FaqSection`); усі існуючі якорі й трекери лишились.
- `components/site-header.tsx` — пункт «Terminal» → `/terminal` у десктопній навігації (у мобільному меню відфільтровано, щоб не переповнювати).
- `components/site-footer.tsx` — посилання «Terminal» у колонці продукту.
- `components/payout-countdown.tsx` — `CYCLE_MS` виправлено з 14 на **7 днів** (правило payout-циклу); початковий стан лишається `--:--`.
- `lib/analytics/events.ts` — додано 5 подій: `terminal_page_view`, `terminal_teaser_click`, `terminal_install_click`, `terminal_install_dismissed`, `terminal_open_cta_click`. Усі мають виклик у коді.
- `app/m/layout.tsx` — `appleWebApp: { capable: true, title: 'PFT Terminal', statusBarStyle: 'black-translucent' }`.
- `components/mobile/MobileGuard.tsx` — `<InstallPrompt />` перед `AppTabBar` (плашка вище таб-бару й safe-area).
- `app/layout.tsx` — явний `manifest: '/manifest.webmanifest'` у метаданих.

### Видалено
- `components/dashboard-preview.tsx`, `components/equity-chart.tsx` — після заміни на тизер посилань не лишилось (`git grep "dashboard-preview|DashboardPreview"` → 0).

## 2. Демо-дані

| Поле | Значення на сторінці |
| --- | --- |
| Акаунт | PFT-200481 · $25,000 · 2-Step · Funded |
| Стартовий баланс / закритий P&L / відкритий P&L | $25,000.00 / +$2,102.60 / +$182.00 |
| Equity | **$27,284.60** |
| Загальний P&L | +$2,284.60 (+9.14%) |
| Доля 80% / win rate / trading days | $1,827.68 / 64.2% / 11 / 4 min |
| Daily loss | ліміт $5,000 · використано $1,240 · лишилось $3,760 (75%) |
| Маржа | використано $1,084.00 · вільно $26,200.60 |
| EURUSD | Bid 1.08432 · Ask 1.08447 · spread 0.8 · 24h +0.34% |
| Позиції | EURUSD Buy 0.50 → +$125.00; XAUUSD Sell 0.10 → +$126.00; GBPUSD Buy 0.30 → −$69.00 |
| Order ticket | Volume 0.50 · SL 1.08100 · TP 1.09150 · Risk $174 (0.6%) |
| Next payout | 03d 12h 41m (статичне демо-значення); живий таймер — `PayoutCountdown` із 7-денним циклом |

Перевірка арифметики: `25,000 + 2,102.60 + 182.00 = 27,284.60` ✔; `125 + 126 − 69 = 182` ✔; `27,284.60 − 1,084.00 = 26,200.60` ✔.

Факти в смузі метрик і hero — тільки перевірені: 44 символи (перевірено в коді, але не виведено окремою метрикою), 4 типи ордерів, 14 breach rules, 24/5 live feed, 1 s quote refresh, 80% split, 7 days cycle, 0 dealing desk. Заборонені цифри (`38 ms`, `120+`, `99.98%` тощо) не вжито.

## 3. PWA

Маніфест (`GET /manifest.webmanifest` → 200):

```json
{
  "name": "PFT Terminal",
  "short_name": "Terminal",
  "id": "/m", "start_url": "/m", "scope": "/m",
  "display": "standalone", "orientation": "portrait",
  "background_color": "#070b16", "theme_color": "#070b16",
  "icons": [
    { "src": "/icons/terminal-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/terminal-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/terminal-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Іконки згенеровано одноразовим скриптом `scripts/generate-terminal-icons.mjs` через встановлений `sharp` із `public/icon.svg`; логотип примусово переведено у темну тему (`#070b16` фон, `#55d6e8` знак). Maskable — той самий знак у 80% полотна на тому ж фоні. Service worker **не додано**.

Поведінка install prompt за кодом:
- **Android / Chrome** — `beforeinstallprompt` перехоплюється, плашка з'являється через 25 с або одразу на другому візиті; кнопка Install викликає `prompt()`, після `appinstalled` плашка не повертається.
- **iOS Safari** — події немає; за UA показується інструкція «Share → Add to Home Screen» замість кнопки.
- **Desktop** — плашка з'являється лише якщо браузер дав подію; dismiss зберігається на 30 днів (`pft.install.dismissed`). Події `terminal_install_click` / `terminal_install_dismissed` відправляються в аналітику.

## 4. Перевірки

| Перевірка | Результат |
| --- | --- |
| `npx tsc --noEmit` | ✅ 0 помилок |
| `npm run lint` | ✅ 0 errors (86 warning-ів у файлах поза цією роботою; у файлах цієї роботи — 0) |
| `npm run test:unit` | ⚠️ exit 1 — ланцюг зупиняється на наявному раніше `test:production-migrations` (4 падіння, код 6 `alreadyPresent`); до нього всі нові набори пройшли |
| `GET /terminal` | ✅ 200; рівно один `<h1>`, canonical `/terminal`, manifest link присутній |
| `GET /manifest.webmanifest` | ✅ 200 |
| Горизонтальний скрол | ✅ 360px: `scrollWidth === innerWidth === 360`; 390px: `390 === 390`; таблиця позицій скролиться всередині контейнера |
| Lighthouse (/browser tool, без емуляції пристрою) | Accessibility **96**, Best Practices **100**, SEO **100**; Performance/CLS інструмент не повернув |
| Lighthouse-зауваги | `color-contrast` у спільній шапці (`text-slate-500`, існувало до цієї роботи) і `label-content-name-mismatch` у `BrandLogo`; контраст у нових телефонах піднято до `slate-400` |

Скріншоти (`docs/terminal-evidence/`):
- `terminal-1512.png` — /terminal, десктоп
- `terminal-390.png`, `terminal-360.png` — /terminal, мобільні (через CDP-емуляцію пристрою)
- `home-teaser-1512.png` — головна з секцією-тизером
- `m-390.png` — /m у headless-профілі без сеансу (показано login). Плашку встановлення зняти не вдалося: headless-сеанс не зміг авторизуватися, а інструмент скріншотів OpenCode вимагав видиме вікно.

## 5. Що НЕ зроблено і чому

- **Коміт / push / deploy** — промпт прямо забороняє без окремої команди.
- **Service worker, офлайн-режим, push** — §12 забороняє; standalone працює без SW, а кешування авторизованих сторінок на спільному пристрої небезпечне.
- **Sitemap/robots, i18n, нові npm-залежності** — поза скоупом.
- **Нові факти й цифри** — не вигадувались; усі числа на сторінці з §8 промпта / коду / рулбука. «38 ms», «120+ symbols», «99.98% uptime» не вжито.
- **Зміни в `lib/trading/*`, API ордерів, тарифах, KYC** — заборонено §12.
- **Нову навігацію/футер з нуля** — не створювали; лише додано пункти в існуючі.
- **Повну перевірку installability в Chrome DevTools і живий install-prompt** — потребує авторизованого профілю й видимого десктоп-вікна; перевірено кодом, маніфестом і наявністю іконок.
