# Звіт: пакет D + знахідки ревʼю

## 1. Рішення власника й ключ

Обрано **A + легасі-фолбек**. Ключ `TERMINAL_SECRET_KEY` на момент роботи відсутній
і в поточному процесі, і в `.env.local`. Згідно зі стоп-умовою ТЗ ключ **не генерувався**,
дефолт не підставлявся, значення нікуди не записане (ні в `.env.example`, ні в docs,
ні в тести). У `.env.example` додано лише порожнє імʼя змінної з коментарем.

Код працює fail-closed: без ключа створення креденшелів не падає, `passwordCipher = null`,
у лозі — тільки код помилки. Власник має покласти 32 байти base64 у Vercel
(Production і Preview окремими значеннями) та `.env.local`.

## 2. Коміти

| Коміт | Що |
|---|---|
| `15f9352` | Пакет D: `lib/crypto/secret-box.ts`, колонки + міграція в обох маніфестах, cipher при ensure/rotate, `revealTerminalPassword`, `GET /api/accounts/[id]/terminal-password`, модалка Show/Copy/Not stored/Rotate & email, 7+4 тести |
| `b0ce5a0` | 7.1 — покупець-goст резолвиться за email до перевірки `perUserLimit` |
| `e32e52e` | 7.2 — статистика рахує тільки `PAID` |
| `70243e3` | 7.3 — прев'ю бере ціну з того самого рядка `ChallengePricing`, що й чекаут; немає рядка → 503 |
| `a752a9e` | 7.4 — shim mock-модуля підтримує обидва API Node |
| `a51758d` | 7.5 — обидва індекси унікальності коду в SQL |

## 3. Три стани в UI

| Стан | Що бачить трейдер |
|---|---|
| `passwordCipher` є | «Show» → `GET` → моноширинне значення + `CopyValue` із фідбеком «Copied» |
| легасі / unreadable | «Not stored» + текст «This account was created before password storage. Rotate it to get a new one by email.» + «Rotate & email» (існуючий POST) |
| ключа немає | `not_configured` → той самий легасі-шлях, без падіння |

`GET` не викликається при відкритті модалки — тільки по кнопці. Відповідь має
`Cache-Control: no-store`, гвард `authorizeAccount`, rate limit `tpwd-read:<id>` 20/хв.
Пароль не потрапляє в листи, `/api/accounts`, логи чи `rawPayload`; POST і надалі
повертає лише `{ emailed: true }`.

## 4. Перевірки

- `npx tsc --noEmit` — чисто
- `npm run lint` — **0 errors**, 86 warnings
- `npx next build` — зелений
- `npm run test:unit` — **exit 0**, весь ланцюжок проходить, включно з `test:webhook-ipn` (14/14) після виправлення 7.4
- `npm run test:secret-box` — 7/7 (roundtrip, AAD, підміна байта, інший ключ, missing/invalid key, format, випадковий IV)
- `npm run test:terminal-password-reveal` — 4/4 (hash не зламано, ротація, відсутній ключ, legacy/not_configured)
- `npm run test:production-migrations` — 26/26
- `npm run test:promo-review` — 4/4
- `npm run test:promo-codes` — 5/5

`npm run build` у фінальному запуску знову вперся в Windows `EPERM` на
`query_engine-windows.dll.node` через паралельний dev-сервер іншого воркера;
власне Next.js-збірка (`npx next build`) green.

## 5. Що лишилось поза кодом

1. Покласти `TERMINAL_SECRET_KEY` у Vercel Production + Preview та `.env.local` — **без цього новостворені паролі матимуть `passwordCipher = null`** і показуватимуть легасі-шлях.
2. Застосувати `prisma/sql/terminal-password-cipher.sql` і `prisma/sql/promo-codes.sql`
   через `production-migration-executor` (ніколи `db push`).
3. Політика ротації ключа: після зміни ключа старі ciphertext-и стають нечитабельними
   (`unreadable`) і трейдер робить rotate — окремого re-encrypt скрипта немає, це прийнято.
4. Візуальний скрін модалки не знято: `/dashboard/accounts` під авторизацією, демо-логіна
   в оточенні немає. Стани перевірені юніт-тестами репо/SECBOX та контрактом роута.
