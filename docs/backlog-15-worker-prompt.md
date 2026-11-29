# Воркер-промпт: оффери з фото, редизайн Trading Accounts, підпис + видача сертифікатів

> Один послідовний промпт. Виконуй **пакети в порядку §2**, окремий коміт на кожен пакет.
> Якщо чогось немає в цьому документі — це поза скоупом. Не «покращуй» сусідній код.

---

## §0. Що в цьому документі

Три правки від власника продукту:

1. **Оффери** — не з'являються навіть увімкнені; потрібне фото-банер, превью до публікації,
   видалення, і прибрати `Tone`.
2. **Trading Accounts** — повний редизайн вкладки: один акаунт має займати всю ширину
   (зараз він маленький у двоколонковій сітці), а кілька — вміщатися всі разом.
3. **Підпис** — інтегрувати новий підпис у наявні сертифікати; плюс дати адмінці можливість
   видавати сертифікати будь-якого типу для тестів.

Для кожного пункту: **симптом → причина (файл:рядок) → що зробити → як приймати**.
Причини вказані там, де я їх перевірив по коду; де не перевіряв — так і написано, і тоді
спершу відтвори, потім прав.

### Референси (вкладення до задачі)

| # | Файл | Що з нього брати |
| - | ---- | ---------------- |
| 1 | `docs/backlog-15-assets/01-offers-admin-now.png` | Поточний стан адмінки **Offers**: порожня таблиця + форма без превью, з полем `Tone` |
| 2 | `docs/backlog-15-assets/02-accounts-target-hero.jpg` | **Цільовий дизайн** картки одного акаунта (hero-варіант) |
| 3 | `docs/backlog-15-assets/03-accounts-grid-now.jpg` | Поточна двоколонкова сітка з двома breached-акаунтами — цю поведінку (усі акаунти видно, прогрес-бари, breach-причина, `Reset −20%`) зберегти |
| 4 | `docs/backlog-15-assets/signature.png` | Новий підпис CEO (копія оригіналу) |

Усі чотири файли вже лежать у репо — відкривай локально, шляхи на кшталт `D:\Dowloads\…`
не використовуй.

---

## §1. Жорсткі правила

1. **Один пункт = один сенс.** Не змішуй рефакторинг із правкою поведінки в одному коміті.
2. **Не додавай npm-залежностей.** Іконки — `lucide-react`, графіки — наявний `recharts`
   (але в картці акаунта він не потрібен, див. §2.3).
3. **Не змінюй `app/globals.css`** і глобальні токени. Використовуй наявні:
   `--background #070b16`, `--card #111a2d`, `--primary #4388ff`, `--highlight #55d6e8`,
   `--nebula-violet #9466ff`, `--muted-foreground #8fa3c4`, `--border #223052`, `--danger #f43f5e`.
4. **Ніяких destructive-міграцій.** Нові колонки — тільки `ADD COLUMN IF NOT EXISTS`.
   Колонку `PromoOffer.tone` **не видаляй** (див. §1.4).
5. **Будь-яка зміна схеми їде через `prisma/sql/*.sql`** + запис у `PRODUCTION_MIGRATIONS`
   (`scripts/production-migration-executor.ts`) з postcondition. `prisma db push` у прод не
   використовується — див. `scripts/db-migrate-prod.cjs` у шапці.
6. **Превью має бути буквально тим самим компонентом**, що бачить трейдер. Не «схожий
   блок» — інакше WYSIWYG брехливий (див. §1.2).
7. **Не показуй вигаданих метрик.** Якщо в дизайні є елемент, під який немає даних — або
   підпиши його чесно тим, що реально рахуєш, або не рендер його (див. §2.3).
8. **Кожна правка поведінки → регресійний тест** у `scripts/*.test.ts` (стиль проєкту:
   `node --test` через `scripts/run-db-free-tests.cjs`, без БД, фейкові залежності).

---

## §2. Порядок пакетів

| Пакет | Пункти | Тема | Ризик |
| ----- | ------ | ---- | ----- |
| 1 | 1.0–1.4 | Оффери: причина невидимості, фото-банер, превью, видалення, мінус `Tone` | високий (БД + завантаження файлів) |
| 2 | 2 | Редизайн Trading Accounts + щільність під кількість акаунтів | середній (тільки UI) |
| 3 | 3, 3.1 | Новий підпис у сертифікатах + ручна видача з адмінки | середній |

Пакет 1 роби першим — він єдиний змінює схему БД. Пакети 2 і 3 від нього не залежать
і можуть іти в будь-якому порядку після нього.

---

# ПАКЕТ 1 — ОФФЕРИ

## 1.0. Чому оффер «не з'являється»

Спершу **відтвори**, потім прав. Перевірені факти:

1. **Чекбокс `Active` у формі за замовчуванням вимкнений.**
   `components/admin/offers-management.tsx:41` — `useState(false)`; на скріншоті №1 він
   справді порожній. Далі `app/api/admin/offers/route.ts:102` — `active: body.active === true`.
   Тобто оффер створюється **чернеткою**, якщо людина не помітила галочку внизу форми.
   А картка в сайдбарі показує тільки `active` (`lib/offers/active.ts:6-11`).
   **Це найімовірніша причина «не з'являється».**
2. **Архівовані оффери ховаються за замовчуванням**: `offers-management.tsx:98` —
   `offers.filter((o) => showArchived || !o.archivedAt)`. Кнопка `Show archived` міняє
   підпис на `Showing archived`, але це неочевидно.
3. **Колонка `Status` бреше**: `offers-management.tsx:139` показує `Scheduled` для будь-якого
   неактивного оффера — навіть якщо він не запланований, а просто чернетка.
4. **До 28.11.2026 таблиці `PromoOffer` у проді не існувало взагалі** — міграцію
   `promo-offers.sql` застосовано 28.11. Якщо оффер пробували створити раніше, `POST`
   падав на відсутній таблиці. Зараз таблиця є (перевірено: `_pft_migrations` = 21 рядок).

**Що зробити (окремий маленький коміт перед 1.1):**

1. `active` у формі — `useState(true)`. Чекбокс підписати `Publish immediately`, а не `Active`.
2. Колонку `Status` зробити правдивою, три стани: `Live` / `Draft (not published)` /
   `Scheduled (starts …)` / `Archived`. Логіку статусу винеси в чисту функцію
   `lib/offers/status.ts` → `offerStatus(offer, now)` і покрий тестом.
3. Під таблицею, якщо є невидимі оффери, рядок-підказка: «N offer(s) exist but will not
   appear in the sidebar: 2 drafts, 1 archived». Рахується з того ж масиву.
4. Кнопку `Show archived` заміни на чекбокс `Include archived` з тим самим станом.

**Як приймати.** Створи оффер, не чіпаючи чекбокс → він одразу `Live` і видно в сайдбарі.
Зніми чекбокс → `Draft (not published)`, у сайдбарі не видно, у підказці він порахований.

---

## 1.1. Фото-банер для оффера

### Розмір і формат (це те, що просив власник — вписати у форму як довідку)

| Параметр | Значення |
| -------- | -------- |
| Співвідношення сторін | **2:1** (обов'язково) |
| Рекомендований експорт | **928 × 464 px** (4× від місця показу, чітко на Retina) |
| Абсолютний мінімум | **464 × 232 px** (нижче — буде мильно) |
| Максимальний розмір файлу | **2 MB** |
| Формати | PNG, JPEG, WebP. **SVG заборонено** (XSS через вбудований `<script>`) |
| Де показується | сайдбар 256 px − `px-3` → картка **232 px** завширшки, банер **232 × 116 CSS px** |
| Кроп | `object-cover`, центр; інше співвідношення обрізається по центру |

У формі під інпутом файлу — один рядок довідки саме з цими числами. Якщо завантажене
зображення має інше співвідношення (допуск ±5%), показати попередження:
`Your image is 16:9 — it will be cropped to 2:1 in the sidebar.` (не блокувати).

### Сховище

Зовнішнього стореджу в проєкті немає (перевірено: ні `@vercel/blob`, ні S3, ні upload-роутів).
Тому **байти в БД**, окремою колонкою — це найдешевше і не потребує нових env-змінних.

`prisma/schema.prisma`, модель `PromoOffer` — додати:

```prisma
  /// Banner bytes, served by GET /api/offers/[id]/image. Never returned in JSON.
  imageBytes     Bytes?
  imageMimeType  String?
  imageWidth     Int?
  imageHeight    Int?
  imageUpdatedAt DateTime?
```

Міграція `prisma/sql/promo-offer-image.sql`:

```sql
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageBytes" BYTEA;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageMimeType" TEXT;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageWidth" INTEGER;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageHeight" INTEGER;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageUpdatedAt" TIMESTAMP(3);
```

Зареєструвати в `PRODUCTION_MIGRATIONS` **після** `promo-offers.sql`, postconditions —
`columnExists('PromoOffer', 'imageBytes')` + `columnExists('PromoOffer', 'imageUpdatedAt')`.
Позиція в маніфесті важлива: виконавець іде зверху вниз і зупиняється на першій
незадоволеній умові.

### API

**`POST /api/admin/offers/[id]/image`** — `requireAdmin()`, `multipart/form-data`, поле `file`.
- 2 MB максимум → `413` з людським текстом.
- Перевіряти **магічні байти**, не `Content-Type`:
  PNG `89 50 4E 47`, JPEG `FF D8 FF`, WebP `52 49 46 46 … 57 45 42 50`.
  SVG і все інше → `415`.
- Ширину/висоту дістань з заголовків (PNG — IHDR, байти 16..24; JPEG — SOF-маркер;
  WebP — VP8/VP8L/VP8X). Якщо не вдалося — `imageWidth/Height = null`, не падай.
- Відповідь `{ ok: true, width, height, bytes, updatedAt }`.

**`DELETE /api/admin/offers/[id]/image`** — обнуляє всі пʼять колонок.

**`GET /api/offers/[id]/image`** — **без авторизації**, навмисно:
- сайдбар ходить із trader-сесією, а превью в адмінці — з admin-сесією; якщо повісити
  `requireTrader`, превью в адмінці зламається;
- це маркетинговий банер, не персональні дані.
- `Content-Type` — тільки з білого списку (`image/png`, `image/jpeg`, `image/webp`),
  `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`.
- `Cache-Control: public, max-age=31536000, immutable`; байти інвалідуються через `?v=`,
  а не через заголовки. 404, якщо байтів немає.

### Форма в адмінці

- `<input type="file" accept="image/png,image/jpeg,image/webp">` + кнопка `Remove image`.
- Локальне превью через `URL.createObjectURL(file)` **до** завантаження; після створення
  оффера — реальний `POST` файлу (створив → залив → `load()`).
- У таблиці офферів — мініатюра 40×20 або іконка `ImageOff`, якщо фото немає.
- `GET /api/admin/offers` **не має** віддавати `imageBytes` (це JSON). Віддавай
  `hasImage: boolean` і `imageUpdatedAt`.

### Картка в сайдбарі

`components/dashboard/promo-offer-card.tsx` — якщо `offer.hasImage`:

```tsx
<a href={`/api/offers/${offer.id}/click`} …>
  <div className="aspect-[2/1] w-full overflow-hidden rounded-t-[12px] bg-background">
    <img src={`/api/offers/${offer.id}/image?v=${offer.imageUpdatedAt}`} alt=""
         width={232} height={116} className="size-full object-cover" />
  </div>
  <div className="p-3">…title / body / CTA…</div>
</a>
```

`alt=""` навмисно: заголовок оффера стоїть поруч, дублювати його для скрінрідера не треба.
Висота картки стає `auto` замість `h-24`; градієнтний блок лишається тільки коли фото немає.

**`ActiveOffer`** (`lib/offers/active.ts:3`) розшир: `hasImage: boolean`, `imageUpdatedAt: string | null`.
`targetUrl` там досі **не** віддається — не ламай це.

**Як приймати.** Завантаж 928×464 → у сайдбарі рівно 232×116, без розтягування; завантаж
16:9 → попередження у формі + центральний кроп у картці; завантаж `.svg` → 415.

---

## 1.2. Превью оффера до публікації

**Правило:** превью рендерить **той самий** компонент, що і сайдбар. Тому спершу рефактор:

1. З `promo-offer-card.tsx` витягни чисту презентаційну частину:
   ```tsx
   export function OfferCardView({ offer }: { offer: ActiveOffer }) // без fetch, без useEffect
   ```
   `PromoOfferCard` = `fetch` + `<OfferCardView offer={offer} />`. Поведінка не змінюється.
2. В `offers-management.tsx` — двоколонкова розкладка форми: зліва поля, справа
   **sticky** панель `Preview` шириною рівно **232 px** з `<OfferCardView>` на основі
   draft-стану (title/body/ctaLabel/фото), підпис: `This is exactly what traders see.`
3. Під превью — рядок `Visibility:` з тим самим `offerStatus()`, що і в таблиці
   (`Live` / `Draft` / `Scheduled` / `Archived`), щоб адмін бачив, чи взагалі щось побачить.
4. Превью не має бути клікабельним (це не посилання) — `<div>`, не `<a>`; інакше клік
   у формі запише фейковий клік в аналітику.

**Як приймати.** Змінюєш заголовок у формі → превью оновлюється по символу; вибираєш файл →
банер з'являється в превью до натискання `Create offer`; превью 1:1 з тим, що потім у сайдбарі.

---

## 1.3. Видалення оффера

**Обмеження, яке не можна ігнорувати:** `PromoOfferEvent.offer` має `onDelete: Restrict`
(`prisma/schema.prisma:570`). Жорстке видалення оффера з кліками/покупками впаде на FK.
І навіть якби не впало — це знищило б атрибуцію виторгу (`PromoOfferEvent.orderId`).

**Що зробити.**

`DELETE /api/admin/offers/[id]` (`requireAdmin()`):
- Порахуй `clicks` і `purchases` (той самий `groupBy`, що в `GET`).
- `clicks + purchases > 0` → **`409`** `{ error, clicks, purchases, hint: 'Archive this offer instead — deleting it would drop its attribution history.' }`.
- Інакше — `prisma.promoOffer.delete({ where: { id } })` (фото їде разом із рядком).

UI: кнопка-іконка `Trash2` у колонці `Actions` → підтвердження на наявних примітивах
`Dialog`/`DialogContent`/`DialogFooter` з `components/ui/dialog.tsx` (окремого `ConfirmDialog`
у проєкті немає, новий не заводи) з текстом
`Delete "<title>"? This cannot be undone.` Якщо прийшов 409 — показати повідомлення
й кнопку `Archive instead`, яка робить наявний `PATCH { archive: true }`.

**Як приймати.** Оффер без кліків видаляється і зникає з таблиці; оффер із кліком
не видаляється, показує причину і пропонує архів.

---

## 1.4. Прибрати `Tone`

- Видалити `<select>` і `useState('blue')` з `offers-management.tsx` (рядки 38, 182–189).
- Прибрати `tone` з тіла `POST` (`offers-management.tsx:68`).
- **Колонку в БД не видаляй** — вона `@default("blue")`, існуючі рядки лишаються валідними,
  а `scripts/promo-offers.test.ts:13` будує фікстуру з `tone`. Видалення колонки = зайва
  міграція + правка тестів без користі.
- У `POST`/`PATCH` поле `tone` зроби **необовʼязковим** і таким, що ігнорується, якщо не
  передане. Наявну валідацію (`blue|green|violet`) залиш для legacy-клієнтів.
- Картка: замість `TONES[tone]` — один брендовий градієнт
  `from-primary/25 via-nebula-violet/10 to-highlight/10 border-primary/30`.

**Як приймати.** У формі немає поля `Tone`; створення працює; старі оффери рендеряться
тим самим брендовим градієнтом.

---

# ПАКЕТ 2 — РЕДИЗАЙН TRADING ACCOUNTS

## 2.1. Проблема

Зараз сітка завжди двоколонкова: `components/dashboard/accounts-view.tsx:545` —
`className="mt-6 grid gap-4 lg:grid-cols-2"`. Людина з одним челенджем бачить картку на
пів екрана, збоку — порожнеча. Це виглядає як недороблений дашборд, а не як «у мене
один робочий акаунт».

Дизайн-ціль (скріншот №2) — це **hero-стан**: картка на всю ширину контейнера
(`max-w-7xl`), великі цифри, sparkline праворуч, планетарне світло знизу-справа.

## 2.2. Правило щільності

Кількість видимих (після фільтра) акаунтів визначає розмір картки. **Ніколи не ховай
акаунти через розмір** — краще дрібніше, але всі.

| Параметр | `hero` (1) | `standard` (2–4) | `compact` (5+) |
| --- | --- | --- | --- |
| Сітка | `grid-cols-1` | `sm:grid-cols-1 lg:grid-cols-2` | `sm:grid-cols-2 xl:grid-cols-3` |
| Падінг картки | `p-6` | `p-5` | `p-4` |
| ID акаунта | `text-xl font-semibold font-mono` | `text-base` | `text-sm` |
| Значення метрик | `text-[26px]` | `text-[18px]` | `text-[15px]` |
| Sparkline | 240×64 | 120×36 (ховати < `xl`) | немає |
| Прогрес-бари | повні, з підписами | повні, з підписами | 2 px, підпис тільки в `title` |
| Кнопки дій | повні підписи | повні підписи | іконки + `aria-label`/`title` |
| Breach-текст | повний | повний | `line-clamp-2` |

Розгорнута аналітика (`View Analytics`) у `standard`/`compact` — картка отримує
`lg:col-span-2` (або `xl:col-span-3`), щоб список угод не тулився в півкартки.

Визначення щільності — **чиста функція**, не inline-тернарники:
`lib/dashboard/account-card-view.ts` → `densityFor(count: number): 'hero' | 'standard' | 'compact'`.
Покрий тестом (0 → `hero`, 1 → `hero`, 2 → `standard`, 4 → `standard`, 5 → `compact`).

## 2.3. Анатомія картки (зверху вниз)

Роздільники — `border-t border-border/60` між кожним блоком, як на дизайні.

**Рядок 1 — ідентифікація**
- `#PFT-3K-29383` — `displayId` (`customName` + `#displayId` поруч, якщо задано;
  `RenameControl` лишається).
- Пігулка платформи: `PFT LIVE` з пульсуючою крапкою (`account.platform`).
- Пігулка фази: `FUNDED` (зелена крапка, `phaseLabel`; для breached — червона, `--danger`).
- Праворуч — чип прогресу: іконка `Target` + `{Math.round(profitProgress*100)}% to target`.
  **Не пиши `83% account`**, як на макеті: такого показника в даних немає, а `profitProgress`
  рахує саме рух до цілі. Підпис має бути правдивий. Якщо `profitProgress === null` —
  чип не рендериться взагалі (ні `0%`, ні `—`).

**Рядок 2 — гроші** (4 колонки + sparkline)
| Підпис | Джерело |
| ------ | ------- |
| `INITIAL CAPITAL` | `startingBalance` |
| `BALANCE` | `balance` |
| `EQUITY` | `equity` |
| `NET PNL` | `netPnl` + `netPnlPct` у дужках, колір за знаком |

Sparkline — **власний SVG**, не `recharts`: у сітці з 6+ карток `ChartContainer` дає зайвий
рендер і `ResizeObserver` на кожну. Кумулятивна сума `trades[account.id].pnl`, `polyline`
+ `linearGradient`-заливка під нею + крапка в кінці. Якщо угод немає — плоска лінія
на рівні `startingBalance`, без крапки.

**Рядок 3 — ліміти** (4 колонки, кожна з іконкою)
| Підпис | Значення |
| ------ | -------- |
| `Profit Target` | `startingBalance * profitTargetPct` |
| `Daily Drawdown Limit` | `startingBalance * dailyLossLimitPct` |
| `Max Trailing Loss` | `startingBalance * maxDdLimitPct` |
| `Status` | пігулка з `statusLabel` |

Іконки: `Crosshair`, `CalendarClock`, `BarChart3` (усе з `lucide-react`).

**Рядок 4 — дії** (як зараз, але в стилі дизайну)
- `Open in Terminal` — primary-стиль (як на макеті: синя рамка, легкий `bg-primary/10`),
  іконка `Terminal`. Для `status === 'ARCHIVED'` — неактивний текст, як зараз
  (`accounts-view.tsx:369-372`).
- `Credentials` — secondary, іконка `KeyRound`.
- `View Analytics` — secondary, іконка `BarChart3` + `ChevronDown` з обертанням.
- `Reset` / `Reset −N%` — тільки для breached, зелена рамка, логіка `account.reset` **без змін**.

**Стан-банери** (не видаляй, вони важливі): breach (`breachReason`) і risk-review
(`riskReview || unresolvedFx > 0 || openValuationRisk`) — як зараз, але з токенами
`--danger` / amber.

**Фон сторінки** — `<SpaceBackground variant="planet" />` замість поточного варіанту
`grid`: планетарне світло знизу-справа вже реалізоване (`space-background.tsx`), це
рівно те, що на макеті. Нічого нового малювати не треба.

## 2.4. Що зберегти без змін (це легко зламати)

- `useAccounts` + полінг раз на 10 с (`accounts-view.tsx:484-488`).
- Deep-link `?reset=<accountId>` → `ResetAccountDialog` (`accounts-view.tsx:490-493`).
- `CredentialsModal` з копіюванням полів.
- Фільтри з лічильниками: `Current / Active / Funded / Archived-Breached` і семантику
  `current = accounts.filter(a => a.category !== 'archived')`.
- `Suspense`-обгортку в `accounts-shell.tsx` (`useSearchParams` без неї ламає статичний шел).
- `RenameControl` і `useAccounts.setState` після перейменування.

## 2.5. Приймання

1. Один акаунт → картка на всю ширину `max-w-7xl`, цифри великі, sparkline є.
2. Два акаунти → дві колонки, обидва видно без скролу по горизонталі.
3. Шість акаунтів → три колонки на `xl`, усі шість видно, нічого не обрізане.
4. Перемикання фільтрів міняє щільність (1 у `Funded` → hero).
5. Breached-акаунт показує причину і `Reset −20%`, як на скріншоті №3.
6. Скріншоти всіх трьох щільностей → `docs/accounts-redesign-evidence/`.

---

# ПАКЕТ 3 — ПІДПИС І ВИДАЧА СЕРТИФІКАТІВ

## 3.0. Новий підпис

### Що є зараз (перевірено)

`lib/certificates/render.ts:37-45` читає `assets/certificates/signature.png`, бере ширину з
IHDR, рахує висоту як `300 * h / w` і вставляє:

```
<image href="…" x="440" y="${880 - height}" width="300" height="${height}"/>
<line x1="440" y1="896" x2="740" y2="896" …/>   ← лінія підпису
<text x="590" y="928">Andry Pihii</text>          ← імʼя
```

Поточний файл: **600 × 273**, чорнило **біле** (середня яскравість ~246), прозорий фон,
рендериться 300 × 137, `y = 743`.

### Новий файл — і три пастки

Файл лежить у репо: **`docs/backlog-15-assets/signature.png`** (копія оригіналу
`D:\Dowloads\signature.png`, 48 571 байт) — працюй із копією, щоб шлях не залежав від машини.

Метрики оригіналу: **628 × 797**, чорнило **чорне** (середня яскравість ~17), прозорий фон,
чорнило займає лише `(37, 277) – (628, 689)` = **591 × 412**.

1. **Вона чорна.** Фон сертифіката — `#050A15 → #02060E` (темний). Чорний підпис на ньому
   **невидимий**. Якщо просто скопіювати файл — підпис зникне, і це буде важко помітити
   на маленькому превью.
2. **Вона майже квадратна.** При `width=300` висота стане `381` — майже втричі вище за
   поточні 137. Верх підпису опиниться на `y = 499` і накриє імʼя (`y=584`), суму для
   PAYOUT (`y=686`) та `accountLabel` (`y=750`).
3. **Половина полотна — порожнеча.** Зверху 277 px прозорих (35% висоти), знизу 108 (13%),
   чорнило займає лише 591 × 412 із 628 × 797. Без обрізки підпис «попливе» вгору
   й займе неправильне місце відносно лінії.

### Що зробити

Один раз, офлайн (не в рантаймі), підготувати ассет:

1. Обрізати до чорнила: `(37, 277, 628, 689)` → **591 × 412**.
2. Перефарбувати чорнило у `#EDF0F7`, **зберігши альфу** (не інверсія RGB, а саме
   перефарбування: `r=g=237, b=247` там, де `a > 0`). Альтернатива — інверсія яскравості
   з тим самим результатом.
3. Додати **10 px прозорого поля справа**: хвіст підпису впирається в `x = 628`, тобто
   обрізаний краєм полотна. Після обрізки + падінгу — **601 × 412**.
4. Зберегти PNG-24 з альфою: `assets/certificates/signature.png`. Сирець — у
   `assets/certificates/signature-source.png` (конвенція репо вже така).
5. Перевірити перед комітом: середня яскравість непрозорих пікселів **> 230**,
   alpha-bbox = усе полотно (тобто обрізано), розмір файлу **< 200 KB**.

### Геометрія в SVG

Збережи принцип `y = 880 - height`, але зменш ширину, щоб не залізти на сусідні рядки:

| | Було | Стало |
| --- | --- | --- |
| width | 300 | **240** |
| height | 137 | **≈ 165** (`240 * 412 / 601`) |
| x | 440 | **470** (центр 590) |
| y | 743 | **≈ 715** (`880 - height`) |

Обовʼязково: **клампнути `accountLabel`** (`render.ts:167`), бо він на `y=750` і при
довгому `challengeType` дістане до підпису. Додай `textLength="330" lengthAdjust="spacingAndGlyphs"`
для лейблів довших за 24 символи (124 + 330 = 454 < 470).

**Не рухай** лінію (`y=896`), імʼя (`y=928`) і `CEO` (`y=954`) — вони вже вирівняні.

### Тести

**Спершу підключи наявний тест до сюїти.** `scripts/certificates.test.ts` існує і проходить
(7/7), але його **не запускає жоден npm-скрипт**: у `package.json` немає ні `test:certificates`,
ні згадки `certificates` у `test:unit`. Тобто зараз зміна підпису взагалі нічим не
перевіряється. Додай `"test:certificates": "node scripts/run-db-free-tests.cjs --import tsx --test scripts/certificates.test.ts"`
і встав його в ланцюжок `test:unit` (поруч із `test:archive`).

Далі в `scripts/certificates.test.ts`:
1. `signature.png` — IHDR-розміри: ширина 601 ± 2, висота 412 ± 2, співвідношення 1.45 ± 0.05.
2. У згенерованому SVG: `width="240"`, і `y + height <= 880` (підпис не перетинає лінію).
3. Наявний тест `SVG embeds the Inter font and the signed image` має лишитись зеленим.

Перевірку кольору (п.5 вище) зроби одноразовим скриптом і **впиши виміряні числа в тіло
коміту** — у тестах не залеж від `sharp`/`pngjs`, бо вони не є прямими залежностями проєкту.

### Приймання

Відрендерити всі 5 типів (`PHASE_1`, `PHASE_2`, `FUNDED`, `PAYOUT`, `VERIFICATION`) +
`REVOKED`, зберегти PNG у `docs/certificate-evidence/`, очима перевірити: підпис білий,
не обрізаний, не перекриває `accountLabel`, сидить на лінії.

---

## 3.1. Ручна видача сертифікатів з адмінки (для тестів)

Зараз сертифікати видаються тільки автоматично — `ensureCertificatesForUser()`
(`lib/certificates/issue.ts:24`), за реальними досягненнями. Адмінка вміє лише відкликати
(`app/api/admin/certificates/[publicId]/revoke/route.ts`). Для тестів потрібна ручна видача
будь-якого з 5 типів.

### API

**`POST /api/admin/certificates`** — `requireAdmin()`.

```ts
type Body = {
  trader: string        // email (case-insensitive) або userId
  type: CertificateType // PHASE_1 | PHASE_2 | FUNDED | PAYOUT | VERIFICATION
  accountId?: string    // необов'язково, для лейблу акаунта
  amount?: number       // тільки для PAYOUT
  displayName?: string  // перекрити імʼя (для тестів «довге імʼя»)
}
```

Правила:
- Трейдера шукати `prisma.user.findFirst({ where: { OR: [{ id: trader }, { email: { equals: trader, mode: 'insensitive' } }] } })`;
  не знайдено → `404`.
- `eventKey = 'admin:' + type + ':' + crypto.randomUUID()` — щоб можна було видати
  **повторно** й кілька разів (unique-ключ `(userId, type, eventKey)` цьому не заважає).
  **Не** використовуй фіксований `'admin-test'`: друга видача того ж типу впаде на unique.
- `publicId` — через `newPublicId()`; **експортуй** її з `lib/certificates/issue.ts`
  (зараз вона приватна), не дублюй генератор.
- `issuedAt = new Date()`, `displayNameMode = 'PROFILE'` (або `'KYC'`, якщо є
  `legalName` + `certificateNameConsentAt`).
- `amount` зберігати не треба: `payoutAmountValue` бере його з `Payout`. Для тестового
  PAYOUT без payout-запису сума не відрендериться — це нормально, але **попередь у UI**
  підписом «PAYOUT without a payout record renders the generic body text».
- Відповідь `{ publicId, renderUrl: '/api/certificates/{publicId}/render' }`.
- Якщо пишеш `AuditLog` — `action: 'CERTIFICATE_ISSUED_MANUALLY'`, `metadata` з типом і
  трейдером. `AuditLog.action` — вільний `String`, обмежень немає.

**`GET /api/admin/certificates?trader=<email|id>`** — список сертифікатів трейдера:
`publicId`, `type`, `status`, `issuedAt`, `manual: eventKey.startsWith('admin:')`,
`renderUrl`. Для таблиці в адмінці.

### UI

1. `components/admin/admin-desk.tsx`: у `SECTIONS` (рядок 55) додати
   `{ id: 'certificates', label: 'Certificates' }` і рендер
   `{section === 'certificates' ? <CertificatesPanel /> : null}` поруч із `offers` (рядок 552).
2. `components/admin/certificates-panel.tsx`:
   - Інпут `Trader email`, селект типу (5 значень), опційні `Account ID` і `Amount`.
   - Кнопка `Issue certificate` → `POST`, далі перезавантаження списку.
   - Під формою — inline-превью: `<img src={renderUrl} className="w-full max-w-xl rounded-lg border border-border" />`
     (роут `render` публічний, тому картинка просто працює).
   - Таблиця сертифікатів трейдера: тип, статус, дата, `manual`-бейдж, `Revoke` для
     `VERIFIED` (наявний роут, `reason` обовʼязковий).
3. Порожній стан: `No certificates for this trader yet.` — без фальшивих рядків.

### Приймання

1. Ввести email тестового трейдера, видати `FUNDED` → сертифікат зʼявляється в таблиці
   з бейджем `manual`, превью рендериться з новим підписом.
2. Видати той самий тип ще раз → створюється **другий** сертифікат (різні `publicId`).
3. Відкликати → статус `REVOKED`, у рендері зʼявляється бейдж `REVOKED`.
4. Неіснуючий email → `404` з людським текстом, форма не падає.

---

## §4. Визначення готовності

Перед кожним пушем:

```bash
npx tsc --noEmit
npm run lint          # 0 errors (warnings — наявні, нових не додавай)
npm run test:unit     # exit 0
npm run build         # exit 0
```

`npm run test:unit` вважається зеленим тільки якщо в ньому тепер є `certificates` — див. §3.0.
Раніше цей тест не запускався взагалі, і саме тому зміна підпису могла пройти повз CI.

Після пушу — **обовʼязково**:

```bash
npm run db:migrate:prod                      # read-only звіт (без --mode нічого не змінює)
npm run db:migrate:prod -- --mode apply      # тільки якщо є pending
```

`PromoOffer.imageBytes` без застосованої міграції = 500 на адмінці офферів і на картці
в сайдбарі. Міграцію застосовуй **до** того, як вважати пакет 1 готовим.

## §5. Поза скоупом

- Сторінка `/live-notes`, реальний реалтайм, WebSocket.
- Рефакторинг `useAccounts`, серверні обчислення лімітів.
- Зміна автоматичної видачі сертифікатів (`ensureCertificatesForUser`) — ручна видача
  йде **поруч**, не замість.
- Будь-які зміни в `app/globals.css`, темна/світла тема, нові npm-пакети.
- Архівування/пагінація акаунтів, нові фільтри.
