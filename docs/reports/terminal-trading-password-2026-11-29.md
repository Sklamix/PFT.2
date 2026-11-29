# Trading password — звіт

Дата: 2026-11-29 · Репозиторій: `C:/Users/User/Documents/Типовий проєкт`

## Стан

| Пакет | Статус | Коміт |
|---|---|---|
| 1 — схема, генерація, репозиторій | DONE | `8faddec` |
| 2 — провіжн і лист | DONE | `f62471f` |
| 3 — логін | DONE | `ca740e7` |
| 4 — перевипуск і backfill | DONE (код) / BLOCKED (виконання) | `c7ea06c` |
| 5 — застосунок, документація, звіт | DONE | цей коміт |

## Що зроблено

- **1.** Адитивна міграція `prisma/sql/terminal-credentials.sql` (CREATE TABLE IF NOT EXISTS), модель `TerminalCredential` у схемі + зв’язок із `TradingAccount`, додано в `ALLOWED_SQL_FILES`. Генератор 10-символьного пароля (алфавіт без `0 O 1 l I`, `randomBytes` + rejection sampling), обгортки над `hashPassword`/`verifyPassword`, чиста логіка lockout (5 спроб / 15 хв), репозиторій `ensure`/`rotate`/`verify`/`has`. У відкритому вигляді пароль повертається тільки з `ensure`/`rotate`.
- **2.** Пароль створюється у вебхуці **після** провіжну, ідемпотентно (`null` при повторі). Лист містить рядок `Trading password` один раз і пояснення, що це не пароль акаунта; для standby — окремий рядок.
- **3.** `terminal-login` спершу перевіряє торговий пароль; `locked` → 429; `ok` → сесія; `missing` → legacy-фолбек через `authenticateTrader`; `invalid` → єдиний 401. Rate limit і формат успішної відповіді не змінено.
- **4.** `POST /api/accounts/[id]/terminal-password` ( гард власника, 1/10 хв + 5/24 год, ротація, лист, 502 при помилці пошти, пароль ніколи в JSON). У модалці «Trading credentials» — двоетапна кнопка перевипуску без `window.confirm`. `scripts/backfill-terminal-passwords.ts`: dry-run за замовчуванням, `--send`, `--account`, `--limit`, `--no-email` із попередженням.
- **5.** Підказка на екрані входу, §7.4 специфікації, 3 нові пункти QA.

## Перевірки

- `npx tsc --noEmit`: тільки **чужа** помилка `scripts/ai-coaching.test.ts:87` (не чіпав). Нові помилок немає.
- `npx eslint` на всіх змінених файлах: 0 нових попереджень. У `components/dashboard/accounts-view.tsx:661` є **наявне ще до змін** попередження `react-hooks/set-state-in-effect` (перевірено через `git show HEAD:`).
- `scripts/terminal-password.test.ts`: **9/9 passed**.
- `scripts/terminal-login.test.ts`: **12/12 passed** (нові: trading password → 200, пароль акаунта при наявному записі → 401, locked → 429).
- `npm run test:security`: **7/7 passed**, schema-parity зелений.
- `grep` по новому коді: відкритого пароля в `console.*`, `AuditLog`, `recordActivity`, URL і JSON-відповідях немає. Єдиний вивід у консоль — `--no-email` у backfill із попередженням.
- **curl на проді не виконувався**: немає прод-сесії/доступу й локальної БД зі створеною таблицею. Перевірено лише мокованими тестами.
- `npm run test:webhook-ipn`: падає ще до перевірок через `ERR_INVALID_ARG_VALUE` у спільному `scripts/lib/mock-module.ts` на Node 24 (наявна проблема, не наслідок цих змін).

## Backfill (dry-run)

| displayId | mt5Login | сервер | статус |
|---|---|---|---|
| — | — | — | BLOCKED |

`node --env-file=.env.local --import tsx scripts/backfill-terminal-passwords.ts` завершився з `P2021: The table public.TerminalCredential does not exist in the current database`. Міграція в production застосовується bootstrap-ом (файл додано в allowlist); у поточному середовищі міграції не запускались і листи не надсилались. Після застосування міграції dry-run треба повторити до будь-якого `--send`.

## Розбіжності й ризики

- Для двох вікон перевипуску використано два ключі: `tpwd:<accountId>` (1/10 хв) і `tpwd-day:<accountId>` (5/24 год). Один ключ не може тримати два різні fixed-window лічильники в наявному store.
- Резолвер повертає `userId`/`email`, але не `name`/`tokenVersion`; для сесії з торговим паролем логін робить додатковий `prisma.user.findUnique`. Контракт `resolveAccountByLogin` не змінено.
- Помилка пошти після ротації повертає 502, але пароль уже змінено (передбачено промптом): трейдер без доступу до пошти не зможе увійти до повторного перевипуску.
- `sendTradingPasswordEmail` використовує стабільний `idempotencyKey` на акаунт; повторний лист протягом вікна дедуплікації провайдера може бути пригнічений. Ротація обмежена 1/10 хв, тому ризик низький.
- Рядок теми листа побудовано з картки `19-account-ready`, тому виглядає як «Your Trading password account is ready — …». Зміна вимагала б нового шаблону (поза списком файлів).
- Legacy-фолбек означає, що для старих акаунтів пароль PFT далі працює; вимкнення можливе лише після backfill.
- Блокування рахується на акаунт, не на IP; загальний IP-лімітер логіна лишається додатковим захистом.
- Перед деплоєм критично застосувати `terminal-credentials.sql` — інакше логін і вебхук впадуть із `P2021`.
