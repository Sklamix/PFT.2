# PFT.2 — аудит компанії та системи

**Дата:** 11 грудня 2026
**Версія регламенту на момент аудиту:** 1.10 (effective 11.12.2026)
**Кому:** власнику продукту
**Мета:** описати, як компанія працює насправді — від продажу челенджу до виплати, — і показати, що за кожен крок відповідає.

---

## Як читати цей документ

Документ побудований трьома шарами, і кожен наступний спирається на попередній:

1. **Бізнес** — що продається, кому, за скільки і як компанія заробляє (розділи 1–3).
2. **Потоки** — що фізично відбувається з грошима, акаунтами й правилами (розділи 4–7).
3. **Код** — який модуль за що відповідає, де лежить істина і де вона розходиться з документами (розділи 8–15).

Якщо потрібен швидкий вхід — читайте розділ 0 і розділ 1, далі «Знайдені проблеми» (розділ 14). Решта — довідник.

**Метод.** Я прочитав структуру репозиторію, 54 моделі Prisma, 216 маршрутів, ключові модулі `lib/*`, конфігурацію cron, правила, тести й існуючі документи (`PRODUCT.md`, `docs/PFT-rulebook-v1.md`, runbook, launch QA). Нічого не змінював у бізнес-логіці під час аудиту. Усі твердження нижче — з коду або з документів, які код обслуговує; де я не впевнений, це позначено явно.

---

## 0. Головне за дві хвилини

PFT.2 — це **проп-фірма-симулятор**: людина платить за оціночний челендж, торгує на симуляційному рахунку, проходить цілі, отримує «funded»-акаунт і може запросити виплату частки прибутку. Реальних грошей на ринку компанія не ризикує: рахунки симуляційні, а виплата — це маркетингова ставка на те, що більшість учасників не пройде або не виведе більше, ніж заплатила.

Звідси три речі, які пронизують весь код:

- **Дохід** — це насамперед неповоротний fee за челендж, а не комісія з торгівлі.
- **Головний продукт** — не графік, а **довіра**: правила мають бути зрозумілі, однакові для всіх і реально виконуватись.
- **Тому enforcement — це і є продукт.** Половина кодової бази — не «торгівля», а докази, ліміти, аудит і неможливість обійти правило.

**П'ять висновків аудиту:**

1. Система значно глибша, ніж типовий «prop-firm лендінг»: є рушій ризику, детермінована матриця порушень, двофазні виплати, FX-звірка, append-only леджер і спостережуваність.
2. Найбільший **юридичний** блокер — жоден із п'яти legal-документів не опублікований (`lib/legal/status.ts`).
3. Найбільша **продуктова** неузгодженість — картка цілей у дашборді досі каже «2% прибутку для виплати», хоча правило давно інше (мінімум $25 або 1%).
4. Найбільший **операційний** ризик — концентрація: один власник підтвердження виплат і критичні релізні кроки, які залежать від ручного доступу до Vercel/Neon.
5. Документи про продукт відстали від коду (v1.6 проти v1.11). Це не косметика: вони — джерело істини для підтримки й для AI-асистента.

---

## 1. Як я це розумію (простими словами)

Уявіть собі не біржу, а **іспит із грошовим призом**.

Компанія продає квиток на іспит. Іспит — це симулятор торгівлі: ціни реальні, виконання симульоване, гроші на рахунку віртуальні. Іспит має цілі (зробити +8% або +10%), обмеження (не втратити більше X% за день і Y% загалом) і правила поведінки (не тримати через новини; на ніч залишати можна — закриває лише п’ятничний вечір). Хто проходить — отримує «funded»-рахунок, теж симуляційний, але з обіцянкою: частину прибутку можна вивести реальними грошима.

Квиток коштує від $9 до $159. Він **не повертається** — це головна стаття доходу. Виплата — витрата. Компанія заробляє, коли сума квитків перевищує суму виплат; тому їй не потрібно «перемагати» трейдера в кожній угоді, їй потрібно, щоб правила були чесними й однаковими, а шахрайство — нерентабельним.

Ось чому в коді так багато «нудної» роботи:

- **Ідемпотентність** — щоб один платіж не створив два акаунти, а один запит на виплату не списав гроші двічі.
- **Append-only леджер** — щоб не можна було «підчистити» історію.
- **Детермінована матриця порушень** — щоб однакове порушення завжди давало однаковий наслідок, незалежно від того, хто з адмінів натиснув кнопку.
- **Версіонування правил** — щоб трейдер не міг сказати «я грав за старими правилами», а компанія не могла заднім числом змінити умови.
- **Розділення обов'язків** — щоб адмін не міг сам собі підтвердити виплату.

Моя ментальна модель: **це фінтех-система з маркетинговою обгорткою**, а не маркетинговий сайт із калькулятором. Найважливіші файли лежать не в `components/`, а в `lib/finance`, `lib/rules`, `lib/payouts` і `lib/security`.

Друга важлива думка: **правила — це не текст, а код**. Rulebook існує у трьох формах: юридичний текст (`docs/PFT-rulebook-v1.md`), публічна англійська сторінка (`lib/rules/public-rulebook.ts`) і згенерований JSON для AI (`lib/rules/rulebook.generated.json`). Якщо вони розходяться — це не «неточність копірайтингу», а джерело суперечок із трейдером.

---

## 2. Бізнес-модель і продукти

### 2.1 Що продається

| Продукт | Суть | Ціль | Мін. днів | Daily loss | Max DD |
|---|---|---|---|---|---|
| **1-Step Challenge** | Один етап до funded | +10% | 3 | 4% | 6% |
| **2-Step Evaluation** | Два етапи | +8%, потім +5% | 4 | 3% або 5% | 10% |

Розміри: $1k, $3k, $5k, $10k, $25k. Розміри $50k, $100k, $200k **вимкнені** (`isAvailable: false`), хоча присутні в реєстрі.

### 2.2 Ціни

| Розмір | 1-Step | 2-Step / 3% | 2-Step / 5% |
|---|---|---|---|
| $1 000 | $15 | **$9** | $12 |
| $3 000 | $25 | $19 | $26 |
| $5 000 | $39 | $25 | $34 |
| $10 000 | $69 | $43 | $58 |
| $25 000 | $159 | $109 | $148 |

Мінімальна ціна входу — **$9** (2-Step, $1k, 3%). Це і є позиціювання «найдешевший вхід на ринку».

Ціни живуть у двох місцях: `ChallengePricing` у БД (джерело істини) і `PRICE_LIST` у коді (канонічний fallback і те, з чого читає маркетинг «from $X»). Розбіжність між ними — не помилка, а передбачений захист: якщо в БД немає рядка, ціна не ламається.

### 2.3 Додаткові продукти

- **Frozen backup** — резервний акаунт, який активується, якщо основний зламано. Ціна — 50% від базової.
- **Reset** — після breach можна купити новий акаунт зі знижкою **20%** протягом **2 днів**, не частіше ніж раз на 30 днів.
- **Promo codes** і **promo offers** — знижки та банери; перевіряються на сервері, не в UI.

### 2.4 Економіка

- Profit split: **80% трейдеру / 20% PFT**.
- Fee **не повертається** — ні при breach, ні при першій виплаті.
- Виплата — не «повернення депозиту», а частка від прибутку циклу.
- Максимальна експозиція на одного трейдера обмежена: **3 активні акаунти** і **$200k сукупної алокації**.

Простими словами: компанія продає **опціон на виплату**. Премія — fee. Ймовірність виконання опціону залежить від складності правил і поведінки трейдера. Тому правила мають бути достатньо складними, щоб захищати капітал, але достатньо зрозумілими, щоб не відлякати покупця.

---

## 3. Шлях клієнта: від реклами до виплати

| # | Крок | Що відбувається | Система / файли | Що пишеться в БД |
|---|---|---|---|---|
| 1 | Лендінг | Маркетинг, калькулятор, порівняння | `app/page.tsx`, `components/hero.tsx`, `app/compare` | `AnalyticsEvent` |
| 2 | Вибір плану | Розмір, тип, daily loss, backup | `components/challenge-calculator.tsx` | — |
| 3 | Checkout | Email, країна, промокод, ціна | `app/api/checkout/route.ts` | `CheckoutIntent`, `Order` (PENDING) |
| 4 | Інвойс | Створення крипто-інвойсу | `lib/payments/nowpayments-invoice.ts` | `Order.paymentUrl`, `providerOrderId` |
| 5 | Оплата | Клієнт платить у крипті | NOWPayments hosted page | — |
| 6 | Webhook | Підпис, ідемпотентність, статус | `app/api/webhooks/payment-success/route.ts` | `WebhookEvent`, `Order` (PAID) |
| 7 | Provisioning | Створення акаунта(ів), логін, пароль | `lib/provisioning/challenge-account.ts` | `TradingAccount`, `TerminalCredential`, `AccountLedgerEntry` |
| 8 | Email | Дані доступу, set-password link | `lib/email/account-credentials.ts` | `Order.credentialsEmailStatus` |
| 9 | Термінал | Вхід, торгівля, графік | `/terminal`, `/api/trading/*`, `lib/trading/engine.ts` | `Order`, `Position`, `Trade`, `TradeHistory` |
| 10 | Evaluation | Цілі, ліміти, мін. дні | `lib/trading/passing.ts`, `lib/trading/risk.ts` | `TradingAccount` (PASSED / BREACHED) |
| 11 | KYC | Верифікація особи | `lib/kyc/*`, Didit | `User.kycStatus`, `AccessEvent` |
| 12 | Funding | Автоматичне перетворення на funded | `lib/trading/funding.ts` | `TradingAccount` (FUNDED), `AuditLog` |
| 13 | Funded торгівля | Ті самі ліміти, інший режим | `lib/trading/*` | `Position`, `TradeHistory` |
| 14 | Запит виплати | Гейт перевіряє всі умови | `lib/payouts/eligibility.ts` | `Payout` (PENDING) |
| 15 | Ревʼю | Адмін або власник підтверджує | `app/api/admin/payouts/*` | `Payout` (APPROVED) |
| 16 | Виконання | Батч через NOWPayments | `app/api/admin/payouts/execute` | `Payout` (DISBURSED) |
| 17 | Сертифікат | Публічний доказ | `lib/certificates/*`, `/verify/[publicId]` | `Certificate` |

**Ключова особливість:** кроки 6–7 і 14–16 — це грошові транзакції. Саме там зосереджені ідемпотентність, блокування й аудит.

---

## 4. Архітектура

### 4.1 Загальна схема

```
                    ┌──────────────────────────────┐
   Браузер ────────▶│  Next.js 16 (App Router)     │
   Мобільний ──────▶│  React + Tailwind            │
                    │  API routes + Server Actions │
                    └───────────┬──────────────────┘
                                │ Prisma
                    ┌───────────▼──────────────────┐
                    │  Neon Postgres (54 моделі)   │
                    └───────────┬──────────────────┘
        ┌───────────────────────┼────────────────────────┐
        │                       │                        │
┌───────▼────────┐   ┌──────────▼─────────┐   ┌──────────▼─────────┐
│ Cloudflare     │   │ Railway worker     │   │ Vercel Cron        │
│ worker         │   │ Twelve Data stream │   │ stats, abandoned   │
│ щохвилини:     │   │ ціни, ордери,      │   │ checkout           │
│ trading,       │   │ алерти             │   └────────────────────┘
│ market,        │   └────────────────────┘
│ calendar       │
└────────────────┘
        │
┌───────▼─────────────────────────────────────────────────────────┐
│ Зовнішні сервіси                                                 │
│ NOWPayments (прийом + виплати) · Didit (KYC) · Resend (email)    │
│ Gemini / Groq / NVIDIA (AI) · Twelve Data / Yahoo / Finnhub      │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Поверхні продукту

| Поверхня | Шлях | Призначення |
|---|---|---|
| Публічний сайт | `/`, `/compare`, `/copy`, `/rules`, `/help`, `/legal/*` | Продаж, довіра, правила |
| Авторизація | `/auth/login`, `/login`, `/set-password`, `/profile/setup` | Вхід трейдера |
| Дашборд | `/dashboard/*` | Акаунти, виплати, журнал, налаштування, підтримка |
| Термінал | `/terminal`, `/m/*` | Торгівля (desktop + mobile) |
| Адмінка | `/admin/*`, `/staff/*` | Операції, ризик, виплати, KYC |
| Публічна перевірка | `/verify/[publicId]` | Сертифікати |
| Мобільні застосунки | `android/`, `terminal-app/`, `support-app/` | Capacitor-обгортки |

### 4.3 Рівні виконання

- **Vercel** — веб-застосунок і API. Production: `pft-app-prod`.
- **Cloudflare worker** — щохвилинний планувальник: `POST /api/cron/trading`, `GET /api/cron/market-conditions`, `GET /api/cron/economic-calendar`, плюс one-minute candles.
- **Railway worker** — WebSocket-стрім Twelve Data для EUR/USD, GBP/USD, USD/JPY; ціни, оцінка акаунтів, алерти.
- **Neon** — Postgres + Realtime (запечатані SQL-запити для термінала).
- **Vercel cron** — лише два завдання: перерахунок статистики двічі на місяць і прибирання покинутих checkout.

### 4.4 Дані

**54 моделі Prisma.** Логічно їх можна згрупувати так:

| Група | Моделі | Призначення |
|---|---|---|
| Ідентичність | `User`, `AccessEvent`, `EmailLoginCode` | Трейдери, staff, сесії, коди входу |
| Акаунти | `TradingAccount`, `TerminalCredential`, `AccountLedgerEntry`, `AccountLedgerBaseline` | Рахунки, паролі термінала, леджер |
| Торгівля | `Order`, `Position`, `Trade`, `TradeHistory`, `PendingTradeOrder`, `JournalEntry` | Угоди й історія |
| Ризик | `RiskEquityBaseline`, `RiskEquityShadowEvaluation`, `AccountBreachEvent`, `AccountAppeal` | Базова лінія ризику, порушення, апеляції |
| Гроші | `CheckoutIntent`, `Order`, `Payout`, `PayoutProof`, `PaymentRecovery`, `FxReconciliation` | Вхід і вихід грошей |
| Правила | `ChallengePricing`, `TradingInstrument`, `CommissionPlan`, `EconomicEvent` | Конфігурація продукту |
| Маркетинг | `PromoOffer`, `PromoOfferEvent`, `PromoCode`, `PromoRedemption`, `AnalyticsEvent`, `PlatformStats` | Знижки, аналітика |
| Підтримка | `SupportTicket`, `SupportMessage`, `AiSupportRequest`, `PushSubscription` | Тікети, AI, push |
| Сертифікати | `Certificate`, `PayoutProof` | Публічні докази |
| Операції | `SystemComponent`, `SystemHeartbeat`, `SystemExecution`, `SystemHealthIncident`, `SystemIncidentEvent`, `SystemIncidentWatermark`, `WebhookEvent`, `RateLimitBucket`, `AdminMessage`, `AuditLog` | Здоров'я системи, ідемпотентність, аудит |

---

## 5. Грошові потоки

### 5.1 Вхід: checkout → оплата → акаунт

1. **Дедуплікація наміру.** `claimCheckoutIntent` створює унікальний ключ із email + продукту (без ціни й URL, щоб не можна було обійти, змінюючи параметри). Два одночасні checkout не створять два акаунти.
2. **Перевірки.** Розмір, тип, daily loss, доступність тарифу, email, збіг email із сесією, rate limit по IP і email, валюта, країна проживання (санкції/регуляторні обмеження), промокод, ліміти акаунтів.
3. **Ціна.** З `ChallengePricing`; якщо рядка немає — canonical fallback; якщо немає й там — 503.
4. **Інвойс.** NOWPayments hosted page. `order_id` — `PFT-<timestamp>-<uuid8>`, унікальний, бо це єдиний ключ пошуку у webhook.
5. **Webhook.** HMAC-SHA512 з рекурсивно відсортованими ключами; `timingSafeEqual`; `WebhookEvent` забезпечує ідемпотентність; невдала обробка звільняє подію для повтору.
6. **Provisioning.** У одній транзакції: `Order` → PAID, створення акаунта(ів), `TerminalCredential`, леджер, `provisionedAt`. Повторний IPN не створить другий акаунт.
7. **Recovery.** Якщо provisioning впав після оплати — замовлення лишається PAID, створюється `PaymentRecovery` з обмеженою кількістю спроб і бекофом. Ніколи не робить refund автоматично.

### 5.2 Внутрішня економіка

- `payoutAvailableBalance` = частка трейдера від накопиченого прибутку мінус уже виплачене й зарезервоване.
- Резерв списується в момент запиту; повторний запит не може використати ті самі гроші.
- `AccountLedgerEntry` — append-only; кожна зміна балансу має тип, суму, баланс після, посилання на джерело й idempotency key.
- `FxReconciliation` закриває розрив, коли угоду закрито без валідного FX-курсу: спочатку застосовується частина, потім різниця донараховується рівно один раз.

### 5.3 Вихід: виплата

| Крок | Що перевіряється | Код |
|---|---|---|
| Запит | KYC, abuse/risk flags, hold, news-hold, відкриті позиції, pending-ордери, інший pending payout, перша funded-угода, 7-денне вікно, 3 profitable days, consistency ≤50%, є прибуток, мінімальна сума | `lib/payouts/eligibility.ts` |
| Створення | Резерв суми, `Payout` PENDING, леджер | `app/api/payouts/route.ts` |
| Підтвердження | Інший адмін (не той, хто створив), або власник із `canConfirmPayouts` | `app/api/admin/payouts/[id]/approve` |
| Виконання | Lease, батч, статус провайдера, заборона архівних акаунтів, заборона unresolved FX | `app/api/admin/payouts/execute` |
| Звірка | `reconcile-submission`, `sync`, `manual-confirm/reject` | `lib/admin/payout-execution.ts` |

**Інваріанти:**
- Один pending payout на акаунт.
- Сума не може перевищити доступну частку.
- Payout не скидає drawdown.
- Виплата не проводиться на третю особу.
- Повторне виконання батчу захищене lease й статусами.

---

## 6. Рушій правил

### 6.1 Evaluation

| Механіка | Як працює | Файл |
|---|---|---|
| Ціль | Decimal-порівняння `balance − starting ≥ target` | `lib/trading/passing.ts` |
| Мінімальні дні | День зараховується, якщо відкрито хоч одну позицію | `target-lock.ts` |
| Daily loss | Від higher of balance/equity на 00:00 Europe/Berlin | `risk.ts` |
| Max DD | Trailing або static, залежно від `drawdownMode` | `risk.ts` |
| Target lock | Після досягнення цілі — close-only; pending-ордери скасовуються | `passing.ts` |
| Auto-pass | Крон перевіряє активні акаунти | `evaluateActiveAccountsPassing` |
| Auto-funding | Після KYC APPROVED | `funding.ts` |

### 6.2 Funded: гейт виплати

Повний список умов (усі одночасно):

1. KYC APPROVED.
2. Немає abuse-флагу.
3. Немає risk-флагу.
4. Немає ручного payout hold.
5. Немає news-hold (7 днів після порушення).
6. Немає відкритих позицій.
7. Немає pending-ордерів.
8. Немає іншого pending payout.
9. Є хоча б одна funded-угода.
10. Вікно виплати відкрите (00:00 CET/CEST 7-го календарного дня).
11. ≥3 profitable days по 0.1%.
12. Best day ≤50% прибутку циклу.
13. Є додатний прибуток циклу.
14. Сума ≥ max($25, 1% балансу).

**Важлива деталь:** обидва лічильники — profitable days і consistency — живуть у **фіксованому 7-денному вікні** й скидаються о 00:00 7-го дня, навіть якщо виплати не було. Угоди групуються за **датою відкриття**, а часткові закриття агрегуються до оригінальної угоди.

### 6.3 Ризик-контролі

| Контроль | Що робить | Наслідок |
|---|---|---|
| News window | ±5 хв навколо події | Перше — warning + анулювання угоди; друге — breach |
| Overnight/weekend | Overnight у будні дозволено; п’ятниця 22:00 London — нейтральне автозакриття | Без breach, без анулювання, без warning |
| Inactivity | 60 днів warning, 90 — закриття | Ліквідація, audit |
| Account limits | 3 активні / $200k | Блокування купівлі |
| Related clusters | Телефон або IP+device | Спільні ліміти, audit |
| Cross-account hedge | Протилежна експозиція в групі | Audit-флаг, без авто-закриття |
| Risk flags | ≥2 акаунти або ≥3 news-порушення за 30 днів | Пауза покупок і виплат |
| Abuse flag | Ручне рішення адміна | Постійно, до ручного зняття |
| Breach matrix | Детерміновані наслідки | Однакова поведінка для всіх |
| Risk Equity | Обчислення «equity + withdrawn» | **Тільки shadow**, не карає |

### 6.4 Версіонування правил

- `RULES_VERSION` = **1.10**, effective 11.12.2026.
- `docs/PFT-rulebook-v1.md` — юридичне джерело.
- `lib/rules/public-rulebook.ts` — англійська публічна сторінка.
- `lib/rules/rulebook.generated.json` — згенерований артефакт для AI; має `sourceHash`, який перевіряється тестом.
- Cron `announceRuleChanges` розсилає повідомлення трейдерам, які мають акаунти й ще не бачили версію.
- `NO_ACQUIRED_RIGHT` — текст про те, що гра не створює «набутого права» на старе правило.

---

## 7. Комплаєнс і безпека

### 7.1 KYC

- Провайдер — **Didit**.
- Статуси: `NOT_STARTED`, `PENDING`, `APPROVED`, `REJECTED`.
- Після APPROVED — автоматичний funding усіх passed-акаунтів.
- KYC обов'язковий до funded, але не до купівлі челенджу.

### 7.2 Юрисдикції

`lib/legal/restricted-jurisdictions.ts` — єдине джерело істини. Дві причини:

- **Sanctions** — без дискреції, повна заборона.
- **Regulatory** — законно лише з ліцензією, якої немає. США — саме ця категорія (CFTC/leverage).

Перевірка застосовується у трьох місцях: dropdown, profile, checkout. Для наявного акаунта береться суворіша з двох країн.

### 7.3 Legal

**Усі п'ять документів не опубліковані:** Terms, Privacy, Risk Disclosure, AML/KYC, Refund. `lib/legal/status.ts` повертає їх як blocker у readiness-звіті. Це означає, що продукт технічно готовий, але юридично — ні.

### 7.4 Автентифікація трейдера

- Email + пароль або email-код.
- Google OAuth **є в коді**, але UI його не показує; вмикається лише за наявності ключів.
- Сесія — HMAC-підписаний cookie, `tokenVersion` для інвалідації.
- **Не** прив'язана до `activeSessionId`: вхід на іншому пристрої не вибиває попередній.
- Step-up код при підозрілому вході (новий IP або повторні невдачі).

### 7.5 Адмін-доступ

- Окремий ops-hostname; на публічному домені `/admin` і `/staff` віддають 404.
- Опційний HTTP Basic Auth перед усім.
- TOTP (RFC 6238), recovery codes, захист від replay.
- Ролі: `ADMIN`, `RISK_MANAGER`, `SUPPORT`.
- Сесія 12 годин; pending-стан 10 хвилин.

### 7.6 Захисні механізми

| Механізм | Де |
|---|---|
| HMAC-підпис webhook | `lib/payments/nowpayments-ipn.ts` |
| `timingSafeEqual` | підписи, пароли, секрети |
| CSRF | `lib/security/csrf.ts` для cookie-авторизованих змін |
| Rate limit у БД | `RateLimitBucket` |
| Шифрування паролів термінала | AES-256-GCM, `TERMINAL_SECRET_KEY` |
| Секрети не в git | трекається лише `.env.example` |
| Security headers | `next.config.mjs` |
| Host gate | `proxy.ts`, `lib/admin/host-gate.ts` |
| Аудит | `AuditLog`, `AccessEvent` |

---

## 8. Бек-офіс

### 8.1 Черги

| Черга | Призначення | Шлях |
|---|---|---|
| Funding approvals | Ручне підтвердження funding | `/admin` → funding |
| Payouts | Перегляд, approve, execute, reconcile | `/admin` → payouts |
| KYC | Перевірка статусів і здоров'я провайдера | `/api/admin/kyc` |
| Payment recovery | Оплачені, але не видані акаунти | `/admin/payment-recovery` |
| Appeals | Апеляції на breach | `/api/admin/appeals` |
| Action reviews | Дії, що потребують другої пари очей | `/api/admin/action-reviews` |
| Abuse | Скарги, кластери, скоринг | `/api/admin/abuse` |
| Certificates | Видача/відкликання | `/api/admin/certificates` |
| Pricing / offers / promo | Комерційна конфігурація | `/api/admin/pricing`, `offers`, `promo-codes` |
| Diagnostics | БД, провайдери, readiness | `/api/admin/diagnostics/*` |

### 8.2 Розділення обов'язків

- Funding approval вимагає **іншого** адміна.
- Payout approval — теж інший адмін.
- Ручне підтвердження payout — лише один власник із `canConfirmPayouts`, і це поле не можна змінити через API.
- Breach-наслідки визначаються матрицею, а не рішенням адміна.
- Апеляцію розглядає адмін, який не брав участі в breach.

### 8.3 Що адмін **не** може

- Змінити `canConfirmPayouts` через API.
- Самостійно підтвердити власну виплату.
- Видалити акаунт із фінансовою історією (тільки архів).
- Обійти матрицю порушень.
- Змінити правило заднім числом без версії.

---

## 9. Підтримка та AI

- **Тікети:** `SupportTicket`, `SupportMessage`, статуси, пріоритети, категорії, idempotency.
- **Desk:** `/staff` для агентів; призначення, відповіді, ескалації.
- **Push:** VAPID, `PushSubscription`.
- **AI-асистент:** провайдери Gemini / Groq / NVIDIA з failover; вибір через `AI_PROVIDER`.
- **Grounding:** відповідь має містити **дослівні цитати** з rulebook; `verifyCitations` відхиляє вигадане.
- **Handoff:** якщо AI не впевнений — створює тікет або пропонує передати людині.
- **FAQ:** `lib/ai/faq-data.ts` (uk/ru/en), `lib/help/faq-content.ts`.
- **Coaching:** підказки трейдеру на основі журналу.

AI не має права змінювати гроші, баланси чи статуси — тільки читати й відповідати.

---

## 10. Маркетинг і зростання

| Інструмент | Що робить |
|---|---|
| Лендінг | Hero, калькулятор, «як це працює», докази |
| `/compare` | Порівняння 1-Step vs 2-Step |
| `/copy` | Копіювання угод (з обмеженнями) |
| Promo offers | Банери з таргетингом за часом |
| Promo codes | Знижки, перевірка на сервері |
| Analytics | 27 подій, allowlist |
| Funnel | Воронка checkout |
| Abandoned checkout | Нагадування й прибирання |
| Certificates | Публічні докази виплат |
| Payout proofs | Proof of payout |
| Internal traffic | Виключення власного трафіку зі статистики |

---

## 11. Операції та спостережуваність

### 11.1 Health і readiness

- `/api/health` — грубий публічний статус: `operational` / `degraded` / `unavailable`.
- `lib/ops/readiness.ts` — повний звіт: БД, схема, безпека, платежі, email, KYC, cron, admin, legal.
- Severity: `blocker`, `warning`, `ok`.

### 11.2 Cron

| Trigger | Розклад | Endpoint |
|---|---|---|
| Cloudflare | щохвилини | `POST /api/cron/trading` |
| Cloudflare | щохвилини | `GET /api/cron/market-conditions` |
| Cloudflare | щохвилини | `GET /api/cron/economic-calendar` |
| Vercel | 1 і 15 числа | `/api/stats/recalculate` |
| Vercel | щодня 03:00 | `/api/cron/abandoned-checkout` |

`/api/cron/trading` робить: pending orders, SL/TP, weekend cutoff (п’ятниця 22:00 London), passing, inactivity, ліміти, hedging, news-warnings, breach matrix, risk flags, pruning, rule notices.

### 11.3 Спостережуваність

- `SystemComponent` — що має бути живим.
- `SystemHeartbeat` — коли востаннє бачили.
- `SystemExecution` — claim/lease/finish.
- `SystemHealthIncident` + `SystemIncidentEvent` — інциденти й відновлення.
- `cron-freshness` — вік heartbeat проти очікуваного.

### 11.4 Бекапи й відновлення

- Neon PITR (мінімум 24 год за runbook).
- Скрипти бекапу читають `.env.production.local` і друкують цільовий хост.
- Restore і rollback описані в `docs/PFT-operations-runbook.md`.
- Production-міграції — окремий executor із реєстрацією.

---

## 12. Довідник модулів: що для чого

| Каталог | Призначення | Ключові файли |
|---|---|---|
| `lib/accounts` | Ліміти, reset, inactivity, abuse, кластери | `limits.ts`, `reset.ts`, `inactivity.ts`, `related-clusters.ts` |
| `lib/admin` | Бек-офіс, ролі, виплати, звірка | `auth.ts`, `payout-execution.ts`, `payout-owner.ts`, `repository.ts` |
| `lib/ai` | AI-провайдери, grounding, FAQ, coaching | `provider.ts`, `grounding.ts`, `faq-data.ts` |
| `lib/alerts` | Цінові алерти | `evaluate.ts` |
| `lib/analytics` | Події та воронка | `events.ts`, `track.ts` |
| `lib/auth` | Безпечні next-path, сесії | `safe-next-path.ts` |
| `lib/certificates` | Сертифікати й перевірка | `issue.ts`, `render.ts`, `service.ts` |
| `lib/challenges.ts` | Розміри, цілі, ліміти | — |
| `lib/dashboard` | Read models для дашборду | `accounts.ts`, `payouts.ts`, `overview.ts` |
| `lib/email` | Транзакційні листи | `resend.ts`, `cards.ts`, `account-credentials.ts` |
| `lib/finance` | Гроші, леджер, PnL, FX, void | `money.ts`, `ledger.ts`, `pnl.ts`, `fx-reconciliation.ts` |
| `lib/instruments` | Специфікації інструментів | `registry.ts` |
| `lib/kyc` | Didit і стан KYC | `didit.ts`, `state.ts` |
| `lib/legal` | Обмежені юрисдикції, статус документів | `restricted-jurisdictions.ts`, `status.ts` |
| `lib/maintenance` | Прибирання покинутих checkout | `abandoned-checkout.ts` |
| `lib/market` | Години, сесії, котирування, новини | `market-hours.ts`, `index-sessions.ts`, `news-windows.ts` |
| `lib/mobile` | Хуки для мобільного термінала | `useMobileBook.ts`, `useOrderSubmit.ts` |
| `lib/nowpayments` | Виплати через NOWPayments | `payouts.ts`, `config.ts` |
| `lib/offers` | Промо-банери | `active.ts` |
| `lib/ops` | Health, readiness, cron freshness, incidents | `readiness.ts`, `observability.ts` |
| `lib/payments` | Checkout intent, інвойси, IPN, recovery | `checkout-intent.ts`, `nowpayments-ipn.ts`, `recovery.ts` |
| `lib/payouts` | Гейт, вікна, холди, прогрес | `eligibility.ts`, `cycle.ts`, `progress.ts` |
| `lib/pricing` | Ціни й fallback | `price-list.ts`, `base-price.ts` |
| `lib/promo` | Промокоди | `validate.ts` |
| `lib/provisioning` | Створення акаунтів | `challenge-account.ts` |
| `lib/realtime` | Neon Realtime | `server.ts` |
| `lib/risk-equity` | Shadow-модель капіталу | `gate.ts`, `calculation.ts` |
| `lib/rules` | Rulebook, матриця, enforcement | `public-rulebook.ts`, `breach-matrix.ts`, `enforcement.ts` |
| `lib/security` | CSRF, rate limit, IP, webhook events | `csrf.ts`, `rate-limit-store.ts` |
| `lib/settings` | Налаштування трейдера | — |
| `lib/stats` | Публічна статистика | `public-stats.ts` |
| `lib/support` | Тікети, desk, push | `service.ts`, `desk.ts`, `push.ts` |
| `lib/terminal` | Свічки, рівні | `candles.ts` |
| `lib/trader` | Акаунти трейдера, сесії, логін | `auth.ts`, `accounts.ts`, `login-risk.ts` |
| `lib/trading` | Рушій торгівлі | `engine.ts`, `risk.ts`, `passing.ts`, `funding.ts` |

---

## 13. Документи та їхній статус

| Документ | Призначення | Стан |
|---|---|---|
| `docs/PFT-rulebook-v1.md` | Юридичний регламент | **v1.11**, актуальний |
| `lib/rules/public-rulebook.ts` | Публічна англійська версія | Синхронізована з v1.11 |
| `lib/rules/rulebook.generated.json` | AI-джерело | Перегенеровано, hash збігається |
| `PRODUCT.md` | Опис продукту | **Застарілий**: каже v1.6, «no OAuth», «single active session» |
| `docs/PFT-launch-qa.md` | QA-чеклист | Оновлено до v1.11 разом із правилом про overnight |
| `docs/PFT-operations-runbook.md` | Runbook | **Частково застарілий**: неповний список cron |
| `docs/PFT-production-rollout.md` | Rollout | Актуальний на дату 27.10 |
| `docs/company-audit-2026-12-11.md` | Цей документ | Новий |

---

## 14. Знайдені проблеми та ризики

### 14.1 Критичні

**1. Legal-документи не опубліковані.**
`lib/legal/status.ts` повертає всі п'ять як `published: false`. Readiness-звіт через це показує blocker. Це не технічна проблема, а бізнес-блокер: без Terms/Privacy/Risk/AML/Refund публічний запуск у більшості юрисдикцій неможливий.

**2. Один власник підтвердження виплат.**
`canConfirmPayouts` — одне поле на одного ADMIN. Якщо ця людина недоступна, ручні виплати зупиняються. Потрібен задокументований backup-процес (другий owner або тимчасове делегування з аудитом).

### 14.2 Високі

**3. Картка цілей показує неправильний поріг виплати.**
`components/dashboard/objectives-checklist.tsx` досі каже «Funded accounts need at least 2% profit in the cycle» і рахує `account.size * 0.02`. Це суперечить rulebook: мінімум — **$25 або 1% балансу**, а не 2% прибутку. Трейдер бачить неправдиву ціль у дашборді. Це прямий удар по довірі.

**4. Документи про продукт відстали від коду.**
`PRODUCT.md` каже v1.6 і описує поведінку, якої вже немає (single active session, no OAuth). Це джерело помилок для нових людей і для AI. (`PFT-launch-qa.md` уже оновлено до v1.11.)

### 14.3 Середні

**5. Політика risk group не реалізована для consistency.**
Rulebook §11 каже, що акаунти однієї групи оцінюються разом. У коді `checkPayoutEligibility` перевіряє кожен акаунт окремо. Ліміти акаунтів і hedging кластери враховують, а consistency — ні. У §11 я це позначив як «політика, поточна реалізація — по акаунту», але це все одно розрив.

**6. Неповний runbook cron.**
Runbook перелічує 4 trigger, тоді як у коді 8 cron-маршрутів. Оператор за документом не побачить частину завдань.

**7. Tracked-бінарники в репозиторії.**
`PFT-Support-1.0.3.apk`, `PFT-Support-1.0.4.apk`, `public/downloads/pft-terminal.apk` трекаються git. `.git` — 165 MB. Це ускладнює клонування й збільшує ризик випадкової публікації старого APK.

**8. Legacy Cryptomus у білінгу.**
`lib/dashboard/billing.ts` мапить `cryptomus` на «Cryptomus · Crypto», хоча активний провайдер — NOWPayments. Якщо історичні замовлення мали інший provider — це коректно; якщо ні — зайвий шлях.

### 14.4 Низькі

**9. Декоративний countdown.**
`components/payout-countdown.tsx` рахує умовний 7-денний цикл від фіксованої дати. Він не пов'язаний з акаунтом і може вводити в оману, якщо поруч із реальним прогресом.

**10. `next-env.d.ts` змінюється між dev і build.**
Постійний шум у git; у коміти не включається, але заважає diff-ам.

**11. Немає README.**
Новий розробник не має точки входу. Є `PRODUCT.md`, `CLAUDE.md`, runbook, але немає «почни тут».

**12. Дублювання «7 днів» у маркетингу.**
Багато текстів кажуть «every 7 days», що тепер правда, але без уточнення «з 00:00 календарного дня». Не помилка, але простір для непорозуміння.

### 14.5 Що зроблено добре

- **Грошові інваріанти.** Ідемпотентність checkout, webhook, provisioning, payout execution.
- **Детермінована матриця порушень.** Однакові наслідки незалежно від адміна.
- **Append-only леджер.** Не можна підчистити історію.
- **FX-звірка.** Розрив у курсі не створює грошей двічі.
- **Розділення обов'язків.** Funding і payouts потребують другої людини.
- **Grounding AI.** Цитати перевіряються дослівно.
- **Спостережуваність.** Heartbeat, incidents, cron freshness.
- **Секрети.** У git лише `.env.example`.

---

## 15. Що б я робив далі

### P0 — до публічного запуску

1. Опублікувати legal-документи після підпису юриста.
2. Призначити backup-власника виплат і описати процедуру.

### P1 — довіра трейдера

3. Виправити `objectives-checklist.tsx`: показувати реальний мінімум ($25 або 1%), а не 2%.
4. Оновити `PRODUCT.md` до v1.11 (QA-чеклист уже оновлено).
5. Доповнити runbook повним списком cron.

### P2 — операційна стійкість

6. Винести APK з git (releases / object storage).
7. Описати в README точку входу й локальний запуск.
8. Прибрати або позначити декоративний countdown.

### P3 — продуктова глибина

9. Вирішити, чи потрібна risk-group consistency; якщо так — реалізувати, якщо ні — прибрати з rulebook.
10. Перевірити, чи потрібен Cryptomus у білінгу.

---

## 16. Чого я не перевіряв

Щоб аудит був чесним:

- **Не запускав production-міграції** й не перевіряв фактичний стан production-БД.
- **Не тестував платежі й виплати в пісочниці NOWPayments** — лише читав код.
- **Не перевіряв Didit end-to-end** — лише інтеграцію.
- **Не аудитував безпеку як пентестер** (немає сканування, fuzzing, перевірки залежностей).
- **Не перевіряв юридичну відповідність** — це поза моєю компетенцією; я лише фіксую, що документи неопубліковані.
- **Не вимірював продуктивність** під навантаженням.

Ці пункти варто закрити окремими роботами перед масштабуванням.

---

## Додаток A. Карта маршрутів (скорочено)

| Група | Приклади |
|---|---|
| Публічні | `/`, `/compare`, `/copy`, `/rules`, `/help`, `/legal/*`, `/verify/[publicId]` |
| Авторизація | `/auth/login`, `/login`, `/set-password`, `/profile/setup` |
| Дашборд | `/dashboard/overview`, `/dashboard/accounts`, `/dashboard/payouts`, `/dashboard/billing`, `/dashboard/journal`, `/dashboard/settings`, `/dashboard/support`, `/dashboard/terminal` |
| Термінал | `/terminal`, `/m`, `/m/chart`, `/m/trade`, `/m/history` |
| Адмін | `/admin/*`, `/staff/*` |
| API трейдера | `/api/trading/*`, `/api/dashboard/*`, `/api/payouts`, `/api/kyc/*`, `/api/support/*` |
| API адміна | `/api/admin/*` |
| Системні | `/api/health`, `/api/cron/*`, `/api/stats/*`, `/api/events`, `/api/webhooks/*` |

## Додаток B. Змінні середовища (що для чого)

| Змінна | Призначення |
|---|---|
| `DATABASE_URL` | Neon Postgres |
| `TRADER_SESSION_SECRET` | Підпис сесії трейдера |
| `ADMIN_SESSION_SECRET` | Підпис сесії адміна |
| `ADMIN_TOTP_KEY` | Шифрування TOTP-секретів |
| `TERMINAL_SECRET_KEY` | AES-256-GCM для паролів термінала |
| `NOWPAYMENTS_API_KEY` / `IPN_SECRET` | Прийом платежів |
| `NOWPAYMENTS_PAYOUT_*` | Виплати |
| `DIDIT_*` | KYC |
| `RESEND_*` | Email |
| `GEMINI_*` / `GROQ_*` / `NVIDIA_*` | AI |
| `TWELVE_DATA_API_KEY` | Ринкові дані |
| `CRON_SECRET` | Захист cron |
| `NEXT_PUBLIC_APP_URL` | Базова URL |

## Додаток C. Глосарій

- **Challenge / Evaluation** — платний симуляційний іспит.
- **Funded** — акаунт після проходження, з якого можна виводити.
- **Profitable day** — день, у якому відкриті угоди дали ≥0.1% прибутку.
- **Consistency** — частка найкращого дня в прибутку циклу; ліміт 50%.
- **Payout cycle** — фіксоване 7-денне вікно.
- **Breach** — порушення правил; hard закриває акаунт, soft відкладає виплату.
- **Hold** — ручне блокування виплати адміном.
- **Risk flag** — автоматична пауза через патерн порушень.
- **Abuse flag** — ручне рішення адміна про шахрайство.

---

*Кінець документа. Якщо потрібно — можу розгорнути будь-який розділ у окремий технічний документ або додати діаграми потоків даних.*
