# Пакет D + три знахідки ревʼю — ТЗ воркеру

**Статус:** готове до виконання. Рішення власника зафіксоване нижче, стоп-умова знята.

---

## 0. Рішення власника

**Обрано A, але не в чистому вигляді — A + легасі-фолбек.**

Причина, чому не «просто A»: шифрування працює тільки для акаунтів, створених **після**
деплою. У всіх наявних рядках `TerminalCredential` лежить лише `passwordHash` —
відкрити його неможливо фізично. Тому:

| Випадок | Що показуємо |
|---|---|
| `passwordCipher` є | розшифрований пароль + COPY |
| `passwordCipher` немає (легасі) | «Not stored» + кнопка **Rotate & email** (існуючий `POST`) |
| ключа немає в оточенні | «Unavailable» + та сама кнопка (fail-closed, без падіння) |

Тобто A — для нових, B — як шлях для старих. Обидва стани мають бути в UI одночасно.

---

## 1. Крок 0 — ключ (робить власник, не воркер)

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Отриманий рядок (44 символи, 32 байти) покласти:

- **Vercel** → Project → Settings → Environment Variables → `TERMINAL_SECRET_KEY`,
  у **Production** і **Preview** окремими значеннями (preview-база окрема — ключ теж).
- **`.env.local`** для локальної розробки (файл у `.gitignore`, перевірено: рядок 12).
- **`.env.example`** — тільки імʼя змінної з порожнім значенням і коментарем.

**Ніколи:** не комітити значення, не писати його в `docs/`, не логувати, не класти в БД.
Ключ у коді = ключа немає.

**Політика ротації (записати в документ, не в код):** після зміни ключа старі
ciphertext-и стають нечитабельними → UI показує `unreadable` → трейдер робить rotate.
Це прийнятна деградація, окремого re-encrypt скрипта не робимо.

**Стоп-умова:** якщо ключа немає — не генеруй його в коді, не підставляй дефолт,
не «тимчасово» зберігай пароль у відкритому вигляді. Пиши в звіт і йди далі.

---

## 2. D1 — `lib/crypto/secret-box.ts` (новий файл)

AES-256-GCM, AAD = `accountId`, версія в префіксі. Формат:
`v1:<iv_b64>:<tag_b64>:<ct_b64>`.

```ts
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const VERSION = 'v1'
const ALGO = 'aes-256-gcm'
const IV_BYTES = 12
const KEY_BYTES = 32

export type SecretBoxCode = 'missing_key' | 'invalid_key' | 'tampered' | 'format'

export class SecretBoxError extends Error {
  readonly code: SecretBoxCode
  constructor(message: string, code: SecretBoxCode) {
    super(message)
    this.code = code
  }
}

function key(): Buffer {
  const raw = process.env.TERMINAL_SECRET_KEY
  if (!raw) throw new SecretBoxError('TERMINAL_SECRET_KEY is not configured', 'missing_key')
  const buf = Buffer.from(raw, 'base64')
  // base64 of 32 bytes is 44 chars; anything else is a misconfigured key.
  if (buf.length !== KEY_BYTES) throw new SecretBoxError('TERMINAL_SECRET_KEY must be 32 bytes, base64', 'invalid_key')
  return buf
}

export function secretBoxConfigured(): boolean {
  try { key(); return true } catch { return false }
}

export function sealSecret(plain: string, context: string): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv(ALGO, key(), iv)
  cipher.setAAD(Buffer.from(context, 'utf8'))
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return [VERSION, iv.toString('base64'), cipher.getAuthTag().toString('base64'), ct.toString('base64')].join(':')
}

export function openSecret(payload: string, context: string): string {
  const parts = payload.split(':')
  if (parts.length !== 4 || parts[0] !== VERSION) throw new SecretBoxError('Unsupported secret format', 'format')
  const [, ivB64, tagB64, ctB64] = parts
  try {
    const decipher = createDecipheriv(ALGO, key(), Buffer.from(ivB64, 'base64'))
    decipher.setAAD(Buffer.from(context, 'utf8'))
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8')
  } catch (error) {
    if (error instanceof SecretBoxError) throw error
    throw new SecretBoxError('Secret could not be opened', 'tampered')
  }
}
```

Чому AAD: ciphertext акаунта A не можна підставити акаунту B — GCM не відкриється.
Це закриває «копіпасту рядка в БД» як вектор.

---

## 3. D2 — зберігання

### 3.1 Схема
`prisma/schema.prisma`, `model TerminalCredential`:

```prisma
  passwordHash       String
  /** Reversible copy for "show password" — sealed with TERMINAL_SECRET_KEY (AES-256-GCM). */
  passwordCipher     String?
  passwordKeyVersion Int     @default(1)
```

### 3.2 Міграція
`prisma/sql/terminal-password-cipher.sql`:

```sql
ALTER TABLE "TerminalCredential" ADD COLUMN IF NOT EXISTS "passwordCipher" TEXT;
ALTER TABLE "TerminalCredential" ADD COLUMN IF NOT EXISTS "passwordKeyVersion" INTEGER NOT NULL DEFAULT 1;
```

Зареєструвати **в обох маніфестах** (це вже одного разу коштувало нам зламаної комісії
в проді):

- `scripts/production-migration-executor.ts` — наступний `pos` (21) з postcondition
  «колонка `passwordCipher` існує»;
- `scripts/bootstrap-production.cjs` — `ALLOWED_SQL_FILES`;
- `scripts/production-migration-executor.test.ts` — очікувана кількість файлів +1.

Ніякого `db push`.

### 3.3 Запис
`lib/trader/terminal-password-repo.ts` — **дві** точки запису, обидві мають отримати cipher:

1. `ensureTerminalCredential()` — `create({ data: { accountId, passwordHash, passwordCipher, passwordKeyVersion: 1, failedAttempts: 0 } })`.
2. `rotateTerminalCredential()` — те саме у `create` і `update`.

**Критично:** шифрування не має ламати провіжн. Якщо ключа немає або `sealSecret`
упав — писати `passwordCipher: null`, залогувати **код** помилки (не пароль, не ключ)
і створити креденшели далі. Оплачений акаунт не може зависнути через відсутній env.

```ts
function sealOrNull(password: string, accountId: string): string | null {
  try {
    return sealSecret(password, accountId)
  } catch (error) {
    const code = error instanceof SecretBoxError ? error.code : 'unknown'
    console.error('[terminal-password] cipher not stored', { accountId, code })
    return null
  }
}
```

### 3.4 Читання
Нова функція в тому ж репо:

```ts
export type TerminalPasswordReveal =
  | { available: true; password: string }
  | { available: false; reason: 'legacy' | 'not_configured' | 'unreadable' }

export async function revealTerminalPassword(accountId: string): Promise<TerminalPasswordReveal>
```

- немає рядка або `passwordCipher == null` → `legacy`;
- `!secretBoxConfigured()` → `not_configured` (не намагатись відкривати);
- `SecretBoxError` → `unreadable` + `console.error` з кодом.

---

## 4. D3 — API і UI

### 4.1 `GET /api/accounts/[id]/terminal-password`
Файл уже існує, там **тільки `POST`** (ротація) — додати `GET`, `POST` не ламати.

- `authorizeAccount(id)` — той самий гвард, що в `POST`; без нього 403;
- rate limit `isRateLimited('tpwd-read:' + id, 20, 60 * MINUTE)` → 429;
- заголовок `Cache-Control: no-store`;
- тіло: `{ available: true, password }` або `{ available: false, reason }` — **ніколи 404**
  для легасі, інакше UI не відрізнить «немає пароля» від «немає акаунта»;
- у лог — тільки `{ accountId, reason }`.

### 4.2 `components/dashboard/accounts-view.tsx` → `CredentialsModal`
Зараз у списку рядків немає пароля взагалі. Додати рядок **Terminal password**:

- стан `idle` → `••••••••` + кнопка **Show**;
- клік → `GET`, далі `CopyValue` з отриманим значенням (компонент уже є,
  `components/ui/copy-value.tsx`);
- `legacy` / `not_configured` / `unreadable` → «Not stored» + кнопка **Rotate & email**,
  яка викликає наявний `POST` і показує «Password emailed» (пароль у відповідь не
  приходить — так задумано, `POST` його не повертає);
- **не** робити `GET` при відкритті модалки: зайвий decrypt і шум в аудиті на кожен клік.

Текст для легасі-стану (щоб трейдер не думав, що це баг):
> This account was created before password storage. Rotate it to get a new one by email.

### 4.3 Листи — без змін
`copyChip()` у `lib/email/pft-email.ts` і `copyable` у `buildCredentialsEmail` уже
виключають пароль. Це має лишитись так: пароль у фрагменті URL = пароль у історії
браузера й у пересланому листі.

---

## 5. D4 — тести

`scripts/secret-box.test.ts` (без БД, `node --test`):

1. roundtrip: `openSecret(sealSecret('Abc123!', 'acc-1'), 'acc-1') === 'Abc123!'`;
2. інший context → `SecretBoxError('tampered')`;
3. зіпсований один байт ciphertext → `tampered`;
4. інший ключ (перемкнути env у тесті) → `tampered`;
5. немає ключа → `missing_key`; ключ не 32 байти → `invalid_key`;
6. сміття замість payload → `format`;
7. два `sealSecret` одного рядка дають різні ciphertext-и (IV випадковий).

`scripts/terminal-password-reveal.test.ts`:

1. `ensureTerminalCredential` пише непорожній `passwordCipher`, а `verifyTerminalPassword`
   з тим самим паролем повертає `ok` (хеш не зламано);
2. `rotateTerminalCredential` перезаписує cipher, старий пароль більше не проходить;
3. без ключа створення креденшелів **не падає**, `passwordCipher === null`;
4. `revealTerminalPassword` на легасі → `legacy`, без ключа → `not_configured`.

Роут-контракт (якщо є зразок у `scripts/*-route.test.ts`): чужий акаунт → 403,
свій → 200 і `no-store`.

---

## 6. Що НЕ робити

- Не повертати пароль у списку акаунтів (`/api/accounts`) — тільки окремим `GET`.
- Не класти ключ у `.env.example` значенням, у `docs/`, у тест-фікстури.
- Не робити `passwordCipher` NOT NULL — легасі-рядки цього не переживуть.
- Не «виправляти» легасі бекфілом: відкритого пароля не існує, тільки rotate.
- Не чіпати `POST`-контракт: він і далі віддає `{ emailed: true }` без пароля.

---

## 7. Три знахідки ревʼю (окремі коміти, не змішувати з D)

### 7.1 Промокод обходиться гостем — гроші
**Де:** `app/api/checkout/route.ts`, виклик `validatePromo(..., { userId: traderSession?.sub })`.

**Що не так:** для незалогіненого покупця `userId` = `undefined`, і перевірка
`priorUserRedemptions >= perUserLimit` пропускається. При цьому замовлення все одно
привʼязується до користувача за email (`persistPendingOrder`). Отже код із
`perUserLimit = 1` можна застосувати повторно, просто купуючи без логіна.

**Фікс:** до валідації визначити покупця:

```ts
const buyerId =
  traderSession?.sub ??
  (await prisma.user.findFirst({
    where: { email: { equals: traderEmail, mode: 'insensitive' } },
    select: { id: true },
  }))?.id
```

і передати `userId: buyerId`. Для нового email `buyerId` буде `undefined` — це
коректно, попередніх редемпшнів немає.

**Тест:** `perUserLimit=1`, `userId` не передано, але `priorUserRedemptions=1` для
знайденого email → `PER_USER`.

### 7.2 Статистика «скільки купили» рахує неоплачені інвойси
**Де:** `app/api/admin/promo-codes/route.ts`, `prisma.order.findMany({ where: { promoCodeId: { in: ... } } })`.

**Що не так:** немає фільтра за статусом, тому `revenue` включає `PENDING`, `FAILED`,
`EXPIRED`, `CANCELLED`. Власник просив саме «скільки раз дійсно купили» — зараз
цифра завищена на всі кинуті чекаути.

**Фікс:** `where: { promoCodeId: { in: ids }, status: 'PAID' }`. `totalDiscount` уже
коректний — редемпшн створюється лише на оплаті.

### 7.3 Прев'ю знижки рахує ціну не з того джерела
**Де:** `app/api/promo/preview/route.ts` — `canonicalPrice(...)`, тоді як
`app/api/checkout/route.ts` бере `prisma.challengePricing`.

**Що не так:** якщо БД і `PRICE_LIST` розійдуться (а вони вже розходились з
`ACCOUNT_TIERS`), покупець побачить одну знижку, а заплатить іншу.

**Фікс:** прев'ю читає той самий рядок `ChallengePricing`, що й чекаут; немає рядка →
`503`, як у чекауті. `canonicalPrice` лишити тільки як фолбек для reset.

### 7.4 Дрібне, але зламає тести на новому Node
`scripts/lib/mock-module.ts` передає `namedExports`. На Node 24 цю опцію видалили —
саме тому в тебе `test:unit` і `test:webhook-ipn` «падають». На Node 22.22.2
(поточна машина) весь `npm run test:unit` проходить, `test:webhook-ipn` — 14/14.
Тобто це не регресія від цих змін, а крихкий shim. Фікс: `try { namedExports } catch
(TypeError) { exports }` або вибір за мажором `process.versions.node`.

### 7.5 Міграція промокодів ще не в БД
`prisma/sql/promo-codes.sql` застосувати **тільки** через
`production-migration-executor` (у локальній БД колонок немає). Плюс звернути увагу:
у схемі `code String @unique`, а SQL створює `PromoCode_code_key` на `UPPER("code")`.
Prisma очікує унікальність на `code`. Щоб не ловити дрейф — створити **обидва** індекси:
`PromoCode_code_key` на `code` і `PromoCode_code_upper_key` на `UPPER(code)`.

---

## 8. Чекліст

- [ ] `TERMINAL_SECRET_KEY` у Vercel (Production + Preview) і `.env.local`; у git немає
- [ ] `secret-box.ts` + 7 тестів
- [ ] колонки + міграція в **обох** маніфестах + guard-тест
- [ ] `ensure`/`rotate` пишуть cipher; без ключа провіжн не падає
- [ ] `GET` з гвардом, rate limit, `no-store`, три стани
- [ ] модалка: Show → Copy, легасі → Rotate & email
- [ ] пароля немає ні в листах, ні в `/api/accounts`, ні в логах
- [ ] 7.1–7.3 окремими комітами з тестами
- [ ] `npx tsc --noEmit`, `npm run lint`, `npm run test:unit` зелені
