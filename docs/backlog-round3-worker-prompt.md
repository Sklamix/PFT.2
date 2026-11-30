# Беклог №3 — ТЗ для воркера (12 пунктів + 5 підпунктів)

**Репозиторій:** `C:/Users/User/Documents/Типовий проєкт`
**База:** `main`, HEAD на момент написання — `83a2b2e`
**Формат:** один пакет = один коміт. Нічого не пушити — тільки локальні коміти в `main`.

---

## 0. Правила, які не обговорюються

1. **Ніякого `prisma db push`.** Будь-яка зміна схеми — файл у `prisma/sql/`, зареєстрований
   у `PRODUCTION_MIGRATIONS` (`scripts/production-migration-executor.ts`), у
   `ALLOWED_SQL_FILES` (`scripts/bootstrap-production.cjs`) і в guard-тесті
   (`scripts/production-migration-executor.test.ts`). Міграція без реєстрації в маніфесті —
   це баг, який ми вже двічі ловили в проді (комісія 07.11 і таблиця `TerminalCredential`).
2. **Не чіпати чужі зміни.** У робочому дереві паралельно працює інший воркер
   (`app/terminal/`, `components/terminal-page/`, `app/page.tsx`, `public/`). Не роби
   `git checkout -- .`, не видаляй незнайомі файли. Якщо файл уже змінений не тобою —
   читай його перед правкою.
3. **Кожна правка — з тестом або з чітким ручним критерієм.** Пункти, де тест неможливий
   (анімація, візуал), приймаються скріншотом до/після у `docs/reports/backlog-round3/`.
4. **Не вигадувати дані.** Ніяких фейкових сум, ніяких «приблизно». Якщо даних немає —
   порожній стан, а не вигадане число.
5. **Гроші — окремо.** Усе, що змінює суму сплати (промокод, ціна, знижка), комітиться
   окремим комітом з описом «було/стало» в тексті коміта.

### Команди перевірки

```bash
npx tsc --noEmit
npm run lint
npm run test:unit
npm run test:trading
npm run test:promo-codes
npm run test:payments
npm run test:certificates
npm run test:production-migrations
```

---

## 1. Що насправді зламано (перевірено по коду, не зі слів)

| # | Пункт власника | Корінь | Файл:рядок |
|---|---|---|---|
| 1 | Preview SL/TP не реагує на зміну об'єму через MARGIN | Розмір живе у двох місцях: `sizeSource`/`usdAmount` — локальний стан тікета, а графік читає `store.lots`, який у USD-режимі ніхто не оновлює | `OrderPanel.tsx:79-113`, `useOrderTicketStore.ts:23`, `TradingChart.tsx:563,580` |
| 2 | Порожня смуга на головній | Секція `PayoutProofs` монтується **після** фетчу `/api/stats`, а `HomeMotion` шукає `[data-home-reveal]` один раз при монтуванні → пізня секція ніколи не отримує `.is-visible` і назавжди лишається `opacity: 0`, займаючи всю висоту | `payout-proofs.tsx:119`, `home-motion.tsx:9-38`, `globals.css:485-496` |
| 3 | Кнопка USDT TRC20 не фіксує валюту | Клієнт і сервер шлях валюту передають; питання в тому, чи NOWPayments hosted invoice взагалі поважає `pay_currency` | `checkout-modal.tsx:484-525`, `checkout/route.ts:273`, `nowpayments-invoice.ts:103` |
| 4 | Промокод не дає знижку | У кнопки «Add code» **немає `onClick`** — вона декоративна. `promoStatus` ніколи не стає `applied` | `checkout-modal.tsx:436-442` |
| 5 | LOG IN знову просить пароль | `/auth/login` і `/login` — статичні сторінки без перевірки сесії | `site-header.tsx:93`, `app/auth/login/page.tsx`, `app/login/page.tsx` |
| 6 | Термінал згаданий у низу | `TerminalTeaser` стоїть після `RulesSection`, CTA — текстове посилання | `app/page.tsx:26-35`, `terminal-teaser.tsx:38-45` |
| 7 | Зайві кнопки у шапці `/terminal` | Сторінка рендерить той самий `SiteHeader` з двома CTA | `app/terminal/page.tsx`, `site-header.tsx:88-100` |
| 8 | У payout-сертифікаті немає суми | У проді `Certificate.payoutId = NULL`, `eventKey = 'admin:PAYOUT:<uuid>'`, `showAmount = true`. `amountLabel` рахується тільки з `cert.payout` → завжди `null` | `lib/certificates/service.ts:140,167` |
| 9 | «Nothing to copy» | `writeText().then(finish, finish)`: якщо проміс не осідає (сторінка не у фокусі, in-app браузер), статус лишається `idle`, а `value` вже показане | `app/copy/copy-client.tsx:52-59` |
| 10 | Метрики не згортаються | Блок `<dl>` статичний | `TerminalHeader.tsx:82-164` |
| 11 | Поведінка вибору позиції | `editingId` — локальний стан таблиці, `selectedPositionId` — стан стора. Це два незалежні «активні» стани | `PositionsTable.tsx:41-45,111-116,271-274` |
| 11.5 | Немає ціни біля входу | `levelBadge()` для `kind: 'entry'` повертає `price: ''` | `TradingChart.tsx:441-444` |

Далі — по пакетах, з конкретними змінами.

---

## Пакет A. Розмір ордера = одне джерело істини (пункт 1)

### Що бачить трейдер

Лімітний ордер, EUR/USD. У полі `MARGIN (USD)` введено `1000` → у `LOT SIZE`
з'являється `0.91`. Але:
- бейджі SL/TP на графіку показують гроші для **0.10** лота (`$9.90` / `$19.70`);
- у тікеті `Risk` показує `-$93.73`, що не відповідає ні 0.91 лота (~$85), ні 0.10 (~$9).

Тобто в одному вікні одночасно живуть різні розміри.

**Важливо для тебе:** у поточному HEAD `Risk`/`Reward` у тікеті вже рахуються від
`sizeLots` (`OrderPanel.tsx:175-181`). Тому підтверджений дефект — **графік**, який
читає `store.lots`. Якщо в проді число в тікеті теж не те — перевір, що задеплоєна
збірка містить цей код; у будь-якому разі інваріант «одне число на все вікно»
лікує обидва випадки.

### Чому

`components/terminal/OrderPanel.tsx`:

```ts
const [sizeSource, setSizeSource] = useState<'lots' | 'usd'>('lots')   // :79
const lots = useOrderTicketStore((s) => s.lots)                        // :80
const [usdAmount, setUsdAmount] = useState('500')                      // :82
const sizeLots = sizeSource === 'usd' ? Math.floor(lotsFromMargin * 100) / 100 : Number(lots)  // :105
```

`setLots` викликається **тільки** в режимі лотів (`:403-406`) і в пресетах (`:431-434`).
У режимі USD пишеться лише локальний `usdAmount` (`:415-418`).

`components/terminal/TradingChart.tsx`:

```ts
const ticketLots = useOrderTicketStore((state) => state.lots)   // :563
...
lots: Number(ticketLots) || 0,                                  // :580
```

Тобто графік узагалі не знає про `sizeLots`.

### Що зробити

**A1.** Зроби розмір канонічним числом у сторі, а не рядком-дзеркалом.

`lib/stores/useOrderTicketStore.ts`:

```ts
type TicketState = {
  ...
  /** Canonical order size in lots. Every input and the chart read this. */
  sizeLots: number
  /** Which field the trader typed into last; drives the other input's display. */
  sizeSource: 'lots' | 'usd'
  /** Raw text of the USD margin budget, kept so the field does not fight the trader. */
  marginBudget: string
  setSizeLots: (lots: number, source: 'lots' | 'usd') => void
  setMarginBudget: (value: string) => void
}
```

- `sizeLots` — єдине джерело для розрахунків (P&L, маржа, прев'ю, відправка ордера).
- `lots` (рядок) лиши за потреби відображення, але **не** використовуй у розрахунках.
  Якщо простіше — прибери `lots` зовсім і тримай `sizeLots` + `lotsText`.
- Округлення роби один раз і явно: `Number(value.toFixed(2))`, а не `Math.floor(x * 100) / 100`
  (останнє дає `0.9099999` на кшталт `1000 / 1090.04`).

**A2.** `OrderPanel`:

- при вводі в `LOT SIZE` → `setSizeLots(parsed, 'lots')`;
- при вводі в `MARGIN (USD)` → `setMarginBudget(text)` **і** `setSizeLots(derived, 'usd')`;
- пресети `$100/$500/$1k/$5k` — те саме, що ввід у поле;
- `sizeLots` для розрахунків бери зі стора, не рахуй локально.

**A3.** `TradingChart` читає `sizeLots` зі стора (заміни `ticketLots`).

**A4.** Інваріант, який треба зафіксувати тестом:

`scripts/order-size.test.ts` (чистий юніт, без React):

```ts
// margin 1000, EURUSD 1.09004, leverage 100 → 0.91 лота
// P&L на 94 пункти при 0.91 лоті ≈ 85.5 USD, а не 9.4 і не 94
```

Тест має ловити саме розбіжність «графік ≠ тікет»: одна функція `orderSize()` живить обидва.

### Критерій приймання

1. `MARGIN (USD) = 1000` → `LOT SIZE = 0.91`, бейджі SL/TP на графіку показують суму,
   пораховану **для 0.91**.
2. Зміна лотів миттєво оновлює поле маржі і навпаки — без «стрибка» курсора.
3. `Risk`/`Reward` у тікеті збігаються з тим, що показує графік, з точністю до центу.
4. Те саме для `Limit` і `Market`.

---

## Пакет B. Порожня смуга на головній (пункт 2)

### Що бачить власник

Між блоком «How it works» і «Pick your capital» — чорна смуга на пів-екрана.
«Ми вже мали це пофіксити» — так, у минулому раунді прибрали подвійні `py-24`/`py-32`,
але причина була інша.

### Чому (перевір ланцюг сам, він неочевидний)

1. `components/payout-proofs.tsx:119`:
   ```ts
   if (cards.length === 0 && proofCards.length === 0) return null
   ```
   На першому рендері `usePublicStats()` віддає `FALLBACK_PUBLIC_STATS`, де
   `payouts: []`, `certificates: []` (`lib/stats/defaults.ts:26-31`). → секція не рендериться.

2. `components/home-motion.tsx:9-38` — ефект виконується **один раз** після монтування:
   ```ts
   const targets = scope.querySelectorAll<HTMLElement>('[data-home-reveal]')
   ...
   targets.forEach((target) => observer.observe(target))
   ```
   Секції, якої ще немає в DOM, у цьому списку немає.

3. `app/globals.css:485-496`:
   ```css
   .home-motion-scope.home-motion-ready [data-home-reveal] { opacity: 0; transform: translate3d(0,20px,0); }
   .home-motion-scope.home-motion-ready [data-home-reveal].is-visible { opacity: 1; transform: none; }
   ```

4. `/api/stats` повертає реальні сертифікати (у проді вони є) → `PayoutProofs` монтується
   **пізніше** → він уже підпадає під правило `opacity: 0`, але його ніколи не додають
   в observer → `opacity: 0` назавжди, висота при цьому повна.

### Діагностика перед правкою (обов'язково, 30 секунд)

У DevTools на головній:

```js
const s = document.querySelector('#payouts')
s?.getBoundingClientRect()          // висота ~300-500px?
getComputedStyle(s).opacity         // '0'?
s?.className                        // чи є is-visible?
```

Якщо секція існує з `opacity: 0` — гіпотеза підтверджена. Якщо секції немає зовсім —
причина в іншому (перевір `padding` сусідів: `how-it-works.tsx:38` `pb-14/16`,
`challenge-calculator.tsx:174` `pt-12/16`), і тоді прав підступи, а не observer.

### Що зробити

**B1.** `HomeMotion` має реєструвати пізно змонтовані цілі:

```ts
const observer = new IntersectionObserver(...)

function register(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('[data-home-reveal]:not(.is-visible)').forEach((el) => {
    if (el.dataset.revealBound === '1') return
    el.dataset.revealBound = '1'
    observer.observe(el)
  })
}

register(scope)
const mutation = new MutationObserver((records) => {
  for (const record of records) {
    record.addedNodes.forEach((node) => {
      if (node instanceof HTMLElement) register(node.matches('[data-home-reveal]') ? node.parentElement ?? scope : node)
    })
  }
})
mutation.observe(scope, { childList: true, subtree: true })
```

Плюс **страховка**: через 1500 мс після монтування додати `.is-visible` усім
`[data-home-reveal]`, які ще не видимі. Анімація не повинна бути умовою видимості контенту.

**B2.** Прибери `data-home-reveal` з `PayoutProofs` (це динамічна секція — їй reveal
не потрібен), або залиш, але тоді B1 обов'язковий.

**B3.** Перевір, що після фіксу немає подвійного відступу: між секціями має бути
`~56-64px` (як між іншими блоками), не 120+.

### Критерій приймання

- На головній між «How it works» і «Pick your capital» немає смуги понад 80px.
- Якщо payout-дані є — секція видима без скролу-тригера (перезавантаж і подивись зверху).
- Якщо даних немає — секції немає взагалі, і відступу теж.
- Скріншот 1440×900 до/після в `docs/reports/backlog-round3/`.

---

## Пакет C. Вибір крипти в чекауті (пункт 3)

### Що бачить власник

Два чіпи: `Any currency` і `USDT TRC20`. Натискання на `USDT TRC20` нічого не змінює —
після «Proceed to Payment» відкривається та сама сторінка NOWPayments з вибором валюти.

### Що вже є в коді

Клієнт передає вибір коректно:

```ts
// checkout-modal.tsx:499
onClick={() => setPayCurrency(option.code)}
// :244
payCurrency,
```

Сервер теж:

```ts
// app/api/checkout/route.ts:273-274
// No field when "Any currency" is selected: the hosted page lets the buyer choose.
...(selectedCurrency ? { payCurrency: selectedCurrency } : {}),
// lib/payments/nowpayments-invoice.ts:103
if (input.payCurrency) payload.pay_currency = input.payCurrency
```

Тобто ланцюг «кнопка → запит → інвойс» цілий. Лишається одне з двох:
**(а)** `pay_currency` не доходить до запиту; **(б)** NOWPayments hosted invoice
його ігнорує і все одно показує селектор.

### Діагностика (крок 0, без неї не писати код)

1. У DevTools → Network → `POST /api/checkout` → Payload: чи є `payCurrency: "usdttrc20"`.
2. У відповіді `/api/checkout` і в логах сервера — `providerInvoiceId`.
3. Створи тестовий інвойс на $9 (2-Step, $1k, 3%), **не оплачуй**, і подивись:
   - у відповіді NOWPayments `POST /v1/invoice` чи є `pay_currency`;
   - на хостед-сторінці — чи є селектор валюти.

Вартість перевірки — нуль: інвойс не оплачений, кошти не списуються.

### Що зробити

**C1 (якщо (а) — валюта губиться).** Знайди, де `payCurrency` не доходить
(найімовірніше — `waitForCheckoutResult(payload)` або повторний запит без поля),
і передай явно. Додай тест на тіло запиту.

**C2 (якщо (б) — NOWPayments ігнорує `pay_currency` в інвойсі).** Не вдавай, що
полагодив. Два варіанти, обери за обсягом:

- **C2-a (мінімум, рекомендую):** прибрати чіпи взагалі, лишити один рядок
  «Currency chosen on the payment page» і `pay_currency` не передавати. Тоді
  поведінка чесна: одна кнопка — один результат. Це 30 рядків і жодного ризику.
- **C2-b (повноцінно):** для зафіксованої валюти використовувати `POST /v1/payment`
  замість `/v1/invoice` (він повертає `pay_address`, `pay_amount`, `pay_currency`,
  `payment_id`) і показати власний екран оплати з адресою, сумою, QR і таймером.
  Вебхук уже ключується по `order_id`, який ми генеруємо самі
  (`payment-success/route.ts:65`), тому IPN не ламається. Це вже ~1 день роботи.

**C3.** Візуально виділений стан чіпа надто слабкий: на скріншоті `Any currency`
і `USDT TRC20` виглядають однаково. Зроби вибраний чіп явно активним (заливка
`primary/15`, рамка `primary/50`, галочка) — це не косметика, а зворотний зв'язок,
без якого незрозуміло, чи клік спрацював.

### Критерій приймання

- Після кліку чіп візуально активний.
- Якщо обрано конкретну валюту — на сторінці оплати вона вже обрана (або, у варіанті
  C2-a, чіпів немає взагалі).
- У звіті — фактична відповідь NOWPayments на тестовий інвойс (скріншот/JSON).

---

## Пакет D. Промокод: миттєве застосування, закреслена ціна, точна причина відмови (пункт 4)

### Головний баг

`components/checkout-modal.tsx:436-442`:

```tsx
<button
  type="button"
  disabled={!promoCode.trim()}
  className="..."
>
  Add code
</button>
```

**`onClick` немає.** Кнопка не робить нічого. `promoStatus` змінюється лише на `'idle'`
при вводі (`:431`) і на `'invalid'`, коли поле порожнє (`:448-450`), — тому
«застосовано» не настає ніколи.

При цьому ендпоінт уже написаний і робочий: `app/api/promo/preview/route.ts`
(rate limit 20/хв, читає той самий рядок `ChallengePricing`, що й чекаут, повертає
`{ amountOff, totalAfter }` або `{ reason, error }`).

### Що зробити

**D1. Миттєве застосування.**

```tsx
async function applyPromo() {
  const code = promoCode.trim()
  if (!code) return
  setPromoState({ status: 'checking' })
  const res = await fetch('/api/promo/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      accountSize,
      challengeType: evaluationType === 'one-step' ? '1-STEP' : '2-STEP',
      dailyLossType: evaluationType === 'two-step' ? dailyLossType : 4,
      drawdownMode,
      hasFrozenBackup,
    }),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) { setPromoState({ status: 'rejected', reason: data?.reason, message: data?.error }); return }
  setPromoState({ status: 'applied', code, amountOff: data.amountOff, totalAfter: data.totalAfter })
}
```

Кнопка: `onClick={() => void applyPromo()}`; `Enter` у полі — те саме.
Стан: `idle | checking | applied | rejected`.

**D2. Перерахунок при зміні конфігурації.** Якщо після застосування трейдер змінює
розмір акаунта, тип челенджу, daily loss, drawdown mode або перемикає Frozen Backup —
промокод **перезастосовується автоматично** (повторний виклик preview), а не тихо
лишається зі старою сумою. Якщо код більше не підходить — показати причину й зняти знижку.

**D3. Візуалізація.**

- `Total due` (правий верх, `:336-338`): стара сума — `line-through text-slate-500`,
  нова — великим шрифтом; під нею дрібним `−$X with PFTSOMETHING`.
- Кнопка «Proceed to Payment — $…» (`:662`) — нова сума.
- У блоці Frozen Backup (`:600` `Total …`) — теж нова сума, щоб не було двох різних цифр
  на одному екрані.
- Зелена плашка «Code applied · −$X» з хрестиком, щоб можна було зняти.

**D4. Точна причина відмови.** Зараз `SCOPE` — це загальне
«Not valid for this account size or evaluation type» (`lib/promo/validate.ts:125`).
Треба конкретика. Розшир відповідь preview:

```ts
{ ok: false, reason: 'SCOPE', scope: { accountSizes, challengeTypes, dailyLossTypes } }
```

і збери людське речення на клієнті:

| Ситуація | Текст |
|---|---|
| Код тільки для $25k/$50k | «Valid only for $25,000 and $50,000 accounts — your plan is $10,000.» |
| Код тільки для 1-Step | «Valid for 1-Step evaluations only.» |
| Код тільки для 3% daily loss | «Valid only for the 3% daily-loss plan.» |
| Код не діє на backup | «This code covers the challenge fee only — the Frozen Backup add-on is not discounted.» |
| Код вичерпано | «This code has reached its limit.» + `redeemedCount/maxRedemptions` |
| Код уже використано | «You have already used this code.» |
| Код прострочений | «This code expired on 30 Nov 2026.» (дата з `endsAt`) |

**D5. `appliesToBackup` (щоб фраза про backup була правдою, а не вигадкою).**

Зараз промокод рахується від **повної** суми, включно з backup
(`checkout/route.ts:236-241`). Додай у `PromoCode`:

```sql
ALTER TABLE "PromoCode" ADD COLUMN IF NOT EXISTS "appliesToBackup" BOOLEAN NOT NULL DEFAULT true;
```

- `true` (дефолт) — знижка на весь чек, як зараз;
- `false` — знижка тільки на базову ціну челенджу, backup оплачується повністю.

Правки: `evaluatePromo` (окремий `total` для знижки), `promo/preview`,
`checkout/route.ts`, чекбокс в `components/admin/promo-codes-management.tsx`,
міграція + реєстрація в маніфесті + guard-тест.

**D6. Сервер лишається єдиним джерелом істини.** `checkout/route.ts` і далі
перевіряє промокод сам (він це вже робить, `:236-260`) — клієнтська сума
не приймається на віру. Переконайся, що після D5 обидва місця рахують **однаково**;
розбіжність = трейд «побачив $34, заплатив $47».

### Критерій приймання

- Ввів код → натиснув «Add code» → ціна перекреслилась, з'явилась нова, без перезавантаження.
- `PFTBLACKFRIDAY` на $25k 2-Step дає суму, яка збігається з тією, що прийде в інвойсі.
- Невірний код для цього плану дає **конкретне** речення, а не «not valid».
- Після зміни розміру акаунта знижка перераховується або чесно знімається.
- `npm run test:promo-codes` зелений + нові кейси на scope-повідомлення й `appliesToBackup`.

---

## Пакет E. LOG IN веде в кабінет, якщо сесія жива (пункт 5)

### Чому

`components/site-header.tsx:93` — звичайне посилання на `/auth/login`.
`app/auth/login/page.tsx` — статична сторінка з формою, без перевірки сесії.
`app/login/page.tsx` — теж клієнтська форма.

Сесія при цьому цілком робоча: прямий захід на `/dashboard` логінить автоматично.

### Що зробити

**E1.** `/auth/login` → серверна перевірка:

```tsx
import { redirect } from 'next/navigation'
import { getTraderSession } from '@/lib/trader/auth'

export default async function AuthLoginPage({ searchParams }: { searchParams: Promise<{ switch?: string }> }) {
  const { switch: switchAccount } = await searchParams
  if (switchAccount !== '1') {
    const session = await getTraderSession()
    if (session) redirect('/dashboard')
  }
  return <AuthPortal />
}
```

Те саме для `/login` (там форма клієнтська — винеси її в `login-form.tsx`,
а `page.tsx` зроби серверним із перевіркою).

**E2.** `?switch=1` — легальний спосіб зайти іншим акаунтом (кнопка «Sign in with a
different account» на сторінці логіну). Без цього люди з двома акаунтами застрягнуть.

**E3.** Кнопка в шапці нехай веде на `/auth/login` — редірект усе вирішить.
Але якщо сесія є, логічніше показати `Dashboard` замість `Log in`. Це потребує
клієнтського стану; якщо робиш — не дублюй перевірку сесії на сервері, бери
`/api/auth/me` один раз і кешуй.

**E4.** Перевір, що редірект не ламає `next`-параметр (після логіну людина має
попасти туди, куди йшла). `safeNextPath()` уже є в `AuthCard`.

### Критерій приймання

- Залогінений користувач тисне `LOG IN` → одразу `/dashboard/terminal`, без форми.
- Розлогінений — бачить форму.
- `/auth/login?switch=1` показує форму навіть із сесією.

---

## Пакет F. Термінал — перевага, яку видно з першого екрана (пункт 6)

### Що не так

`app/page.tsx` ставить `<TerminalTeaser />` після `RulesSection`, тобто за 4-5 екранів
від початку. CTA — текстове посилання «Explore the terminal →» дрібним шрифтом
(`terminal-teaser.tsx:38-45`). Власник: «людина ще при вході має розуміти, що в нас
є власний термінал».

### Що зробити

**F1.** Перенеси `<TerminalTeaser />` одразу після `<Hero />` (перед `HowItWorks`).
Порядок стає: Hero → Terminal → How it works → Payouts → Calculator → …

**F2.** Підсим CTA: замість текстового посилання — кнопка в стилі hero
(`h-12 rounded-full bg-primary`), текст «Open the terminal». Другим рядком —
«See what you trade on before you buy».

**F3.** У `Hero` додай один рядок-згадку над CTA або під ним:
«Built in-house — your chart, ticket and risk buffer in one window» з посиланням
на `#terminal`. Без нового блоку, один рядок.

**F4.** Не дублюй секцію: у низу її більше немає. Якщо власник захоче повторення —
це буде інший, коротший блок, не копія.

### Критерій приймання

- На 1440×900 термінал згадується в межах перших двох екранів.
- CTA — кнопка, не текст.
- `#terminal` якір працює з навігації.

---

## Пакет G. Сторінка `/terminal`: прибрати зайве (пункт 7)

### Що зробити

**G1.** Прибери `START CHALLENGE` і `LOG IN` з шапки **тільки** на `/terminal`.
Не роби окрему шапку — додай проп:

```tsx
<SiteHeader actions={false} />
```

`site-header.tsx`: якщо `actions === false` — не рендерити блок із двома CTA
(мобільне меню теж). Решта сторінок — без змін.

**G2.** Прибери можливість входу в мобільний термінал через сайт:

- `components/terminal-page/hero.tsx:44` — кнопка «Install on your phone» (`href="#mobile"`);
- `components/terminal-page/mobile-section.tsx` — секція цілком;
- `app/terminal/page.tsx` — імпорт і рендер `MobileSection`.

Текст у hero («…it opens in the browser and installs on your phone») теж прибери —
інакше обіцянка лишиться без кнопки.

**G3.** Перевір, що `/m` (мобільний термінал) не згадується більше ніде в
маркетингових текстах: `grep -rn '"/m"\|#mobile' components/ app/`.

### Критерій приймання

- На `/terminal` у шапці немає жодної CTA-кнопки.
- Немає секції Mobile і кнопки Install.
- На інших сторінках шапка не змінилась.

---

## Пакет H. Сума у payout-сертифікаті (пункт 8)

### Що показав прод (перевірено запитом, не зі слів)

```
type    | n | payoutId IS NULL | showAmount
PAYOUT  | 1 |        1         |    true
sample: eventKey = 'admin:PAYOUT:6e5c0746-d4bd-4cd6-b373-63e4aca619ad', payoutId = null
Payout: id = 'cmvay44d50001trpsiraqdb5u', amount = 100.00, status = DISBURSED
```

Тобто `showAmount = true`, рендерер уміє малювати суму (`render.ts:106-107`),
але `amountLabel` рахується тільки з `cert.payout`, а зв'язку немає.

### Що зробити

**H1. Причина, а не симптом.** Знайди, хто створює PAYOUT-сертифікати з
`eventKey = 'admin:PAYOUT:<uuid>'` (у коді такого префікса немає — це стара
версія або ручна дія). Для нових записів `payoutId` має заповнюватись завжди.

**H2. Фолбек при читанні.** У `serializeOwner` і `getPublicCertificate`
(`lib/certificates/service.ts:140,167`):

```ts
amountLabel: showAmount ? payoutAmountValue(cert.payout ?? (await latestPayoutFor(cert.userId))) : null
```

де `latestPayoutFor` бере останній `Payout` користувача зі статусом
`DISBURSED | PAID`, якщо він **єдиний** — інакше `null` (не вгадуй, який саме).
Це прибирає потребу в бекфілі для старих записів і не бреше, коли виплат кілька.

**H3. Бекфіл (ідемпотентний).** `prisma/sql/certificate-payout-link.sql`:

```sql
UPDATE "Certificate" c
SET "payoutId" = p.id
FROM "Payout" p
WHERE c.type = 'PAYOUT'
  AND c."payoutId" IS NULL
  AND p."userId" = c."userId"
  AND p.status IN ('DISBURSED', 'PAID')
  AND (SELECT count(*) FROM "Payout" p2
       WHERE p2."userId" = c."userId" AND p2.status IN ('DISBURSED','PAID')) = 1;
```

Реєстрація: `PRODUCTION_MIGRATIONS` + `bootstrap-production.cjs` + guard-тест.

**H4.** Перевір, що після «Show amount» → «Save changes» прев'ю оновлюється
(`certificates-view.tsx:110-136` уже викликає `preview()` при зміні стану — але
`amountLabel` приходить із сервера, тому після PATCH потрібен рефетч, а не тільки
локальний стан).

**H5.** Сума має бути і на публічній сторінці `/verify/[publicId]`
(`app/verify/[publicId]/page.tsx:95` уже передає `amountLabel`) — перевір, що
для щойно зв'язаного сертифіката вона там з'являється.

### Критерій приймання

- У проді payout-сертифікат показує `$100.00` замість «for receiving a payout from PFT».
- «Hide amount» прибирає суму і з модалки, і з `/verify/...`.
- Сертифікат без жодної виплати не показує `$0.00` — показує текстовий рядок.

---

## Пакет I. «Nothing to copy» (пункт 9)

### Чому

`app/copy/copy-client.tsx:52-59`:

```ts
if (navigator.clipboard?.writeText) {
  navigator.clipboard.writeText(raw).then(() => finish(true), () => finish(legacyCopy(raw)))
} else {
  finish(legacyCopy(raw))
}
```

`status` стартує як `'idle'`, а заголовок рендериться так (`:74-76`):

```tsx
{status === 'copied' ? 'Copied' : status === 'error' ? 'Copy failed' : 'Nothing to copy'}
```

Якщо проміс `writeText` не осідає (сторінка не у фокусі після переходу з пошти,
вбудований браузер, iOS) — `finish` не викликається, `status` лишається `'idle'`,
і користувач бачить «Nothing to copy», хоча значення вже на екрані.

### Що зробити

**I1.** Стани: `idle → copying → copied | manual`. Ніколи не показуй «Nothing to copy»,
якщо `value != null`.

**I2.** Таймаут-фолбек 1200 мс: якщо проміс не осів — перейти в `manual`.

**I3.** У стані `manual` — велика кнопка «Copy» (повторна спроба) + текст
«Select the value and press Ctrl/Cmd+C». Значення виділяється автоматично
(`input.select()` або `Range`), щоб людині не треба було цілитись мишкою.

**I4.** «Nothing to copy» — тільки коли `value === null`, тобто людина відкрила
`/copy` без фрагмента. Текст: «Open the link from your PFT email to copy a value.»

### Критерій приймання

- Відкрий `/copy#c=938445` у Chrome, Safari, Firefox: у всіх трьох або «Copied»,
  або «Copy» + виділене значення. Ніколи «Nothing to copy».
- Відкрий `/copy` без фрагмента — «Nothing to copy» і пояснення.

---

## Пакет J. Згортання блоку метрик у терміналі (пункт 10)

### Що згортаємо

`components/terminal/TerminalHeader.tsx`:

- рядок котирувань (`:44-79`) — **не чіпати**, лишається завжди;
- `<dl>` з `EQUITY / MARGIN / DAILY DD BUFFER` (`:82-164`) — згортається **вгору**.

### Як

**J1.** Кнопка-тригер у правій частині рядка котирувань (поруч із годинником):
`ChevronUp/ChevronDown`, `aria-expanded`, `aria-controls="terminal-metrics"`.

**J2.** Анімація без `max-height` (він смикається). Використай grid-rows:

```tsx
<div
  className={cn(
    'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
    collapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100',
  )}
>
  <div className="min-h-0 overflow-hidden">
    <dl id="terminal-metrics" className="...">…</dl>
  </div>
</div>
```

**J3.** Стан — `useState` + `localStorage('pft:terminalMetricsCollapsed')`, як це
зроблено для сайдбара (`components/dashboard/sidebar.tsx:159-165`). При закритому
стані додай тонкий рядок-підказку: `Equity $2,949.80 · DD 4% used` — щоб цифри
не зникали повністю.

**J4.** `prefers-reduced-motion` — без анімації, миттєво.

### Критерій приймання

- Клік згортає блок за ~300 мс, графік піднімається вгору без стрибка.
- Стан переживає перезавантаження.
- Рядок котирувань і годинник не рухаються.

---

## Пакет K. Один активний елемент і редагування SL/TP з графіка (пункт 11)

Це найбільший пакет. Розбий на 3 коміти: K1 (стан), K2 (графік → таблиця),
K3 (візуал входу).

### Поточна архітектура (її треба змінити)

- `PositionsTable.tsx:41-45` — `editingId`, `slDraft`, `tpDraft` живуть **локально** в таблиці.
- `useTerminalBook` — `selectedPositionId` і `protectionDraft` (для прев'ю на графіку).
- `TradingChart.tsx:998` — `selectLevel()` тільки вибирає позицію.
- `TradingChart.tsx:1040-1058` — `endDrag()` при кліку без руху викликає `selectLevel`.
- `TradingChart.tsx:1239-1247` — клік по порожньому місцю графіка робить `selectPosition(null)`.

Через це «вибрана» і «редагована» — різні речі, і на екрані одночасно можуть бути
дві «активні» позиції (рядок 1 підсвічений, рядок 2 з інпутами).

### K1. Один активний елемент (11.1)

**K1.1.** Перенеси редагування в стор:

```ts
// useTerminalBook
editingPositionId: string | null
editDraft: { stopLoss: string; takeProfit: string } | null
beginProtectionEdit: (positionId: string) => void
updateEditDraft: (patch: Partial<{ stopLoss: string; takeProfit: string }>) => void
endProtectionEdit: (options?: { commit?: boolean }) => Promise<void>
```

**K1.2.** `beginProtectionEdit(id)`:
- `selectedPositionId = id`, `editingPositionId = id`;
- `editDraft` = поточні SL/TP позиції (порожній рядок, якщо `null`);
- якщо інша позиція була в редагуванні — спершу її зберегти (або скасувати,
  якщо чернетка не змінилась).

**K1.3.** `endProtectionEdit({ commit: true })`:
- якщо чернетка валідна і відрізняється від збережених значень → `updateProtection`;
- очищає `editingPositionId`, `editDraft`, `selectedPositionId`, `protectionDraft`.

**K1.4.** Таблиця стає чистим відображенням цього стану: прибери `useState` для
`editingId/slDraft/tpDraft` і два `useEffect` на `:111-127`. Інпути рендеряться,
коли `editingPositionId === position.id`.

**K1.5.** Клік по рядку:
- якщо це інший рядок → `beginProtectionEdit(id)` (одразу з інпутами);
- якщо той самий і вже редагується → `endProtectionEdit({ commit: true })`.

### K2. Графік керує редагуванням (11.2, 11.3, 11.4)

**K2.1 (11.3, головне).** Клік по лінії позиції на графіку (без перетягування)
викликає `beginProtectionEdit(position.id)` — не просто `selectPosition`.
Людина бачить інпути в таблиці одразу, без другого кліку по олівцю.

**K2.2 (11.3, друга половина).** Клік по порожньому місцю графіка:
`endProtectionEdit({ commit: true })` — зміни зберігаються, прев'ю зникає,
рядок перестає бути активним.

**K2.3 (11.4).** Клік по бейджу `SL`/`TP` (pointer up без руху) —
`endProtectionEdit({ commit: true })`, а не вибір. Перетягування — як зараз,
`commitLevel`.

**K2.4 (11.2).** Клік по **порожньому** інпуту SL/TP у рядку (поки позиція не
в редагуванні) має:
- відкрити редагування (`beginProtectionEdit`);
- одразу підставити дефолтні рівні, щоб на графіку з'явилась візуалізація:
  SL = entry ∓ risk, TP = entry ± 2×risk, де `risk` береться з
  `defaultPendingPrices()` (`useOrderTicketStore.ts:44-72`) — не вигадуй нову формулу;
- поставити курсор в інпут, значення виділене, щоб одразу можна було переписати.

Важливо: дефолт — це **чернетка**, а не збережене значення. Якщо людина пішла,
не натиснувши «зберегти», нічого не записується.

**K2.5.** `Escape` — скасувати редагування без збереження (як зараз у таблиці).

### K3. Ціна біля точки входу (11.5)

`TradingChart.tsx:441-444`:

```ts
if (level.kind === 'entry') {
  return { title: level.position?.side ?? level.label, price: '', detail: '' }
}
```

Заміни на:

```ts
if (level.kind === 'entry') {
  const symbol = level.position?.symbol ?? level.symbol ?? 'EURUSD'
  return { title: level.position?.side ?? level.label, price: formatPrice(symbol, price), detail: '' }
}
```

Плюс перевір, що два входи на одній ціні не накладаються: бейджі мають
роз'їжджатися по вертикалі (у `labelY` вже є логіка зсуву — переконайся, що вона
працює і для `entry`, а не тільки для `sl/tp`).

### Критерій приймання (по пунктах власника)

| Підпункт | Перевірка |
|---|---|
| 11.1 | Неможливо одночасно мати підсвічений рядок і інпути в іншому рядку |
| 11.2 | Клік по порожньому SL → на графіку з'явились дві лінії (SL і TP) |
| 11.3 | Клік по лінії позиції на графіку → в таблиці відкрились інпути |
| 11.3 | Клік по порожньому графіку → інпути закрились, значення збереглись |
| 11.4 | Клік по бейджу SL/TP → позиція знята з редагування, лінії сірі |
| 11.5 | Біля кожного входу видно `BUY 1.08833` / `SELL 1.08656` |

Додай юніт на `endProtectionEdit`: «змінене значення → один PATCH», «незмінене →
нуль PATCH», «невалідне → помилка, стан не скидається».

---

## 2. Порядок роботи

| Коміт | Пакет | Ризик | Залежності |
|---|---|---|---|
| 1 | A — розмір ордера | середній | — |
| 2 | B — порожня смуга | низький | — |
| 3 | E — логін-редірект | низький | — |
| 4 | I — copy | низький | — |
| 5 | G — `/terminal` | низький | — |
| 6 | F — термінал на головній | низький | — |
| 7 | J — згортання метрик | низький | — |
| 8 | K1 — один активний | високий | — |
| 9 | K2 — графік ↔ таблиця | високий | K1 |
| 10 | K3 — ціна входу | низький | — |
| 11 | H — сума сертифіката | середній | міграція |
| 12 | D — промокод | високий (гроші) | міграція (D5) |
| 13 | C — крипто | середній | рішення після діагностики |

Пакети 1-7 безпечні — роби першими. 8-10 — це одна логіка, роби підряд.
11-13 чіпають гроші або БД: спершу діагностика/рішення, потім код.

---

## 3. Відкриті питання (потрібне рішення власника)

1. **Крипто (C2-a vs C2-b).** Прибрати чіпи й лишити вибір на сторінці оплати
   (30 хвилин) чи робити власний екран оплати з фіксованою адресою (день)?
   Рекомендую C2-a, поки не підтверджено, що NOWPayments поважає `pay_currency`.
2. **`appliesToBackup`.** Додавати окрему ознаку промокоду (знижка не діє на
   backup) чи лишити знижку на весь чек? Власник просив фразу «не дійсний на
   Add a Frozen Backup Account» — без ознаки вона буде неправдою.
3. **Термінал на головній.** Переносити існуючу секцію вгору (дублювання немає)
   чи лишити короткий варіант унизу теж? Зараз у ТЗ — перенести, без дубля.

---

## 4. Формат звіту

`docs/reports/backlog-round3-report.md`:

- таблиця «пункт → коміт → що змінено → як перевірено»;
- скріншоти до/після для B, F, G, J, K;
- для D — «було/стало» сум на конкретному плані;
- для H — запит до БД до і після бекфілу;
- список того, що **не** зроблено, з причиною (не «не встиг», а «заблоковано
  рішенням X»).

Якщо пункт неможливо зробити без рішення власника — **зупинись і спитай**,
не роби навмання. Це стосується насамперед C і D5.
