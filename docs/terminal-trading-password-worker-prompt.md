# Промпт для воркера: окремий торговий пароль на челендж

> Один послідовний промпт. Виконуй пакети **в порядку §3**, коміт на кожен пакет.
> Нічого не додавай «від себе». Наприкінці — звіт за шаблоном §8.

---

## §0. Контекст

Репозиторій: `C:/Users/User/Documents/Типовий проєкт` (Next.js 16 App Router, React 19,
TypeScript, Tailwind v4, Prisma 6 + Postgres, Capacitor APK).

Зараз вхід у мобільний термінал (`/m`) працює так: `mt5Login` + `mt5Server` резолвлять
акаунт, а пароль перевіряється як **пароль акаунта PFT** (`authenticateTrader`). Окремого
«торгового» пароля немає, хоча модалка «Trading credentials» обіцяє саме його.

Задача: зробити **брокерську модель** — на кожен челендж-акаунт генерується власний
торговий пароль, він приходить у листі після оплати, ним трейдер входить у застосунок.
Пароль акаунта PFT і торговий пароль — різні секрети, які не впливають один на одного.

### Що вже є (переиспользуй, не дублюй)

| Що | Де |
|---|---|
| scrypt-хеш + перевірка (з лімітером) | `lib/admin/auth.ts` — `hashPassword`, `verifyPassword` |
| Резолв логіна в акаунт | `lib/trader/login-by-account.ts` — `resolveAccountByLogin` |
| Вхід за реквізитами | `app/api/auth/terminal-login/route.ts` |
| Rate limit | `lib/trader/rate-limit.ts` — `isRateLimited`, `resetRateLimit` |
| Сесія трейдера | `lib/trader/auth.ts` — `issueTraderSession`, `applyTraderCookie` |
| Провіжн акаунтів | `lib/provisioning/challenge-account.ts` — `ProvisionResult`, `ProvisionedAccount` |
| Лист із реквізитами | `lib/email/account-credentials.ts` — `buildCredentialsEmail`, `sendCredentialsEmail` |
| Відправка листа у вебхуку | `app/api/webhooks/payment-success/route.ts:250` |
| Модалка «Trading credentials» | `components/dashboard/accounts-view.tsx` (~рядок 222) |
| Міграції | `prisma/sql/*.sql` + `ALLOWED_SQL_FILES` у `scripts/bootstrap-production.cjs` |
| Паритет схеми | `scripts/schema-parity.test.ts` (має лишитися зеленим) |

### Ключові факти

- `TradingAccount.mt5Login` **не унікальний**; резолв уже це враховує.
- `hashPassword` повертає `salt:hash` (hex), `verifyPassword` робить `timingSafeEqual`.
  Іншого crypto не додавай.
- Вебхук `payment-success` **може виконуватися повторно** — генерація пароля мусить бути
  ідемпотентною (див. §3.2).
- Сесія одинична: вхід у застосунку вбиває веб-сесію. Це не змінюємо.

---

## §0.1. Зафіксовані рішення

| # | Рішення | Підстава |
|---|---|---|
| 1 | Пароль зберігається **тільки як scrypt-хеш**, у новій таблиці `TerminalCredential` (1:1 з акаунтом) | не чіпаємо `TradingAccount`, не змішуємо з паролем користувача |
| 2 | Формат пароля: **10 символів**, алфавіт без `0 O 1 l I`, без дефісів і пробілів | трейдер вводить пальцем, має бути однозначно |
| 3 | Пароль видається **один раз**: у листі після оплати або при перевипуску. У БД і логах — ніколи у відкритому вигляді | як у брокера |
| 4 | Перевипуск — **з кабінету трейдера** (кнопка в «Trading credentials»), не з застосунку | доводить володіння акаунтом через сесію |
| 5 | Старі акаунти без `TerminalCredential` **не ламаються**: логін приймає і торговий пароль, і пароль акаунта PFT (legacy-фолбек) | щоб не вимкнути доступ наявним трейдерам |
| 6 | Масовий backfill — окремий скрипт, **за замовчуванням dry-run** | розсилка листів без згоди власника неприпустима |

---

## §1. Жорсткі правила

1. **Один пакет = один коміт.** Повідомлення: `tpwd N: <що зроблено>`.
2. **Міграції лише адитивні**: новий файл у `prisma/sql/`, `CREATE TABLE IF NOT EXISTS`,
   без `DROP`/`ALTER TYPE`/перейменувань. Файл додати в `ALLOWED_SQL_FILES`.
3. **Не чіпай** `lib/trading/**` (двигун, ризик, гроші), `app/api/webhooks/**` окрім
   одного місця з §3.2, `android/**`, `support-app/**`, `lib/ai/**`.
4. **Жодного нового crypto** і жодних нових npm-залежностей. Тільки `hashPassword`/`verifyPassword`.
5. **Відкритий пароль не потрапляє** ні в `console.*`, ні в `AuditLog`, ні в `recordActivity`,
   ні в тіло помилки, ні в URL.
6. **Одна відповідь на всі причини відмови** логіна: `Invalid login, server or password.`
7. Кожен пакет завершується зеленими `npx tsc --noEmit` (базовий рівень зафіксуй: зараз
   є одна **чужа** помилка `scripts/ai-coaching.test.ts:87` — вона не твоя, не чіпай)
   і `npx eslint` на змінених файлах без нових попереджень.
8. Не роби «покращень» поза списком. Знайшов баг — у звіт.

---

## §2. Карта файлів

**Нові:**

```
prisma/sql/terminal-credentials.sql            CREATE TABLE IF NOT EXISTS "TerminalCredential"
lib/trader/terminal-password.ts                generate / hash / verify / lockout
lib/trader/terminal-password-repo.ts           ensure / rotate / recordUse / recordFailure
app/api/accounts/[id]/terminal-password/route.ts   POST — перевипуск (сесія трейдера)
scripts/backfill-terminal-passwords.ts         dry-run за замовчуванням
scripts/terminal-password.test.ts              DB-free тести
```

**Змінюються (точково):**

```
prisma/schema.prisma                           + model TerminalCredential, + relation
scripts/bootstrap-production.cjs                + 'terminal-credentials.sql' в ALLOWED_SQL_FILES
lib/provisioning/challenge-account.ts          + генерація пароля для primary/standby (або в вебхуку)
app/api/webhooks/payment-success/route.ts      + передати пароль у лист (одне місце, §3.2)
lib/email/account-credentials.ts               + рядок "Trading password" у листі
app/api/auth/terminal-login/route.ts           + перевірка торгового пароля, lockout, legacy-фолбек
components/dashboard/accounts-view.tsx         + кнопка "Reset trading password" (точково)
lib/mobile/copy.ts                             + текст підказки на екрані входу
docs/PFT-terminal-mobile-spec.md               + розділ 7.4 (нова модель входу)
```

---

## §3. Пакети

### Пакет 1 — схема, генерація, репозиторій

`prisma/sql/terminal-credentials.sql`:
```sql
CREATE TABLE IF NOT EXISTS "TerminalCredential" (
  "id"             TEXT PRIMARY KEY,
  "accountId"      TEXT NOT NULL UNIQUE,
  "passwordHash"   TEXT NOT NULL,
  "passwordVersion" INTEGER NOT NULL DEFAULT 1,
  "issuedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issuedById"     TEXT,
  "lastUsedAt"     TIMESTAMP(3),
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil"    TIMESTAMP(3),
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TerminalCredential_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
```

`lib/trader/terminal-password.ts`:
- `generateTerminalPassword(): string` — 10 символів з `ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789`, `randomBytes`.
- `hashTerminalPassword(password)` / `verifyTerminalPassword(password, hash)` — обгортки над
  `hashPassword` / `verifyPassword` з `lib/admin/auth.ts`.
- `MAX_ATTEMPTS = 5`, `LOCK_MS = 15 * 60_000`.

`lib/trader/terminal-password-repo.ts`:
- `ensureTerminalCredential(accountId): Promise<{ password: string } | null>` —
  якщо запису немає: згенерувати, зберегти хеш, **повернути відкритий пароль**;
  якщо є: `null` (ідемпотентність для повторного вебхука).
- `rotateTerminalCredential(accountId, issuedById): Promise<string>` — новий пароль,
  `passwordVersion + 1`, `failedAttempts = 0`, `lockedUntil = null`, повертає відкритий.
- `verifyTerminalCredential(accountId, password)` → `'ok' | 'invalid' | 'locked' | 'missing'`,
  всередині: перевірка `lockedUntil`, `verifyPassword`, інкремент/скидання лічильника.
- `hasTerminalCredential(accountId)`.

**Готово, коли:** `scripts/terminal-password.test.ts` покриває: формат (10 символів,
лише дозволений алфавіт), roundtrip хеша, `ensure` двічі → другий `null`,
`rotate` інвалідовує старий, 5 невдач → `locked`, успіх скидає лічильник.
Тест не має ходити в БД (мокай репозиторій або винеси чисту логіку lockout у функцію).

---

### Пакет 2 — провіжн і лист

- У `lib/provisioning/challenge-account.ts` **не** генеруй пароль усередині транзакції
  створення акаунта: виклич `ensureTerminalCredential` **після** коміту, у вебхуку.
- У `app/api/webhooks/payment-success/route.ts` (одне місце, після `primary`/`standby`):
  ```ts
  const primaryPassword = await ensureTerminalCredential(primary.id)   // null, якщо вже є
  const standbyPassword = standby ? await ensureTerminalCredential(standby.id) : null
  ```
  Передати в `sendCredentialsEmail` як `trading: { primary: string | null, standby: string | null }`.
- `lib/email/account-credentials.ts`: у `credentials` додати рядок
  `['Trading password', password ?? 'from your previous email']`,
  для standby — аналогічно. У `text` і `html` однаково.
  Підпис у листі: `Use this password to sign in to the PFT Terminal app. It is not your PFT account password.`
- Повторний вебхук: якщо `ensureTerminalCredential` → `null`, лист іде без пароля
  (рядок `from your previous email`). Новий пароль при повторі **не** генерується.

**Готово, коли:** після провіжну в БД є `TerminalCredential` з хешем; у листі рівно один
рядок з паролем; повторний виклик вебхука не змінює хеш і не показує пароль удруге.

---

### Пакет 3 — логін

`app/api/auth/terminal-login/route.ts`, після успішного `resolveAccountByLogin`:

```ts
const check = await verifyTerminalCredential(account.accountId, password)
if (check === 'locked')  → 429 { error: 'Too many attempts. Try again in a few minutes.' }
if (check === 'ok')      → сесія (як зараз)
if (check === 'missing') → legacy-фолбек: authenticateTrader(email, password) → сесія або 401
if (check === 'invalid') → 401 (єдиний текст)
```

- Порядок важливий: **спершу** торговий пароль, фолбек — лише коли запису немає.
  Так трейдер з торговим паролем не зможе випадково увійти паролем акаунта (і навпаки
  не втратить доступ, якщо пароль акаунта збігається).
- Rate limit по логіну/IP — **лишити як є**, він працює до резолву.
- `recordActivity` — без пароля, `metadata.method = 'terminal-credentials'`.
- Відповідь при успіху не змінюється: `{ trader, accountId }`.

**Готово, коли:** curl із правильним торговим паролем → 200 + cookie; з паролем акаунта
PFT на акаунті, де є `TerminalCredential` → 401; на акаунті без запису пароль акаунта
PFT → 200; 6 невдач → 429.

---

### Пакет 4 — перевипуск і backfill

`POST /api/accounts/[id]/terminal-password`:
- `authorizeAccount(id)` (наявний гард) → 404 для чужого.
- Rate limit: `tpwd:<accountId>` — 1 / 10 хв, 5 / 24 год.
- `rotateTerminalCredential(id, session.sub)` → лист `sendTradingPasswordEmail`
  (нова функція в `lib/email/account-credentials.ts`, той самий каркас `buildEmailCard`,
  CTA — `Open terminal` на `/m/login`).
- Відповідь `200 { emailed: true }`, ніколи не повертає пароль у JSON.
- Помилка листа → `502`, пароль **усе одно** змінено (це нормально: трейдер попросить ще раз).

`components/dashboard/accounts-view.tsx`: у модалці «Trading credentials» — кнопка
`Reset trading password` (ghost, дрібна, під dl), з `confirm`-станом у самій кнопці
(два кліки: `Reset trading password` → `Send new password?`), без `window.confirm`.
Після успіху — toast/інлайн `New password sent to <email>`.

`scripts/backfill-terminal-passwords.ts`:
- за замовчуванням: список акаунтів без `TerminalCredential` + `DRY RUN`, нічого не пише;
- `--send` — створює і надсилає (по одному, з паузою 300 мс, лічильник);
- `--account PFT-3K-29383` — тільки один акаунт;
- `--limit N` — запобіжник;
- вміє `--no-email` (згенерувати й показати пароль у консоль — тільки для тестового акаунта,
  попередити в виводі).

**Готово, коли:** перевипуск інвалідовує старий пароль (перевірити curl-ом до/після),
backfill без `--send` нічого не змінює.

---

### Пакет 5 — застосунок, документація, звіт

- `lib/mobile/copy.ts`: `hint: 'Use the trading password from your welcome email.'`
- `docs/PFT-terminal-mobile-spec.md`: додати §7.4 «Торговий пароль челенджу» — модель,
  фолбек для старих акаунтів, перевипуск із кабінету.
- `docs/PFT-terminal-mobile-qa.md`: додати 3 пункти — вхід торговим паролем, вхід старим
  паролем акаунта (legacy), перевипуск → старий пароль не працює.

**Готово, коли:** на проді після деплою трейдер входить паролем з листа; у застосунку
підказка відповідає дійсності.

---

## §4. Контракти

```jsonc
// POST /api/auth/terminal-login  (без змін у форматі)
{ "login": "5189546534", "server": "PFT-Demo-Server", "password": "Kf7mQ2pXaB" }

// POST /api/accounts/[id]/terminal-password
// 200
{ "emailed": true }
// 429
{ "error": "Too many attempts. Try again in a few minutes." }
```

---

## §5. Приймання

- [ ] `TerminalCredential` створюється при провіжні, хеш scrypt, відкритого пароля в БД немає.
- [ ] Лист містить `Trading password` рівно один раз і пояснення, що це не пароль акаунта.
- [ ] Вхід торговим паролем → 200; паролем акаунта на тому ж акаунті → 401.
- [ ] Акаунт без `TerminalCredential` → пароль акаунта PFT працює (legacy).
- [ ] 5 невдач → 429, після 15 хв знову можна.
- [ ] Перевипуск → лист, старий пароль 401, новий 200.
- [ ] `npm run test:security` (schema-parity) зелений, міграція в allowlist.
- [ ] `npx tsc --noEmit` — без нових помилок (є одна чужа, `ai-coaching.test.ts:87`).
- [ ] У логах і `AuditLog` немає відкритого пароля (перевірити `grep` по коду).

---

## §6. Заборонено

- Зберігати пароль у відкритому вигляді, у JSON-відповідях, у логах, в аналітиці.
- Додавати «забув пароль» у застосунок — перевипуск лише з кабінету.
- Змінювати формат успішної відповіді логіна.
- Чіпати двигун, ризик, платежі, підтримку, ШІ.
- Масово розсилати листи без `--send`.

---

## §7. Порядок

1. Пакети 1→5, коміт на кожен.
2. Після пакета 4 — прогнати backfill у dry-run і показати власнику список акаунтів.
3. Деплой і перевірка на проді (curl + один реальний вхід).
4. Звіт.

---

## §8. Шаблон звіту

```markdown
# Trading password — звіт

## Стан
| Пакет | Статус | Коміт |
|---|---|---|
| 1 … 5 | DONE / BLOCKED | abc1234 |

## Що зроблено
- (по пакетах)

## Перевірки
- tsc / eslint / test:security / terminal-password tests
- curl: торговий пароль 200, пароль акаунта 401, legacy 200, 6-та спроба 429
- перевипуск: старий 401, новий 200

## Backfill (dry-run)
| displayId | mt5Login | сервер | статус |
|---|---|---|---|

## Розбіжності й ризики
- ...
```
