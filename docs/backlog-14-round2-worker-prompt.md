# Беклог №2 — 14 правок. Технічне завдання для воркера

> Репозиторій: PFT Terminal (Next.js App Router + Prisma/PostgreSQL).
> Це друга партія правок. Перша (`docs/backlog-14-worker-prompt.md`) вже в `main`.
> Працюй **пакетами**, по одному коміту на пакет. Не змішуй пакети в одному коміті.

---

## 0. Жорсткі правила (порушення = відхилений PR)

1. **Ніяких `prisma db push`.** Схема змінюється тільки SQL-файлом у `prisma/sql/`, який
   додається у дві точки: `PRODUCTION_MIGRATIONS` у `scripts/production-migration-executor.ts`
   **і** `ALLOWED_SQL_FILES` у `scripts/bootstrap-production.cjs`. Ми вже мали інцидент, коли
   міграція існувала, але не була в маніфесті — комісія в проді мовчки лишилась зламаною.
2. **Fail-closed.** Якщо даних немає або перевірка не пройшла — краще відмовити/сховати,
   ніж показати вигадане число.
3. **Не вигадуй цифри.** Ніяких «приблизно $2.9M виплачено». Тільки факти з БД або
   з `lib/challenges.ts`.
4. **Не змінюй сам сертифікат.** Пункт 7 — це тільки сторінка навколо нього.
   `lib/certificates/render.ts` і `renderCertificateSvg` не чіпаємо взагалі.
5. **Кожна правка — з перевіркою очима.** Після кожного пакета запускай `npm run build`
   і дивись сторінку в браузері на 1280 і 1920. Скріншот або відео — у звіт.
6. Тести: `node --test` через існуючі `npm run test:*`. Нові тести — у `scripts/*.test.ts`,
   реєструй у `test:unit`, якщо додаєш новий файл.

### Обов'язковий крок 0 (перед будь-яким кодом)

Зафіксуй поточний стан, щоб потім довести, що саме ти полагодив:

```bash
git log --oneline -5
npx tsc --noEmit          # має бути 0 помилок; якщо є — запиши список, не «лікуй» чужі
npm run build
```

Відомі **чужі** падіння, які не є твоєю провиною і які не треба виправляти:
`scripts/deployment-hardening-196a.test.ts` (очікує `build: "next build"`, а в HEAD
`prisma generate && next build`) і 4 дрейфи fake-client у
`scripts/production-migration-executor.test.ts`. Не чіпай їх — просто зафіксуй у звіті.

---

## Пакет A — Копіювання значень (п. 1)

### Симптом
У листах, де є код підтвердження або дані акаунта, значення треба виділяти мишею й
копіювати вручну. Потрібна кнопка копіювання збоку від значення.

### Де
- `lib/email/pft-email.ts:97-99` — блок `codeHtml` (той самий `<table>` з шістьма цифрами).
- `lib/email/pft-email.ts:37-46` — `emailRows()` (рядки «label → value»).
- `lib/email/cards.ts:228-242` — `buildEmailCard()`, проксі опцій.
- `lib/email/account-credentials.ts:30-52` — рядки креденшелів, включно з
  `Trading password`.
- `components/dashboard/accounts-view.tsx:231-270` — модалка Trading credentials
  (там копіювання вже є, але без фідбеку).

### Головне обмеження, яке визначає рішення
**У HTML-листі немає JavaScript.** Gmail, Outlook і Apple Mail вирізають `<script>`,
`onclick` і `navigator.clipboard`. Тому «кнопка, яка копіює» всередині листа фізично
неможлива. Робимо два шари:

**Шар 1 — лист.** Значення стає посиланням на службову сторінку, яка копіює вміст
у буфер і одразу показує «Copied».

```
https://<app>/copy#c=271673
```

Вимоги до `/copy`:
- `app/copy/page.tsx` — **серверний** компонент: тільки `export const metadata`
  з `robots: { index: false }` і рендер клієнтського `<CopyClient />`
  (`app/copy/copy-client.tsx`, `'use client'`). Не став `export const dynamic`
  у файл із `'use client'` — Next.js його там не приймає;
- читає `location.hash`, декодує значення, викликає `navigator.clipboard.writeText`,
  фолбек — прихований `<textarea>` + `document.execCommand('copy')`;
- після копіювання: `history.replaceState(null, '', '/copy')` — значення не має
  лишатися в адресному рядку й в історії браузера;
- екран: логотип PFT, велике «Copied», саме значення моноширинним, кнопка «Close»;
- якщо hash порожній — «Nothing to copy».

**Значення передається у фрагменті (`#`), а не в query (`?`).** Фрагмент не
відправляється на сервер, не потрапляє в access-логи і в `Referer`. Це принципово.

**Шар 2 — застосунок.** Один компонент `components/ui/copy-value.tsx`:
```tsx
<CopyValue value="5176800440" label="Account login" />
```
- моноширинне значення + іконка `Copy` (`lucide-react`) справа, `size-3.5`;
- клік → `navigator.clipboard.writeText`, на 1.5 с іконка змінюється на `Check`
  і `aria-live="polite"` каже «Copied»;
- `aria-label={`Copy ${label}`}`, `type="button"`;
- без `useEffect`-таймерів, які не очищаються (инакше warning у консолі).

### Що саме змінити в листах
1. `pftEmailShell` отримує `code?: string` (вже є) і рендерить поруч із кодом
   пігулку «COPY» — `<a href="{appUrl()}/copy#c={code}">`, вертикально по центру,
   `border:1px solid rgba(accent,.45)`, `border-radius:999px`, `font-size:10px`,
   `letter-spacing:1px`, `padding:6px 12px`. Код лишається видимим — пігулка лише
   дублює дію.
2. `emailRows(rows, { copyable: string[] })` — для рядків, чий **label** є в списку,
   додає таку саму маленьку пігулку з посиланням `/copy#c=...`.
3. У `buildCredentialsEmail` (`lib/email/account-credentials.ts:30-38`) у
   `copyable` передаємо **тільки**: `Account ID`, `Account login`, `Server`.
   `Trading password` — **ніколи**: пароль у URL — це пароль у історії браузера
   й у логах проксі. Для пароля — окремий рядок нижче (див. п. 6).
4. Той самий механізм для карток 14/15/16 (`lib/email/cards.ts:108-123`) — там
   `code` уже передається, отже пігулка з'явиться автоматично.
5. `text/plain` версія листа не змінюється (там копіювання не потрібне).

### Критерій приймання
- Лист «Your PFT verification code»: код + пігулка COPY праворуч; клік відкриває
  `/copy`, значення вже в буфері, в адресному рядку після копіювання — `/copy`.
- Лист з креденшелами: пігулки біля Account ID / Login / Server; біля пароля — немає.
- Модалка Trading credentials: кожен рядок має робочу кнопку з фідбеком «Copied».
- `npm run test:email-transport` і `npm run test:email-sender` — зелені.

---

## Пакет B — Термінал: вибір позиції та ручний ввід SL/TP (п. 2, 3)

Це два різні баги з однієї області. Обидва відтворюються на живому терміналі з
однією відкритою позицією.

### B1. Клік по позиції на графіку не виділяє її в таблиці

**Причина.** `components/terminal/TradingChart.tsx`, `endDrag()` (рядки ~1040-1056):

```ts
if (!drag.moved || price === drag.level.price) {
  setDragPreview(null)
  return          // ← клік без перетягування виходить тут і НІКОЛИ не викликає selectLevel
}
```

`onPointerDown` на рівні (рядок ~1308) для інтерактивних рівнів завжди йде в
`startDrag`, а не в `selectLevel`. Тобто простий клік по лінії входу/SL/TP не робить
нічого — виділення лишається там, де було.

**Зміна.**
```ts
if (!drag.moved || price === drag.level.price) {
  setDragPreview(null)
  selectLevel(drag.level)   // клік без руху = вибір, а не «нічого»
  return
}
```
`selectLevel` уже ігнорує рівні без `position`, тому для pending-ордерів нічого не
зламається.

Додатково: `onPointerDownCapture` на `wrapperRef` (рядок ~1239) чистить виділення,
якщо клік не по `[data-chart-level]`. Перевір, що клік по **бейджу** рівня
(`<span>` всередині) не проходить повз — бейдж має `pointer-events-none`, тому
подія йде на батьківський `div` з `data-chart-level`. Це вже коректно, не ламай.

**Критерій.** Клік по лінії відкритої позиції на графіку → рядок у «Open positions»
підсвічується, у графіку ця позиція стає активною (лінія не muted), решта — muted.
Повторний клік по тому ж місцю не знімає виділення (зняття — клік по порожньому полю).

### B2. Фокус у полі SL/TP знімає виділення і закриває редагування

**Причина.** Два місця в `components/terminal/PositionsTable.tsx`:

1. `TableRow onClick` (рядок 269):
```tsx
onClick={() => selectPosition(selectedPositionId === position.id ? null : position.id)}
```
Клік по `<input>` спливає до рядка → оскільки позиція вже вибрана, виклик ставить
`selectedPositionId = null`.

2. Ефект (рядки 111-115):
```tsx
useEffect(() => {
  if (editingId === null || editingId === selectedPositionId) return
  setEditingId(null)
  setProtectionDraft(null)
}, [selectedPositionId, editingId, setProtectionDraft])
```
`editingId !== null`, а `selectedPositionId` став `null` → ефект скасовує редагування.
Саме тому «виділення зникає і ввести цифри неможливо».

**Зміна.**
- На `<input>` SL і TP додай `onPointerDown={(e) => e.stopPropagation()}` і
  `onClick={(e) => e.stopPropagation()}`. Це зупиняє toggle ще до рядка.
- `onClick` рядка зроби безпечним під час редагування:
```tsx
onClick={() => {
  if (editingId === position.id) return
  selectPosition(selectedPositionId === position.id ? null : position.id)
}}
```
- Ефект переписати так, щоб він реагував лише на **зміну на іншу** позицію:
```tsx
useEffect(() => {
  if (editingId === null) return
  if (selectedPositionId === null || selectedPositionId === editingId) return
  setEditingId(null)
  setProtectionDraft(null)
}, [selectedPositionId, editingId, setProtectionDraft])
```
  Тобто «виділення зникло» більше не є причиною скасувати редагування; скасовує
  тільки вибір **іншого** рядка.
- Клавіша `Escape` у полі вже має працювати як «скасувати»: додай
  `onKeyDown` з `event.key === 'Escape'` → `cancelEdit()`, `Enter` → `saveProtection`.

**Критерій.** Клік у поле SL → курсор у полі, рядок лишається виділеним, у графіку
видно preview-лінію; введення цифр не втрачається; `Enter` зберігає, `Escape` скасовує.
Можна відредагувати SL і TP по черзі без повторного натискання олівця.

---

## Пакет C — Таблиці й картки (п. 4, 5)

### C1. У «Trade history» час наїжджає на символ

**Причина.** `components/terminal/PositionsTable.tsx:390-392` — таблиця `table-fixed`,
колонка `Closed` має `w-[92px]`, а `formatStamp()` (рядок 531) віддає
`"30 Nov, 11:24"` — це ~13 символів моноширинного 12px ≈ 94px **плюс** горизонтальні
падінги клітинки. У `table-fixed` вміст не обрізається, він виходить за межі клітинки
й накладається на сусідню.

**Зміна.**
- `Closed` → `w-[112px]`, `whitespace-nowrap`.
- `Symbol` → `w-[84px]`, `whitespace-nowrap`.
- Усім клітинкам тіла історії додай `overflow-hidden` (саме `overflow-hidden`, не
  `truncate` — інакше обріжеться й P&L).
- `formatStamp` лишити як є, але в таблиці історії рендерити компактніше:
  `30 Nov · 11:24` (через `·` замість коми) — це економить 2-3px і читається краще.
  Якщо все одно тісно — дозволено `text-[11px]` **тільки** для колонки часу.
- Те саме перевір у вкладці «Open positions»: там `Time` без фіксованої ширини, але
  при вузькому контейнері поводиться так само — додай `whitespace-nowrap` і
  `min-w-[96px]`.

**Критерій.** На 1280 і 1920 жоден рядок історії не перекриває символ; довгі значення
`−$1.20` не обрізані; горизонтального скролу немає.

### C2. У «Trading Accounts» числа налазять одне на одного

**Причина.** `components/dashboard/accounts-view.tsx:466-472`:
```
'grid-cols-2 sm:grid-cols-4 xl:grid-cols-[repeat(4,minmax(0,1fr))_120px]'
```
`minmax(0,1fr)` дозволяє треку стиснутися **нижче** вмісту, а значення має
`text-[18px]` (`DENSITY.standard`) без `nowrap`/обрізання. `$199,940.00` — це
11 символів моноширинного 18px ≈ 119px у треку ~90px. Плюс `NET PNL` містить
`−$60.00 (0.03%)` в один рядок, що роздуває клітинку ще більше.

**Зміна.**
- Розбий рядок грошей і спарклайн:
  - `<div class="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">`
    — тобто на будь-якому екрані максимум 4 колонки, і кожна клітинка отримує
    щонайменше половину картки;
  - спарклайн винеси в окремий блок під грошима (`mt-3 flex justify-end`), а не
    п'ятою колонкою.
- Кожна клітинка: `min-w-0`, значення — `whitespace-nowrap tabular-nums` +
  `overflow-hidden text-ellipsis` (страховка на екстремальних сумах).
- `NET PNL`: відсоток перенеси на другий рядок (`block text-[11px]`), не в один
  рядок із сумою.
- Для `density === 'hero'` (широка картка на всю ширину) залиш 4 колонки + спарклайн
  праворуч, як зараз — там місця достатньо. Перевір обидва стани.
- Зменшуй шрифт **тільки якщо** після перерахунку сітки все ще тісно:
  `standard` → `text-[16px]`, `hero` → `text-[22px]`. Не роби `clamp()` навмання.

**Критерій.** На 1280: `$200,000.00`, `$199,940.00`, `$199,940.00`, `−$60.00` стоять
окремо, без перекриття, у два ряди по дві колонки або в чотири — але без накладання.
На 1920 — один ряд із чотирьох. Перевір картку з найдовшими числами
($200k, breached) і картку $10k.

---

## Пакет D — Пароль термінала в Trading credentials (п. 6)

### Симптом
У модалці Trading credentials немає пароля для входу в мобільний термінал. Текст
каже «trading password from your welcome email», тобто пароль є тільки в листі.
Трейдеру потрібен **пароль челенджу**, а не пароль акаунта сайту.

### Чому так
`prisma/schema.prisma:1596-1609` — `TerminalCredential` зберігає **тільки**
`passwordHash`. `lib/trader/terminal-password-repo.ts:8-12` прямо документує:
«The plaintext is returned only here (for the one-time email) and is never persisted».
Тобто показати пароль зараз неможливо фізично — його немає в БД.

### Рішення (одне з двох — обери і зафіксуй у PR-описі)

**Варіант A (рекомендований): оборотне шифрування.**
- Новий файл `lib/security/secret-box.ts`:
  - AES-256-GCM, ключ з `process.env.TERMINAL_SECRET_KEY` (32 байти, base64);
  - `seal(plain: string): string` → `v1.<iv>.<tag>.<ciphertext>` (base64url);
  - `open(payload: string): string | null` — `null` на будь-яку помилку, без throw;
  - якщо ключа немає — `seal` кидає `Error('TERMINAL_SECRET_KEY is not configured')`,
    а `open` повертає `null`. **Не вигадуй дефолтний ключ.**
- Міграція `prisma/sql/terminal-credential-sealed.sql`: `ALTER TABLE "TerminalCredential"
  ADD COLUMN IF NOT EXISTS "passwordSealed" TEXT;` + реєстрація в executor/bootstrap.
- `ensureTerminalCredential` і `rotateTerminalCredential` пишуть і `passwordHash`,
  і `passwordSealed`.
- Новий роут `GET /api/accounts/[id]/terminal-password` — **додай `export async function
  GET` у наявний файл** `app/api/accounts/[id]/terminal-password/route.ts` (там уже є
  `POST` для ротації; один route-файл спокійно експортує обидва методи, окремий файл
  створити неможливо):
  - `authorizeAccount(id)`, потім rate limit `tpwd-reveal:${id}` — 10/годину;
  - читає `passwordSealed`, `open()`;
  - якщо `null` (легасі-акаунт) → `{ available: false, reason: 'RESET_REQUIRED' }`,
    статус 200;
  - якщо ключа немає → 503 з `{ error: 'Reveal is not configured' }`;
  - **ніколи** не логує значення; `Cache-Control: no-store`.
- Модалка: рядок `Trading password` з `CopyValue`, кнопка «Show» (за замовчуванням
  `••••••••`), і якщо `available: false` — текст «This password was issued before
  secure storage. Reset it to see the new one» + наявна кнопка Reset.
- Прибрати з модалки фразу «we never store or display it» — вона стане неправдою.

**Варіант B (якщо ключа немає і власник не готовий його заводити): не зберігати.**
Тоді в модалці замість пароля — блок «Terminal password» з двома діями:
«Send to my email» (існуючий POST) і «Reset & show once» (ротація + показ у відповіді
один раз). Це гірший UX, але без ризику зберігання секрету.

> **Стоп-умова:** якщо обираєш A, а `TERMINAL_SECRET_KEY` немає ні в `.env.local`,
> ні в прод-налаштуваннях — **зупинись і спитай власника**. Не генеруй ключ у коді
> й не коміть його.

### Критерій
- Модалка показує пароль челенджу (або коректний стан «RESET_REQUIRED»), копіювання
  працює, пароль не з'являється ні в HTML до розкриття, ні в мережевому логу
  до натискання Show.
- Ротація пароля і далі відправляє лист і робить старий пароль недійсним.
- Новий тест `scripts/terminal-secret-box.test.ts`: `open(seal(x)) === x`; підміна
  байта в ciphertext → `null`; без ключа → `seal` кидає.

---

## Пакет E — Сторінка сертифіката (п. 7)

### Що є зараз
`app/verify/[publicId]/page.tsx` — темна сторінка з радіальним градієнтом, зірочками
(`cosmic-stars`), SVG-сертифікатом по центру і зеленою кнопкою, що веде на
`/auth/login` (рядок 73). Виглядає як «сторінка перевірки», а не як «подія».

### Що треба
Космічна сцена: планета, орбіти, глибина. Сертифікат — герой кадру.
**Сам SVG не чіпаємо** (`lib/certificates/render.ts` — заборонено).

### Композиція (зверху вниз, усе по центру)
1. **Логотип** — знак PFT (уже є в `Shell`, рядки 88-93) + `PROFESSIONAL FUNDED TRADER`
   розрідженим uppercase. Лишити.
2. **Пігулка статусу** — `OFFICIALLY VERIFIED`, зелена, з `ShieldCheck`.
   Лишити, але збільшити вертикальний відступ до 20px.
3. **Підпис** — `Funded trader · <ім'я>` (зараз є, рядок 59-61). `text-sm`,
   `text-slate-400`, ім'я — моноширинним.
4. **Сертифікат** — `<div class="certificate-svg w-full">`, `max-width: 760px`,
   `border-radius: 14px`, `overflow: hidden`, тінь
   `0 40px 120px -40px rgba(0,0,0,.9)` + тонкий світлий контур
   `ring-1 ring-white/10`. Навколо — м'яке світіння
   `radial-gradient(closest-side, rgba(59,130,246,.18), transparent 70%)`.
5. **Мета-рядок** — `Issued 29 Oct 2026` · `Certificate ID PFT-…`, моно 11-12px,
   `text-slate-500`, розділювач `·`. Лишити.
6. **CTA** — зелена кнопка на всю ширину контейнера (max 420px):
   - текст **не змінюй**: `Want to achieve the same? Create Your Account`;
   - **`href="/"`** замість `/auth/login` — це вимога власника: спершу головна,
     а не одразу реєстрація;
   - `bg-emerald-500`, `text-emerald-950`, `rounded-xl`, `h-12`,
     `shadow-[0_0_40px_-12px_rgba(16,185,129,.8)]`, hover `bg-emerald-400`;
   - `aria-label` не потрібен, текст уже описовий.

### Фон (тільки CSS, без картинок)
- База: `linear-gradient(180deg,#05080F 0%,#071021 45%,#04070E 100%)`.
- **Планета** — велике коло, що виходить за лівий нижній кут (як у референсі):
  `position:absolute; left:-22%; bottom:-38%; width:min(1100px,120vw); aspect-ratio:1;
  border-radius:50%` з `radial-gradient` від темного центру до яскравого лімба
  (`#07101E 0 58%, #0E2138 68%, #2A6394 76%, #7FC4F5 79%, transparent 82%)`
  і `box-shadow: 0 0 220px 60px rgba(70,140,220,.20)`.
- **Атмосферне світіння** — другий шар того ж кола з `filter: blur(28px)`,
  `opacity:.45`, щоб лімб не був «намальованим».
- **Орбіти** — 2-3 тонкі еліпси (`border:1px solid rgba(120,170,230,.10)`,
  `border-radius:50%`, поворот `-18deg`/`12deg`), що перетинають кадр.
  Вони не мають проходити під текстом кнопки — `z-index` нижче контенту.
- **Зорі** — наявний `cosmic-stars` + 2-3 `radial-gradient` крапки, `opacity:.5`.
- Усе це в `aria-hidden="true"`, `pointer-events-none`, `overflow-hidden` на `<main>`,
  щоб не з'явився горизонтальний скрол.

### Технічні вимоги
- Ніяких нових залежностей і ніяких растрових картинок — тільки CSS.
- `min-h-dvh`, контент по центру; на мобільному планета обрізається, сертифікат
  масштабується (`w-full`), CTA — на всю ширину з `px-4`.
- Немає layout shift: фон — `absolute`, не впливає на потік.
- Сторінка лишається `dynamic = 'force-dynamic'` (дані з БД), `robots: noindex`.
- Стани `not found` і `REVOKED` (рядки 19-43) мають виглядати в тій самій сцені —
  просто без сертифіката й без зеленої кнопки (для REVOKED — сіра/червона пігулка).

### Критерій
- Візуально: планета знизу-зліва, орбіти, сертифікат у центрі з тінню, зелена
  кнопка під ним; на 1440 і на 390 (мобільний) нічого не наїжджає і не скролиться
  горизонтально.
- Кнопка веде на `/`, а не на `/auth/login`.
- `lib/certificates/render.ts` — `git diff` порожній.
- `npm run test:certificates` — зелений.

---

## Пакет F — Оплата: вибір крипти (п. 8)

### Симптом
У кроці оплати три чипи (USDT / BTC / ETH) виглядають як вибір, але не натискаються.
Плюс підпис каже «Crypto (Cryptomus)», хоча провайдер — NOWPayments.

### Причина
1. `components/checkout-modal.tsx:463-478` — чипи це `<li>` без `onClick`, без
   `role`, без стану. Декорація.
2. `lib/payments/nowpayments-invoice.ts:41` — `pay_currency: PAY_CURRENCY`
   (`'usdttrc20'`) захардкожено, тому інвойс завжди створюється на USDT TRC20.
3. `lib/payments/nowpayments.ts:42` — **друга копія** того ж клієнта, з тим самим
   хардкодом; її використовує `app/api/accounts/[id]/reset/checkout/route.ts`.
4. `components/checkout-modal.tsx:454` — бренд «Cryptomus» (невірно).

### Що зробити
1. **Прибрати дублювання.** Один модуль `lib/payments/nowpayments-invoice.ts`
   експортує `createNowPaymentsInvoice` з параметром `payCurrency?: string`.
   `lib/payments/nowpayments.ts` видалити, а `reset/checkout/route.ts` перевести
   на новий модуль. Стару поведінку (USDT TRC20) зберегти як дефолт.
2. **Дозволити вибір.** Якщо `payCurrency` не передано — **не надсилати поле
   `pay_currency` взагалі**: тоді хостед-сторінка NOWPayments сама дає покупцю
   вибрати будь-яку валюту, увімкнену в мерчант-акаунті. Це ключова деталь:
   `pay_currency` у запиті = жорстке блокування вибору.
3. **Вайтлист.** Додай `GET /api/payments/currencies` (server-side, кеш 10 хв),
   який викликає `https://api.nowpayments.io/v1/currencies?fixed_rate=true` з
   `x-api-key` і повертає **перетин** з нашим списком:
   `usdttrc20, usdterc20, usdtton, btc, eth, ltc, trx, sol, usdc`.
   Якщо NOWPayments не відповів — повертаємо тільки `usdttrc20` (fail-closed,
   оплата не ламається).
   Перед реалізацією зроби один тестовий інвойс **без** `pay_currency` і переконайся,
   що сторінка провайдера справді дає вибір валюти. Якщо ні — не вигадуй обхід,
   а зафіксуй у звіті й лиши фіксований USDT TRC20 з коректним підписом.
4. **UI.** Чипи стають `role="radio"` у `role="radiogroup"`, `aria-checked`,
   `tabIndex`, керування стрілками; вибір зберігається в стані й іде в
   `POST /api/checkout` як `payCurrency`. Додай пункт «Any currency» (значення
   `null`) — це дефолт, бо саме він дає покупцю максимум свободи на сторінці
   провайдера.
5. **Бренд.** `Crypto (Cryptomus)` → `Crypto (NOWPayments)`. Також
   `lib/dashboard/billing.ts:33` мапить провайдера `cryptomus` → «Cryptomus · Crypto»;
   лиши сумісність для старих ордерів, але для `nowpayments` має бути
   «NOWPayments · Crypto».
6. **Валідація на сервері.** `app/api/checkout/route.ts:61` приймає `payCurrency`:
   перевір за вайтлистом, інакше 400. Значення писати в `rawPayload.payCurrency`
   (зараз там константа `PAY_CURRENCY`, рядок 368) і в лог ордера.

### Критерій
- Вибір «BTC» → інвойс відкривається з BTC; вибір «Any currency» → на сторінці
  NOWPayments доступний вибір валюти.
- Невідома валюта в тілі запиту → 400, інвойс не створюється.
- Якщо NOWPayments недоступний — сторінка показує тільки USDT TRC20, без падіння.
- `npm run test:payments` і `npm run test:webhook-ipn` — зелені.

---

## Пакет G — Промокоди в адмінці (п. 9)

### Симптом
Поле «Promo code» існує, текст обіцяє «Codes are applied on the invoice if active»,
але код ніде не перевіряється. В адмінці немає керування кодами.

### Причина
`app/api/checkout/route.ts:211` читає `promoCode`, `:251` передає його в
`persistPendingOrder`, а той (`:368`) кладе **тільки** в `rawPayload.promoCode`.
Жодної валідації, жодної знижки, жодної таблиці. Сума інвойсу завжди повна.

### Модель даних (новий файл `prisma/sql/promo-codes.sql`)

```sql
CREATE TABLE IF NOT EXISTS "PromoCode" (
  "id"             TEXT PRIMARY KEY,
  "code"           TEXT NOT NULL,
  "kind"           TEXT NOT NULL,              -- 'PERCENT' | 'FIXED'
  "value"          DECIMAL(12,2) NOT NULL,     -- 1..100 для PERCENT, USD для FIXED
  "maxRedemptions" INTEGER,                    -- NULL = без ліміту
  "redeemedCount"  INTEGER NOT NULL DEFAULT 0,
  "perUserLimit"   INTEGER NOT NULL DEFAULT 1,
  "accountSizes"   INTEGER[] NOT NULL DEFAULT '{}',   -- пусто = всі
  "challengeTypes" TEXT[]    NOT NULL DEFAULT '{}',   -- '1-STEP' | '2-STEP'
  "dailyLossTypes" INTEGER[] NOT NULL DEFAULT '{}',   -- 3 | 5
  "startsAt"       TIMESTAMP(3),
  "endsAt"         TIMESTAMP(3),
  "active"         BOOLEAN NOT NULL DEFAULT true,
  "archivedAt"     TIMESTAMP(3),
  "createdById"    TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "PromoCode_code_key" ON "PromoCode" (UPPER("code"));

CREATE TABLE IF NOT EXISTS "PromoRedemption" (
  "id"        TEXT PRIMARY KEY,
  "promoId"   TEXT NOT NULL REFERENCES "PromoCode"("id") ON DELETE RESTRICT,
  "orderId"   TEXT NOT NULL UNIQUE REFERENCES "Order"("id") ON DELETE CASCADE,
  "userId"    TEXT NOT NULL,
  "amountOff" DECIMAL(12,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "PromoRedemption_promoId_idx" ON "PromoRedemption" ("promoId");
CREATE INDEX IF NOT EXISTS "PromoRedemption_userId_idx" ON "PromoRedemption" ("userId");

-- Знижка на самому замовленні (сума в Order.amount уже буде зі знижкою)
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "promoCodeId" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;
```

Обов'язково:
- додати `PromoCode`/`PromoRedemption` у `prisma/schema.prisma` (щоб Prisma-клієнт
  їх знав) — але **не** через `db push`;
- додати файл у `PRODUCTION_MIGRATIONS` (після `promo-offer-image.sql`, поз. 23)
  з постумовами `tableExists('PromoCode')`, `tableExists('PromoRedemption')`,
  `indexExists('PromoCode_code_key')`, `indexExists('PromoRedemption_orderId_key')`;
- додати в `ALLOWED_SQL_FILES` у `scripts/bootstrap-production.cjs`.

### Логіка застосування (server-side, ніколи з клієнта)
`lib/promo/validate.ts`:
```ts
type PromoContext = { accountSize: number; challengeType: '1-STEP'|'2-STEP'; dailyLossType: 3|5; userId?: string }
type PromoResult =
  | { ok: true; promoId: string; code: string; amountOff: number; totalAfter: number }
  | { ok: false; reason: 'NOT_FOUND'|'INACTIVE'|'EXPIRED'|'EXHAUSTED'|'PER_USER'|'SCOPE'|'MIN_TOTAL' }
```
Правила:
- нормалізація `code.trim().toUpperCase()`;
- перевірки в порядку: існує → `active` і не `archivedAt` → вікно дат →
  `redeemedCount < maxRedemptions` → scope (порожній масив = «всі») →
  per-user (`PromoRedemption` count для `userId`);
- `amountOff` = `PERCENT` → `round(total * value / 100)`, `FIXED` → `min(value, total)`;
- **ніколи** не дозволяти `totalAfter < 1` (мінімум $1, щоб не було безкоштовних
  замовлень і ділення на нуль у провайдера) → `MIN_TOTAL`;
- знижка рахується від **повної** суми (base + frozen backup), а не від base.

`app/api/checkout/route.ts`:
- до створення інвойсу викликати `validatePromo` з реальними параметрами плану;
- якщо `ok` — `amount = totalAfter`, передати `amount` в інвойс;
- писати `Order.promoCodeId`, `Order.discountAmount` (нова колонка, той самий SQL),
  `rawPayload.promoCode` лишити для сумісності;
- якщо код невалідний — **не** мовчки ігнорувати: 400 з `reason`, щоб UI показав
  «This code has expired» / «Not valid for this account size».

`app/api/webhooks/payment-success/route.ts`:
- у тій самій транзакції, що й провіжн, створити `PromoRedemption` (unique по
  `orderId` = ідемпотентність) і `increment redeemedCount`. Повторний вебхук не має
  рахувати двічі.

Публічний превʼю-роут `POST /api/promo/preview` — тільки код + план, повертає
`{ amountOff, totalAfter }` або `reason`, з rate limit 20/хв на IP. Нічого не пише в БД.

### Адмінка
- `components/admin/admin-desk.tsx:63` — новий пункт `{ id: 'promo-codes', label: 'Promo codes' }`,
  рендер `section === 'promo-codes' ? <PromoCodesManagement /> : null`.
- `components/admin/promo-codes-management.tsx` — **список**, не форма-на-один-код:
  - таблиця: Code · Type (Percent/Fixed) · Value · Used/Limit · Scope · Window ·
    Status · дії (Deactivate / Archive / Duplicate);
  - «Archive» не видаляє рядок — ставить `archivedAt`, код зникає з валідних,
    але лишається в списку з статистикою. Старі коди зберігаються завжди.
  - форма створення: code (auto-uppercase), kind, value, maxRedemptions, perUserLimit,
    multi-select розмірів акаунтів (1k…25k), тип челенджу (1-Step/2-Step/both),
    daily loss (3/5/both), дати початку/кінця.
  - статистика на рядок: активацій (`redeemedCount`), сумарна знижка, сумарна
    виручка по цих замовленнях.
- API: `GET/POST /api/admin/promo-codes`, `PATCH /api/admin/promo-codes/[id]`,
  усі під `requireAdmin()` (як `app/api/admin/offers/route.ts:7`).

### Критерій
- Створений в адмінці код `PFT-LAUNCH` зі знижкою 10% реально зменшує суму інвойсу
  на 10%; після оплати `redeemedCount` = 1 і з'являється `PromoRedemption`.
- Код із лімітом 1 після першої оплати дає `EXHAUSTED` другому покупцю.
- Код, обмежений $10k 2-Step, на $25k дає `SCOPE`.
- Код зі знижкою 100% не створює інвойс на $0 — `MIN_TOTAL`.
- Архівований код лишається в списку адмінки, але не приймається на checkout.
- Новий тест `scripts/promo-codes.test.ts`: валідація (усі `reason`), межа $1,
  ідемпотентність редемпшну.

---

## Пакет H — Копірайт, ціни, порожнє місце (п. 10-14)

### H1 (п. 10). «Add Frozen Backup Account» має виглядати як пропозиція, а не як чекбокс
**Де:** `components/checkout-modal.tsx:487-535`.

**Що не так:** блок виглядає як звичайний чекбокс; ціна показана сирим числом
`(+21.50)` без валюти й без пояснення, що це 50% від повної ціни другого акаунта;
`+50% OFF` і `+21.50` суперечать одне одному на рівні читача.

**Зміна:**
- Картка-апсел: `rounded-xl border border-highlight/40 bg-[linear-gradient(135deg,rgba(85,214,232,.10),rgba(59,130,246,.06))]`,
  ліва акцентна смуга `before:` 3px `bg-highlight`, `p-4`.
- Бейдж `BEST VALUE` (моно 10px, `bg-highlight/15 text-highlight`) у правому
  верхньому куті поруч з іконкою `Info` (не перекривати).
- Заголовок: `Add a Frozen Backup Account` + бейдж `−50%`.
- Ціна одним рядком: `+$21.50` великим, поруч `$43.00` закресленим
  (`line-through text-muted-foreground`), підпис `50% off a second account`.
  Значення — з `frozenBackupPrice` і `basePrice * FROZEN_BACKUP_RATE`, не хардкод.
- Чекбокс замінити на кастомний: `size-5 rounded-md border-2` + `Check` при виборі;
  нативний `<input type="checkbox" class="sr-only peer">` + `peer-focus-visible:ring`.
- При виборі — картка підсвічується (`border-highlight`), унизу з'являється
  рядок `Base $43.00 · Backup $21.50 · Total $64.50` (уже є, лишити, але
  відформатувати як гроші).

**Критерій:** блок візуально відрізняється від звичайних чекбоксів, ціна читається
без калькулятора, сума внизу збігається з сумою в кнопці оплати.

### H2 (п. 11). «Reward at Phase 1 target» обіцяє те, чого на Phase 1 не існує
**Де:** `components/challenge-calculator.tsx:396-403`.

**Що не так:** заголовок каже «Reward at Phase 1 target», хоча виплата можлива
тільки на funded-акаунті (про це є дрібний підпис, але заголовок його перекриває).
Трейдер читає «дійду до 8% — отримаю $640».

**Зміна:** заголовок → `Potential reward on a funded account` (або
`If you reach this on a funded account`), сума лишається тією ж, підпис
`Paid on a funded account, 7 days after your first trade` — підняти з 11px до 12px
і зробити читабельнішим (`text-slate-400`, не `slate-500`).
Не додавай слова «reward» у Phase 1 ніде — перевір `grep -rn "Reward at Phase"`.

**Критерій:** на сторінці немає жодного місця, де Phase 1 обіцяє виплату.

### H3 (п. 12). «Daily loss limit · 2-Step» читається як «тільки друга фаза»
**Де:** `components/challenge-calculator.tsx:305`.

**Що насправді в коді:** ліміт задається на **акаунт**, не на фазу —
`lib/provisioning/challenge-account.ts:95`:
```ts
dailyDrawdownLimitPct: plan.challengeType === 'two-step' ? plan.dailyLossType : rules.dailyDrawdown
```
а перевірка брекшу взагалі не дивиться на `phase` — `lib/trading/risk.ts:451`:
```ts
if (metrics.dailyLossLimitUsd.greaterThan(0) && metrics.dailyLossUsd.greaterThanOrEqualTo(metrics.dailyLossLimitUsd))
```
Тобто логіка **вже** однакова для Phase 1 і Phase 2. Проблема суто в підписі:
«2-Step» тут означає тип челенджу, а не фазу.

**Зміна:**
- Підпис → `Daily loss limit` + дрібним `applies to Phase 1 and Phase 2`.
- У списку метрик вище (де `Max daily drawdown`) додай у `hint`: «Same limit in
  both phases.»
- Перевір, що ніде в UI чи в rulebook немає тексту, який прив'язує daily loss
  тільки до Phase 2: `grep -rn "daily" docs/ lib/ai/ | grep -i "phase 2"`.
  Якщо є — виправити копірайт (не логіку).

**Критерій:** жодного місця, де daily loss виглядає як правило тільки Phase 2.
Логіку брекшу **не змінюй** — вона вже правильна; у PR-описі цим і аргументуй.

### H4 (п. 13). «from $15» проти реального мінімуму $9
**Де:** `components/how-it-works.tsx:13` (`meta: 'from $15'`),
`components/final-cta.tsx:34` (`Start challenge — from $15`),
`components/hero.tsx:257` (`Accounts from $15.`),
а також коментарі `how-it-works.tsx:5-6` і `final-cta.tsx:4`.

**Що насправді:** мінімум реального прайсу — $9, а копірайт каже $15 (це ціна
1-Step $1k, тобто інший продукт).

**Рішення власника (30.11): істина — `ChallengePricing` (БД).** `ACCOUNT_TIERS`
лишається тільки реєстром розмірів і доступності; його `price` — легасі й для
грошей більше не використовується. Маркетингова цифра = мінімум реального прайсу.

Фактична звірка на 30.11 (у продукті три різні прайси):

| Розмір | ACCOUNT_TIERS (легасі) | 1-Step | 2-Step 3% | 2-Step 5% |
|---|---|---|---|---|
| $1,000 | 9 | 15 | 9 | 12 |
| $3,000 | 19 | 25 | 19 | 26 |
| $5,000 | 32 | 39 | 25 | 34 |
| $10,000 | 59 | 69 | 43 | 58 |
| $25,000 | 129 | 159 | 109 | 148 |

`ACCOUNT_TIERS` збігається з 2-Step 3% лише на двох молодших тарифах, а далі
завищений на $7-20. **Ціни в БД не чіпаємо** — вони і є істина.

**Зміна:**
- Новий файл `lib/pricing/price-list.ts` — єдиний у коді опис прайсу, дзеркало
  `prisma/seed-challenge-pricing.ts`:
```ts
export type PriceRow = {
  accountSize: number
  challengeType: '1-STEP' | '2-STEP'
  dailyLossType: 3 | 4 | 5
  price: number
}
export const PRICE_LIST: readonly PriceRow[] = [ /* 15 рядків: 5 розмірів × 3 варіанти */ ]
/** Мінімум серед доступних розмірів — джерело для «from $X» у маркетингу. */
export const ENTRY_PRICE_USD = Math.min(
  ...PRICE_LIST.filter((row) => isAccountAvailable(row.accountSize as AccountSize)).map((row) => row.price),
)
export const entryPriceLabel = () => `from $${ENTRY_PRICE_USD}`
export function canonicalPrice(row: Pick<PriceRow, 'accountSize' | 'challengeType' | 'dailyLossType'>): number | null
```
- `prisma/seed-challenge-pricing.ts` імпортує `PRICE_LIST` звідси — щоб не було двох
  списків цифр. Поведінку сіда не змінюй: `update: {}` (наявні ціни не перетираються).
- Замінити три хардкоди (`how-it-works.tsx:13`, `final-cta.tsx:34`, `hero.tsx:257`)
  на `entryPriceLabel()`. Коментарі в тих файлах, де сказано «from $15», теж
  поправити — інакше наступний воркер поверне старе число.
- `lib/challenges.ts`: `ACCOUNT_TIERS.price` познач `@deprecated` коментарем.
  Поле не видаляй — на нього можуть спиратись скрипти поза репо.
- Тест `scripts/entry-price.test.ts`: `ENTRY_PRICE_USD === 9`; `PRICE_LIST` містить
  рівно 15 рядків; у `how-it-works`/`final-cta`/`hero` немає літерала `$15`.

### H4b. Reset рахує ціну не з того прайсу (знайдено під час звірки)

**Рішення власника (30.11): БД — істина, reset виправляємо.**

**Де:** `lib/accounts/reset.ts:183` → `getChallengeFee()` → `CHALLENGES[type].fees`
→ `ACCOUNT_TIERS` (`lib/challenges.ts:25`).

**Що не так:** ціна reset береться з `ACCOUNT_TIERS`, а покупець платив ціну з
`ChallengePricing`. Для $10k 2-Step це $59 проти $43 — reset завищений на 37%
**до** знижки. Для $25k — $129 проти $109.

**Зміна:**
1. `lib/accounts/reset.ts` уже має `planSize`, `challengeType`, `drawdownMode` і
   `dailyLossType` (рядки 172-190). Замість `getChallengeFee(...)`:
```ts
const basePrice = await resolveBasePrice({
  accountSize: planSize,
  challengeType: account.challengeType === 'ONE_STEP' ? '1-STEP' : '2-STEP',
  dailyLossType,
})
```
2. Новий `lib/pricing/base-price.ts`:
   - `prisma.challengePricing.findUnique({ where: { accountSize_challengeType_dailyLossType } })`;
   - рядок є → `row.price`;
   - рядка немає → `canonicalPrice()` з `lib/pricing/price-list.ts` +
     `console.warn('[reset] pricing row missing', { accountId, ... })` — щоб
     мис-конфіг було видно в логах, а трейдер не лишився без reset;
   - немає й у канонічному списку → `throw new ResetError('Pricing is not configured for this plan.', 'provisioning')`
     (новий код у `ResetError` не додавай — `'provisioning'` уже мапиться в UI);
   - `static` drawdown: `+STATIC_DRAWDOWN_PREMIUM` зберегти як зараз.
3. `getChallengeFee` у `lib/challenges.ts` більше не викликається з reset. На 30.11
   це єдиний виклик (`grep -rn "getChallengeFee"`), тому функцію можна видалити
   разом із `CHALLENGES[type].fees`, **але** спершу переконайся, що grep порожній;
   якщо ні — лиши й познач `@deprecated`.
4. Округлення лиши як є: `Math.round(base * (1 - pct / 100) * 100) / 100`.

**Критерій:**
- $10k 2-Step 3%: база $43 → reset зі знижкою 20% = **$34.40** (було $47.20).
- $25k 2-Step 3%: база $109 → **$87.20** (було $103.20).
- Відсутній рядок `ChallengePricing` не дає 500: або канонічна ціна + warning, або
  чиста помилка `provisioning`, яку UI показує текстом.
- `npm run test:reset-discount` зелений; додай кейси «рядок БД є» / «рядка немає».

### H5 (п. 14). Порожня смуга під «How it works»
**Де:** між `components/how-it-works.tsx` (секція з `py-20 sm:py-24`) і
`components/challenge-calculator.tsx:174` (`py-24 sm:py-32`).

**Причина — дві складові:**
1. Між ними стоїть `PayoutProofs`. Він рендериться **тільки** якщо є реальні
   виплати або сертифікати (`components/payout-proofs.tsx:119`:
   `if (cards.length === 0 && proofCards.length === 0) return null`). Після коміту
   `24dec2c` («Stop serving the marketing baseline on the public stats endpoint»)
   фейкового baseline більше немає, і поки в БД немає жодної реальної виплати —
   секція зникає **повністю**, а її відступи з нею.
2. Два сусідні блоки мають власні великі вертикальні падінги (96-128px кожен),
   які тепер складаються: 96 (низ HowItWorks) + 128 (верх калькулятора) = 224px
   чистого повітря плюс margin заголовка.

**Зміна (обов'язкова частина):**
- `challenge-calculator.tsx:174`: `py-24 sm:py-32` → `pt-12 pb-20 sm:pt-16 sm:pb-24`.
  Верхній відступ зменшується, бо його вже дав попередній блок.
- `how-it-works.tsx`: `py-20 sm:py-24` → `pt-20 pb-14 sm:pt-24 sm:pb-16`.
- Перевір, що після цього між «OPEN ACCOUNT RISK →» і «PICK YOUR CAPITAL» лишається
  64-96px, не 250.

**Зміна (опційна, якщо власник хоче контент):** додати між секціями компактну
«trust strip» — один рядок із чотирьох фактів, **усі з `lib/challenges.ts`**:
`$1,000–$25,000`, `80% split`, `payouts every 7 days`, `instant credentials`.
Жодних вигаданих сум, кількості трейдерів чи «$2.9M paid». Якщо фактів немає —
краще не додавати нічого, ніж вигадати.

**Критерій:** на 1440 висота порожньої смуги між секціями ≤ 100px; на мобільному
немає «мертвого» екрана; `PayoutProofs` при наявності даних і далі виглядає добре.

---

## Порядок роботи та коміти

| # | Пакет | Коміт | Залежності |
|---|-------|-------|-----------|
| 1 | B (термінал: вибір + SL/TP) | `fix(terminal): select position on click, keep SL/TP edit on focus` | — |
| 2 | C (таблиці/картки) | `fix(ui): stop timestamp and money overlap` | — |
| 3 | A (копіювання) | `feat(email): copy chips for codes and account identifiers` | — |
| 4 | H (копірайт/ціни/повітря) | `fix(marketing): entry price from one source, phase copy, section rhythm` | — |
| 5 | E (сертифікат) | `feat(verify): cosmic certificate scene, CTA to home` | — |
| 6 | D (пароль термінала) | `feat(credentials): reveal trading password` | рішення по ключу |
| 7 | F (крипта) | `feat(checkout): choose pay currency` | — |
| 8 | G (промокоди) | `feat(promo): admin-managed promo codes with redemption stats` | міграція |
| 9 | H4b (reset-ціна) | `fix(reset): price from the plan the trader actually bought` | рішення власника є (БД — істина) |

Пакети 1-5 незалежні й безпечні — роби їх першими. 6-8 чіпають БД і гроші: спершу
погодь рішення (ключ шифрування; формула знижки), потім код. Пункт 9 змінює суму
reset — у PR-описі обов'язково наведи «було/стало» для $10k і $25k.

## Обов'язковий фінальний прогін

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run test:trading
npm run test:payments
npm run test:reset-discount
npm run test:email-transport
npm run test:certificates
npm run test:production-migrations
npm run test:unit
```

У звіті — окремо: що впало до твоїх змін і що після. Не приписуй собі чужі падіння
й не «лагодь» тести, підганяючи їх під свою реалізацію.

## Що НЕ робити

- Не чіпати `lib/certificates/render.ts` (сертифікат).
- Не міняти логіку daily-loss брекшу — вона вже phase-agnostic.
- Не класти пароль у URL, у лог, у `rawPayload` або в `data-*`.
- Не робити `db push`, не редагувати `_pft_migrations` вручну.
- Не додавати фейкові цифри на головну, щоб «заповнити» порожнє місце.
- Не переписувати `TradingChart` цілком заради одного `if`.

## Відкриті питання (спитай, якщо не очевидно)

1. **Пароль термінала:** чи заводимо `TERMINAL_SECRET_KEY` (варіант A), чи
   обмежуємось «reset & show once» (варіант B)?
2. **Мінімальна ціна:** ✅ вирішено 30.11 — істина `ChallengePricing` (БД),
   маркетинг показує `min(PRICE_LIST)` = $9, ціни в БД не змінюються,
   reset (H4b) переводиться на реальну ціну плану.
3. **Промокоди:** чи може код знижувати суму до $0 (безкоштовний челендж), чи
   завжди мінімум $1?
4. **Порожня смуга:** тільки прибрати повітря, чи додати trust-strip із фактів?
