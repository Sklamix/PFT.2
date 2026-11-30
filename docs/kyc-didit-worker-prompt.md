# Промпт для виконавця: KYC/Didit — чому не стартує верифікація + плашка лише для Funded

> Це єдиний документ, за яким ти працюєш. Він самодостатній: не шукай додаткових
> інструкцій і не «покращуй» сусідній код.
> Пріоритет при суперечності: **1) цей файл, 2) `CLAUDE.md` + `DESIGN.md`, 3) існуючий код**.
> Суперечність зафіксуй у звіті, не вирішуй мовчки.

---

## 0. Контекст

**Продукт:** PFT.2 — prop-trading платформа (Next.js App Router + Prisma/Postgres).

Трейдер проходить челендж, отримує Funded-акаунт, після чого має пройти KYC через
Didit (`verification.didit.me/v3`). KYC потрібен, щоб (а) розблокувати виплати і
(б) перевести passed-акаунт у статус `FUNDED` — це робить
`autoFundApprovedAccounts()` у `lib/trading/funding.ts`, викликається з
`setKycStatus(..., 'APPROVED')`.

**Дві проблеми від власника продукту:**

1. На скріншоті в Settings → Profile блок «KYC with Didit» показує
   `Challenge: passed`, `Not verified` і червоне
   **«Unable to start Didit verification right now.»** — тобто кнопка не працює.
2. Цей блок видно **всім** трейдерам, а має бути видно **лише тим, у кого є Funded-акаунт**.

---

## 1. Що вже встановлено (не переробляй діагностику з нуля)

### 1.1 Корінь збою — не код, а баланс кредитів Didit

`POST /api/kyc/session` повертає 502 з текстом «Unable to start Didit verification
right now.» — це загальний `catch` у `app/api/kyc/session/route.ts:54-57`.
Реальна відповідь Didit, перевірена запитом до API з ключем із `.env.local`:

```
POST https://verification.didit.me/v3/session/
{ "workflow_id": "39c6b52f-5cef-4d51-8449-74fb7a7c9af4" }

HTTP 400
{"detail":"You don't have enough credits to perform this request. Please top up at https://business.didit.me"}
```

Що при цьому **справне** (перевірено, не ламай):

| Перевірка | Результат |
|---|---|
| `DIDIT_API_KEY` | валідний, `GET /v3/workflows/` → `200` |
| `DIDIT_WORKFLOW_ID` | `39c6b52f-…-74fb7a7c9af4`, існує, `status: published`, `workflow_type: kyc` |
| `resolveDiditWorkflowId()` | віддає конфіг, мережа до Didit є |
| Схема тіла запиту | валідна — Didit відповідає саме про кредити, не про поля |

Отже: **код сесії коректний, падає білінг Didit-акаунта.** Поповнити кредити може
лише власник продукту на `business.didit.me` — це не задача виконавця.
Твоя задача — зробити так, щоб система не брехала «спробуйте пізніше» і щоб це
було видно в діагностиці, а не тільки в логах Vercel.

### 1.2 Другий, поки прихований злам — вебхук не налаштований

`DIDIT_WEBHOOK_SECRET` у `.env.local` — порожній рядок. Наслідки:

- `app/api/kyc/webhook/route.ts:17-21` → `503 "Webhook is not configured"`;
- навіть після поповнення кредитів статус ніколи не приїде вебхуком —
  працює лише polling-фолбек `refreshKycFromDidit()` (раз на 5 с, тільки при `PENDING`);
- якщо секрет колись заповнять не тим значенням — `verifyDiditWebhook()`
  поверне `401`, і це теж треба бачити, а не ловити наосліп.

### 1.3 Плашка справді показується всім

`KYCSection` монтується **безумовно** у двох місцях:

| Файл | Рядок |
|---|---|
| `components/profile/profile-form.tsx` | `220` — `{mode === 'settings' && <KYCSection />}` |
| `components/settings/profile-panel.tsx` | `210` — `<KYCSection />` |

Сама секція для «не-funded» малює лише жовтий замок «KYC unlocks after your
challenge» (`components/profile/kyc-section.tsx:117-127`) — тобто блок присутній,
просто з іншим текстом. Це і є те, що треба прибрати.

---

## 2. Завдання 1 — показувати блок лише на Funded-акаунті

### 2.1 Критично: що саме вважати «funded»

У моделі `TradingAccount` два поля: `phase` і `status`. Життєвий цикл такий:

```
phase = 'FUNDED', status = 'PASSED'      ← челендж пройдено, акаунт чекає на KYC
        ↓ KYC APPROVED → fundPassedAccount()
phase = 'FUNDED', status = 'FUNDED'      ← акаунт активовано
```

**Гейт роби на `phase === 'FUNDED'`.**

Не можна гейтити на `status === 'FUNDED'`: цей статус виставляється **після**
успішного KYC (`lib/trading/funding.ts:77-79`, `autoFundApprovedAccounts`), тож
умова `status === 'FUNDED'` створить замкнене коло — блок зникне саме в тих, кому
він потрібен для отримання статусу `FUNDED`. Це головна пастка задачі.

### 2.2 Що зробити

1. **`lib/kyc/state.ts`** — додай `resolveKycEligibility(userId)`:
   - `funded` = існує `TradingAccount` з `phase === 'FUNDED'`;
   - `challengePassed` = поточна логіка `resolveChallengeStatus() === 'PASSED'`
     (лиши як є, її використовує адмінка й сертифікати);
   - один запит до БД на обидва прапорці — не роби два `findMany` там, де
     вистачає одного.
   Не дублюй цю логіку в роутах і в компоненті — тільки через хелпер.

2. **`app/api/kyc/status/route.ts`** — додай у відповідь поле `funded: boolean`.
   Решта контракту (`kycStatus`, `challengeStatus`, `kycVerifiedAt`, `kycNote`,
   `kycUpdatedAt`, `hasSession`) без змін — їх читає UI.

3. **`components/profile/kyc-section.tsx`**:
   - поки `loading` — рендер `null` (не скелетон: інакше плашка блимне всім);
   - якщо `!state.funded` — `return null`;
   - видали мертвий блок «KYC unlocks after your challenge» (`117-127`) разом із
     імпортом `LockKeyhole`, якщо він більше ніде не потрібен;
   - якщо `funded === true`, але `challengeStatus !== 'PASSED'` — це нештатний стан
     (розсинхрон даних), не падай: покажи блок і залогуй `console.warn`.

4. **`app/api/kyc/session/route.ts`** — додай серверний гейт **після** перевірки
   `challengeStatus`: якщо `!funded` → `403 { error: 'KYC is available only for funded accounts.' }`.
   Клієнтський `return null` — це UX, а не захист.

5. Перевір, чи немає інших входів у KYC-флоу: `grep -rn "KYCSection\|/api/kyc/session" app components lib`.
   Якщо є посилання з навігації/налаштувань (`components/dashboard/nav-config.ts`,
   `components/settings/*`) — вони теж мають бути приховані для не-funded.

---

## 3. Завдання 2 — замінити «спробуйте пізніше» на чесну причину

Зараз будь-який збій перетворюється на одну фразу. Через це власник продукту
не міг зрозуміти, що справа в балансі Didit.

1. **`lib/kyc/didit.ts`** — у `diditFetch()` замість `throw new Error('Didit 400: …')`
   кинь типізовану помилку, напр. `DiditApiError` з полями `status`, `body`
   (розпарсений JSON, якщо він є) і `code`.
2. Розпізнавай випадок браку кредитів: `status === 400` і в `body.detail` є
   `not enough credits`. Віддай для нього окремий код `DIDIT_NO_CREDITS`.
3. **`app/api/kyc/session/route.ts`** — мапи причини на різні відповіді:

   | Ситуація | HTTP | Текст для користувача |
   |---|---|---|
   | `DIDIT_NO_CREDITS` | `503` | `Identity verification is temporarily unavailable. Our team has been notified — please try again later.` |
   | `DIDIT_API_KEY` не заданий / `401` / `403` | `503` | те саме, що вище (не світити деталі назовні) |
   | таймаут / мережа | `504` | `Verification provider did not respond. Please try again in a minute.` |
   | решта | `502` | поточний текст |

   **Назовні — тільки людський текст.** Повний `status` + `body` Didit іде в
   `console.error` з префіксом `[pft kyc]` (як зараз) і в `recordActivity`
   metadata для адмінки.
4. Не змінюй порядок запису в БД: `kycStatus: 'PENDING'` виставляється **після**
   успішного створення сесії. Якщо сесія впала — користувач лишається
   `NOT_STARTED` і може повторити спробу. Це правильно, збережи.
5. Дрібниця, але виправ: `window.location.assign(url)` у
   `kyc-section.tsx:70` не скидає `starting` при успіху — це ок, але переконайся,
   що після помилки кнопка знову активна (зараз `setStarting(false)` є тільки в
   `catch` — залиш так, але перевір, що це справді працює).

---

## 4. Завдання 3 — зробити стан вебхука діагностованим

Код не може створити секрет, але може перестати мовчати.

1. У `verifyDiditWebhook()` розрізняй причини відмови (`no_secret`, `bad_timestamp`,
   `bad_signature`) — повертай об'єкт або кидай типізовану помилку замість `false`.
2. У `app/api/kyc/webhook/route.ts` логуй причину: `console.error('[pft kyc] webhook rejected', { reason })`.
3. Додай у наявну діагностику проєкту (знайди її: `grep -rn "diagnostics" lib app/api | head -30`,
   поруч із `scripts/diagnostics.test.ts`) пункт `kyc` зі станом:
   `apiKey: configured|missing`, `workflowId: configured|resolved|missing`,
   `webhookSecret: configured|missing`, `credits: ok|insufficient|unknown`.
   Якщо такої панелі немає або вона складна — зроби мінімальний
   `GET /api/admin/kyc/health` під `requireAdmin`, що повертає ці 4 прапорці
   (без секретів у відповіді). Це не «нова фіча», а вимога задачі: наступного разу
   причина має бути видна за один запит.
4. Нічого не вигадуй про «автоматичне поповнення» — цього API в Didit немає.

---

## 5. Межі роботи

- **Не чіпай** `lib/trading/funding.ts`, `autoFundApprovedAccounts`, логіку
  сертифікатів і адмінку — вони залежать від `challengeStatus` і `kycStatus`.
- **Не змінюй** схему Prisma і не роби міграцій: усе вирішується наявними полями.
- **Не додавай** нових залежностей.
- **Не комітуй** секрети. У звіті — тільки «configured/missing», без значень.
- Не створюй реальних Didit-сесій «для тесту» на проді — кожна сесія платна.
  Для перевірки схеми достатньо запиту з фейковим `workflow_id`
  (`00000000-0000-0000-0000-000000000000` → `400 "Invalid workflow_id."`, сесія не створюється).
- Мова UI — англійська, як у решті застосунку. Коментарі — англійською.

---

## 6. Критерії приймання

Перевір і покажи в звіті результат кожного пункту:

1. `npm run lint` — без нових помилок.
2. `npx tsc --noEmit` — чисто.
3. Акаунт **без** `phase === 'FUNDED'`: у `/profile/settings` блока «KYC with Didit»
   немає взагалі (ні заголовка, ні замка, ні рядка «Last update»). Те саме в
   settings-панелі, де рендериться `ProfilePanel`.
4. Акаунт з `phase === 'FUNDED'`, `status = 'PASSED'`: блок є, кнопка активна,
   `POST /api/kyc/session` не віддає 403.
5. Прямий `POST /api/kyc/session` з не-funded акаунта → `403`, тіло з поясненням.
6. При відсутніх кредитах Didit користувач бачить текст про тимчасову
   недоступність (а не «Unable to start…»), у логах — `DIDIT_NO_CREDITS` з тілом
   відповіді Didit, `kycStatus` у БД лишається `NOT_STARTED`.
7. Health-перевірка показує `webhookSecret: missing` для поточного `.env.local` —
   тобто проблема з §1.2 тепер видима без читання логів.
8. `git diff` не містить змін у `lib/trading/**` і `prisma/**`.

Якщо пункт 6 неможливо перевірити локально (кредитів немає й на проді) — так і
напиши: «перевірено код-рев'ю + юніт-тестом на мапінг помилки», і додай тест у
`scripts/` за зразком наявних (`node --import tsx --test`), який годує
`DiditApiError` з тілом про кредити й очікує `503`.

---

## 7. Звіт

Наприкінці — короткий звіт українською (не більше ~40 рядків):

1. **Причина збою** — одним абзацом, з точним текстом від Didit.
2. **Що змінено** — файл → що саме, з номерами рядків.
3. **Гейт** — на яке поле спирається і чому не `status`.
4. **Що власнику треба зробити руками** — поповнити кредити Didit; створити
   вебхук-ендпоінт у Didit і вписати `DIDIT_WEBHOOK_SECRET` у Vercel (Production
   + Preview) і в `.env.local`.
5. **Що лишилось ризиком** — напр. workflow обмежений `countries: ["GBR"]`, тож
   сесії для не-британських документів можуть бути відхилені; це конфіг Didit,
   не код, але зафіксуй.
