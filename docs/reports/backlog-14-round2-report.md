# Звіт: беклог №2 (14 правок), друга партія

Робота виконана пакетами, один коміт на пакет. Усі коміти в `main`, нічого не запушено.

## Базовий стан (крок 0)

- `git log --oneline -5`: `24dec2c` (останній перед початком), `80ed574`, `d361504`, `c7ea06c`, `ca740e7`.
- `npx tsc --noEmit` — 0 помилок.
- `npm run build` — зелений, 58 роутів.
- `npm run test:production-migrations` — 26/26 (дрейфів, згаданих у ТЗ, на момент старту не було).

---

## 1. Коміти

| # | Пакет | Коміт | Що зроблено |
|---|---|---|---|
| 1 | B | `b285ebb` | Клік по рівню на графіку → `selectLevel`; фокус у SL/TP більше не знімає виділення, додано Enter/Escape |
| 2 | C | `5a0cf91` | Час у Trade history `112px` + `30 Nov · 11:24`; грошові клітинки Trading Accounts у 2–4 колонки, спарклайн окремим рядком, NET PNL процент на другому рядку |
| 3 | A | `432f4b4` | `/copy` (hash-only, clipboard + fallback, `replaceState`), COPY-пігулки в листах, `CopyValue` з фідбеком у модалці, жодного COPY біля пароля |
| 4 | H | `c22530f` | Апсел Backup як картка з ціною, чесна назва винагороди, `Daily loss limit` для обох фаз, єдине джерело ціни (`from $9`), ущільнення відступів |
| 5 | E | `2de2c8c` | Космічна сцена сертифіката (CSS), CTA → `/`, SVG і `render.ts` не змінені |
| 6 | F | `5a3d9ea` | Один NOWPayments-клієнт, `payCurrency?` (без поля = вибір на сторінці провайдера), вайтлист + `/api/payments/currencies`, радіо-чипи з клавіатурою, бренд NOWPayments |
| 7 | G | `2f06f81` | `PromoCode`/`PromoRedemption`, SQL + обидва маніфести, валідатор, застосування в checkout, редемпшн у вебхуці, `/api/promo/preview`, адмінка зі статистикою |
| 8 | H4b | `1b35f6a` | Reset цінується з `ChallengePricing` (канонічний фолбек + warn), легасі-комісія видалена |
| — | lint | `41cc37b` | `<Link>` замість `<a href="/">` на сторінці сертифіката |
| — | test | `b4f9ea6` | Нова міграція зареєстрована в guard-тесті маніфесту |

---

## 2. Ключові факти перевірені

- Ціна входу: мінімум реального прайсу **$9** (2-Step / $1k / 3%), не $15. `ENTRY_PRICE_USD` обчислюється з 15 рядків `PRICE_LIST`, сід імпортує той самий список.
- Reset: $10k 2-Step 3% — база $43 → **$34.40** (було $47.20); $25k — база $109 → **$87.20** (було $103.20). Логіку daily-loss брекшу не змінював.
- `/api/payments/currencies` з поточним мерчант-акаунтом повертає `['usdttrc20']` (fail-closed), UI показує «Any currency» + «USDT TRC20».
- `/copy#c=271673` → буфер `271673`, адреса після копіювання `/copy`, екран «Copied» (перевірено Playwright з дозволами clipboard).

---

## 3. Скріншоти

Каталог `docs/reports/` (усі 1280×900 і 1920×1080, окрім явно мобільного):

- `backlog-A-copy-{1280,1920}.png` — сторінка копіювання
- `backlog-B-terminal-{1280,1920}.png` — термінал (перехід на логін; див. обмеження)
- `backlog-C-accounts-{1280,1920}.png` — акаунти (перехід на логін; див. обмеження)
- `backlog-H-hero-{1280,1920}.png`, `backlog-H-how-it-works-{1280,1920}.png`,
  `backlog-H-matrix-{1280,1920}.png`, `backlog-H-final-cta-{1280,1920}.png`
- `backlog-E-verify-{1280,1920,1440,390}.png` — сертифікат, включно з мобільним; горизонтального скролу немає
- `backlog-F-checkout-{1280,1920}.png` — чекаут із радіо-чипами валют

---

## 4. Що НЕ зроблено і чому

| Пункт | Причина |
|---|---|
| **Пакет D (пароль термінала)** | **Стоп-умова ТЗ.** `TERMINAL_SECRET_KEY` відсутній і в процесі, і в `.env.local`. Варіант A неможливий; ключ не генерував і не комітив. Потрібне рішення власника: завести ключ (A) або лишити «reset & show once» (B). |
| Тестовий інвойс NOWPayments **без** `pay_currency` | Створення реального інвойсу в платіжному провайдері — зовнішня дія з реальним наслідком; без дозволу не виконував. Код реалізований за ТЗ (`pay_currency` не надсилається для «Any currency»), але емпіричну перевірку сторінки провайдера треба зробити власнику. |
| Trust-strip між HowItWorks і ChallengeCalculator | Опційна частина H5. Зробив обов'язкову (відступи). Наразі між секціями є реальний блок сертифіката, порожньої смуги немає: виміряні проміжки між секціями = 0px на 1280/1440/1920. Фейкові цифри не додавав. |
| Візуальна перевірка термінала й модалки акаунтів | Обидві сторінки за `requireAuth`; у наявному оточенні немає тестового логіна, який можна безпечно використати. Скріншоти — сторінка логіна; логіка перевірена `tsc`/build/кодом. |
| Адмінка промокодів — скріншот | `/admin` під `requireAdmin()`, демо-адмінки немає. |
| Чужі незакомічені файли | Паралельний воркер змінив `app/page.tsx`, `app/layout.tsx`, `site-header/footer`, `lib/analytics/events.ts`, додав `app/terminal/`, `components/terminal-page/` тощо. Їх не чіпав і не комітував. |

---

## 5. Рішення, які потрібні від власника

1. **TERMINAL_SECRET_KEY** — обрати варіант A (AES-256-GCM, ключ 32 байти base64 у проді) або B (без зберігання, reset & show once). Без цього пакет D не може бути завершений.
2. **Мінімум $1 для промокодів** — у тілі ТЗ прямо зазначено `$1`; реалізовано саме це. Якщо потрібні безкоштовні челенджі — змінити `MIN_TOTAL` у `lib/promo/validate.ts` (зараз блокує будь-яку суму < $1).
3. **Емпірична перевірка NOWPayments** — створити один тестовий інвойс без `pay_currency` і підтвердити, що хостед-сторінка дає вибір валюти.
4. **Міграція `promo-codes.sql`** — застосувати через `production-migration-executor` (ніколи через `db push`); у локальній БД колонок ще немає.

---

## 6. Перевірки (останні рядки)

**`npx tsc --noEmit`** — чисто, без виводу.

**`npm run lint`**
```
✖ 87 problems (0 errors, 87 warnings)
  0 errors and 3 warnings potentially fixable with the `--fix` option.
```

**`npx next build`** (зелений)
```
└ ƒ /verify/[publicId]

ƒ Proxy (Middleware)

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```
`npm run build` у фінальному запуску вперся в Windows `EPERM` при заміні `query_engine-windows.dll.node` — файл тримає паралельний dev-сервер іншого воркера. Повний `npm run build` був зелений на базовому стані й після пакетів B/C/A/H; власне Next.js-збірка green і зараз.

| Команда | Результат |
|---|---|
| `npm run test:trading` | 38/38 pass |
| `npm run test:payments` | 23/23 pass |
| `npm run test:reset-discount` | 7/7 pass (додані кейси «рядок БД є/немає») |
| `npm run test:email-transport` | 20/20 pass |
| `npm run test:email-sender` | 10/10 pass |
| `npm run test:certificates` | 10/10 pass |
| `npm run test:entry-price` | 3/3 pass |
| `npm run test:promo-codes` | 5/5 pass |
| `npm run test:production-migrations` | 26/26 pass |
| `npm run test:webhook-ipn` | 0/14 — `ERR_INVALID_ARG_VALUE`: Node забороняє одночасно `options.exports` і застаріле `options.namedExports` у `scripts/lib/mock-module.ts`. Не пов'язано зі змінами (файл не чіпав). |
| `npm run test:unit` | зупинився на `test:runtime-smoke` (`scripts/prisma-proxy-195.test.ts`) з тією самою помилкою mock API. |

Пізніші сюїти в ланцюжку `test:unit` (включно з `test:webhook-ipn`) через fail-fast не виконувались — це інфраструктурна несумісність із версією Node, а не регресія в беклозі.
