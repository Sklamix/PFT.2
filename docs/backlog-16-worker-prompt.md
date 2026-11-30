# Промпт для виконавця: кроки під карткою розміру + чистий бар акаунта

> Це єдиний документ, за яким ти працюєш. Він самодостатній: не шукай додаткових
> інструкцій, не вигадуй фіч поза ним і не «покращуй» сусідній код.
> Якщо щось у документі суперечить коду — пріоритет такий: **1) цей файл,
> 2) `CLAUDE.md` + `DESIGN.md`, 3) існуючий код**. Суперечність зафіксуй у PR-описі,
> не вирішуй мовчки.

---

## 0. Контекст

**Продукт:** PFT.2 — prop-trading платформа. Екран покупки челенджу («Pick your capital.
Pick your path.») — головна конверсійна поверхня. Той самий компонент рендериться
**у двох місцях**: на лендінгу та всередині термінала, коли трейдер тисне `New Challenge`.

**Стек:** Next.js 16 (App Router) + React 19 + TypeScript, Tailwind v4, Zustand,
Prisma + Postgres (Neon), деплой Vercel. **У цій сесії нічого не деплоїш і не пушиш у `main`.**

**Файли, з якими працюєш:**

| Файл | Роль |
|---|---|
| `components/challenge-calculator.tsx` | увесь екран покупки: картки розміру, правила, ціна, CTA |
| `components/segmented-control.tsx` | наявний перемикач (лишається для мобілки та drawdown) |
| `components/terminal/TerminalWorkspace.tsx` | `AccountBar` — верхня смуга термінала (правка 2) |
| `app/globals.css` | сюди йде CSS анімації чипів (розділ 2.4) |
| `lib/challenges.ts` | `ACCOUNT_TIERS`, `CHALLENGES`, `STATIC_DRAWDOWN_PREMIUM`, форматери |

**Референси** (лежать у репо, відкривай локально, не шукай у `D:\Dowloads`):

| # | Файл | Що з нього брати |
|---|---|---|
| 1 | `docs/backlog-16-assets/01-evaluation-type-now.png` | Як зараз виглядає `Evaluation type` — цей блок переїжджає під картки |
| 2 | `docs/backlog-16-assets/02-calculator-now.png` | Поточний екран цілком: синім обведено блок, який прибираємо з правого боку, і стрілки `STEPS` під картки — куди він має переїхати |
| 3 | `docs/backlog-16-assets/03-terminal-account-bar.png` | Термінал у стані `New Challenge`; обведено селектор акаунта, який там не потрібен |

**Перед першим рядком коду обов'язково:**

1. Прочитай `AGENTS.md`, `CLAUDE.md`, `DESIGN.md` у корені.
2. Прочитай `node_modules/next/dist/docs/` — у цій версії Next.js є breaking changes
   відносно твоїх тренувальних даних. Не пиши код «по пам'яті».
3. Запусти `npm run dev`, відкрий `/` і термінал → `New Challenge`. Обидва місця
   рендерять один компонент, і правка має виглядати добре **в обох**.

---

## 1. Жорсткі правила (порушення = робота не приймається)

1. **Схема БД не змінюється.** Жодних `prisma/schema.prisma`, `prisma/sql/*.sql`.
2. **Не чіпай** ціноутворення (`app/api/pricing`, `lib/pricing/*`), `CheckoutModal`,
   вебхуки, білінг, `middleware.ts`. Ці дві правки — суто презентаційні.
3. **Кольори — тільки з `DESIGN.md` / CSS-змінних.** Для підсвітки кроків беремо
   `--highlight` = `#55d6e8` (aurora cyan). Не вигадуй нових hex.
4. **Жодного `any`, жодного `@ts-ignore`.** `npx tsc --noEmit` мусить бути чистий.
5. `npm run lint` — **0 errors** (попередження не додавати).
6. UI — **англійською**. Коментарі в коді — англійською, коротко, по суті.
7. Один commit на одну правку: `feat(calculator): …`, `fix(terminal): …`.
8. **Не переписуй** файл цілком, якщо можна змінити функцію. Діф має читатися.
9. Нові npm-залежності **не додаються**. Анімація — CSS + `useState`, без framer-motion.

---

## 2. Правка 1 — `Evaluation type` переїжджає під картки розміру

### 2.1 Що зараз

`components/challenge-calculator.tsx`:

- **Рядок 202** — шапка картки: `grid gap-6 border-b border-white/10 p-5 sm:p-7 lg:grid-cols-[1fr_auto]`.
  Ліва колонка — картки розміру, права — блок `Evaluation type`.
- **Рядки 203–255** — ліва колонка: підпис `Account size`, `role="radiogroup"` з п'ятьма
  картками (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-5`), під ними нотатка про waitlist.
- **Рядки 256–267** — права колонка: `SegmentedControl` з `TYPE_OPTIONS` (`1-Step Challenge` /
  `2-Step Evaluation`), який і прибираємо з правого боку.
- **Рядки 111–118** — ціна: `basePrice` рахується тільки для **поточного** `type`,
  тому картки розміру не знають, скільки коштує інший тип.
- **Рядки 220–242** — картка розміру: `home-price-card`, всередині розмір (`$10k`) і ціна (`$67`).

Проблема не в самому перемикачі, а в тому, що він **відірваний від карток**: людина
обирає розмір зліва, потім шукає очима перемикач справа, і ціна в картці тихо змінюється
без пояснення, чому саме стільки.

### 2.2 Куди рухаємось

Прибрати праву колонку. `Evaluation type` більше не окремий блок — він **розкривається
під тією карткою розміру, на яку наведено мишку**: згори `1-Step`, під ним `2-Step`,
обидва під нахилом, з голубим свіченням. Кожна картка має свою пару.

```
┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
│   $1k    │ │   $3k    │ │   $5k    │ │  $10k    │ │  $25k    │
│   $16    │ │   $30    │ │   $39    │ │   $67    │ │   $170   │
│  2-step  │ │  2-step  │ │  2-step  │ │  2-step  │ │  2-step  │
└──────────┘ └──────────┘ └──────────┘ └────┬─────┘ └──────────┘
                                            │  ← наведення
                                    ╱─────────────╲
                                   │  1-Step $59  │   ← нахил −6°
                                    ╲─────────────╱
                                      ╱─────────────╲
                                     │ 2-Step $67   │  ← нахил +5°
                                      ╲─────────────╱
```

Три вимоги, які легко зіпсувати:

1. **Нічого не стрибає.** Висота під чипи зарезервована заздалегідь, інакше при
   наведенні картки роз'їжджаються і курсор «тікає» з картки — класичний hover-джитер.
2. **Нахил, а не прямий кут.** Чипи розкриваються віялом, а не рівною колонкою.
3. **Стан видно без мишки.** Пара чипів під **вибраною** карткою відкрита постійно,
   інакше після зняття правої колонки людина взагалі не бачить, який тип у неї обраний.

### 2.3 Розмітка і стан

Шапку картки (рядок 202) зробити одноколонковою: прибрати `lg:grid-cols-[1fr_auto]`
і `gap-6`. Правий блок (256–267) видалити з шапки.

Чипи не можна покласти всередину картки: `role="radiogroup"` за ARIA може містити
**тільки** радіо, а чипи — це кнопки. Тому під сіткою карток з'являється **друга сітка
з тими самими колонками**: вона й резервує 104 px, і вирівнює кожну пару чипів точно
під своєю карткою без жодного JS-вимірювання.

```tsx
{/* Спільний власник hover-стану: обидві сітки всередині, тому перехід
    «картка → чипи» не скидає стан. */}
<div onPointerLeave={() => setHoverTier(null)} onBlurCapture={handleBlur}>

  <div role="radiogroup" aria-label="Account size"
       className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
    {tiers.map((tier) => (
      <button
        key={tier.size}
        type="button"
        role="radio"
        aria-checked={size === tier.size}
        onPointerEnter={() => setHoverTier(tier.size)}
        onFocus={() => setHoverTier(tier.size)}
        className="home-price-card …"   /* як зараз + третій рядок типу */
      >
        {/* $10k / $67 / 2-step */}
      </button>
    ))}
  </div>

  {/* Та сама колонкова сітка, тільки під картками. До lg її немає взагалі. */}
  <div className="relative hidden h-[104px] lg:grid lg:grid-cols-5 lg:gap-2">
    {tiers.map((tier) => {
      const open = openTier === tier.size
      return (
        <div key={tier.size} className="relative" onPointerEnter={() => setHoverTier(tier.size)}>
          {/* два чипи, див. нижче */}
        </div>
      )
    })}
  </div>
</div>
```

Стан — один:

```tsx
const [hoverTier, setHoverTier] = useState<AccountSize | null>(null)
const openTier = hoverTier ?? size   // вибрана картка відкрита за замовчуванням
```

Скидання — **на спільній обгортці**, не на картці:

```tsx
function handleBlur(event: FocusEvent<HTMLDivElement>) {
  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHoverTier(null)
}
```

Причина: якщо вішати `onPointerLeave` на кожну картку, перехід між сусідніми картками
дає кадр, у якому `hoverTier === null`, і чипи встигають блимнути парою вибраної картки.

Чипи — це **не** `role="radio"`. Це звичайні кнопки-перемикачі всередині групи:

```tsx
<div role="group" aria-label={`Evaluation type for ${formatCurrency(tier.size)}`} className="relative h-full">
  {TYPE_OPTIONS.map((option, index) => (
    <button
      key={option.value}
      type="button"
      aria-pressed={type === option.value}
      tabIndex={open ? 0 : -1}
      onClick={() => selectType(tier.size, option.value)}
      data-open={open}
      style={{ '--tilt': index === 0 ? '-6deg' : '5deg' } as CSSProperties}
      className="step-chip …"
    >
      <span className="…">{option.value === 'one-step' ? '1-Step' : '2-Step'}</span>
      <span className="font-mono …">{priceFor(tier.size, option.value) ?? '—'}</span>
    </button>
  ))}
</div>
```

`selectType` робить дві речі й більше нічого:

```tsx
function selectType(nextSize: AccountSize, nextType: ChallengeType) {
  if (nextSize !== size) {
    setSize(nextSize)
    trackEvent('account_tier_select', { tier: nextSize, fee: priceFor(nextSize, nextType) ?? 0 })
  }
  if (nextType !== type) {
    setType(nextType)
    trackEvent('evaluation_type_select', { type: nextType })
  }
}
```

**Третій рядок у картці розміру** (`2-step`, `10px`, `uppercase`, `tracking-[0.14em]`,
`text-slate-600`) обов'язковий. Після видалення правої колонки ціна в картці інакше
висить без контексту: незрозуміло, до якого типу вона відноситься.

### 2.4 Анімація, нахил, геометрія

Геометрія (числа не випадкові — під них порахована зона):

| Параметр | Значення |
|---|---|
| Зона під чипи | друга сітка `h-[104px]`, `hidden lg:grid`, ті самі 5 колонок |
| Чип 1 (`1-Step`) | `top-2` (8 px), нахил **−6°** |
| Чип 2 (`2-Step`) | `top-[55px]`, нахил **+5°** |
| Розмір чипа | `width: 118px`, `padding: 6px 10px`, `border-radius: 10px`, дві строки по 11px |
| `transform-origin` | `top center` — саме він дає віяло, а не паралельний зсув |

Центрування — `left: 50%` + `translateX(-50%)` **усередині `transform`**, а не
Tailwind-утилітою `-translate-x-1/2`: у Tailwind v4 `translate`/`rotate`/`scale` —
окремі CSS-властивості, і змішати їх з `transform` зі свого класу означає отримати
два незалежні перетворення й непередбачуваний порядок.

CSS — у `app/globals.css`, поруч із `.animate-step-in` (не в `@layer utilities`):

```css
.step-chip {
  --tilt: 0deg;               /* fallback: без нього rotate(var(--tilt)) робить transform невалідним */
  position: absolute;
  left: 50%;
  width: 118px;
  transform-origin: top center;
  transform: translateX(-50%) translateY(-10px) rotate(0deg) scale(0.92);
  opacity: 0;
  pointer-events: none;
  transition:
    transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms ease,
    border-color 160ms ease,
    background-color 160ms ease,
    box-shadow 160ms ease;
}

.step-chip[data-open='true'] {
  transform: translateX(-50%) translateY(0) rotate(var(--tilt)) scale(1);
  opacity: 1;
  pointer-events: auto;
}

/* Другий чип виїжджає на 55 мс пізніше — тільки на відкриття, не на закриття. */
.step-chip[data-open='true']:nth-of-type(2) {
  transition-delay: 55ms;
}

@media (prefers-reduced-motion: reduce) {
  .step-chip,
  .step-chip[data-open='true'] {
    transform: translateX(-50%) rotate(var(--tilt));
    transition: opacity 120ms linear;
  }
}
```

Закриття йде тим самим таймінгом, але **без затримки** — тому `transition-delay`
живе тільки на `[data-open='true']`. Якщо захочеш швидше закриття, додай окреме
правило `.step-chip:not([data-open='true']) { transition-duration: 140ms }`, а не
змінюй базовий — інакше відкриття теж стане рвучким.

**Чого не робити:**

- Не анімувати `height`/`margin` — це смикає сусідні картки.
- Не ставити чипи **всередину** `<button>` картки: картка на лендінгу має
  `.home-price-card:hover { transform: translateY(-2px) }`, і чипи поїдуть разом з нею
  на 2 px, давши щілину між карткою і чипом.
- Не використовувати `backdrop-blur` на чипах: вони всередині елемента з `transform`,
  і на слабких машинах це дає помітний лаг при наведенні. Достатньо `bg-[#08111f]/95`.

### 2.5 Кольори

Голубий (aurora cyan) — це `--highlight: #55d6e8`:

| Елемент | Класи |
|---|---|
| Чип (не вибраний) | `border-highlight/30 bg-[#08111f]/95 text-highlight/90` + `hover:border-highlight/60 hover:bg-highlight/10` |
| Чип (вибраний) | `border-highlight/70 bg-highlight/15 text-white` + `Check` 12px |
| Свічення | `shadow-[0_12px_30px_-14px_rgba(85,214,232,0.65)]`, у вибраного — `shadow-[0_12px_34px_-12px_rgba(85,214,232,0.85)]` |
| Фокус | `focus-visible:ring-2 focus-visible:ring-highlight/70 focus-visible:outline-none` |

Іконку `Check` треба додати в імпорт з `lucide-react` (рядок 4) — зараз її там немає.

Активна картка розміру лишається **синьою** (`primary`, як зараз) — голубий колір
належить крокам, інакше два акценти конкурують. Не перефарбовуй картки.

### 2.6 Ціна в чипі — один розрахунок на всіх

Зараз ціна рахується інлайн у двох місцях (рядки 113–118 для сайдбара і 214–218
для картки), і обидва знають тільки поточний `type`. Винеси одну функцію і
використай її всюди — сайдбар, картка, чип, CTA:

```tsx
const priceFor = (tier: AccountSize, kind: ChallengeType) => {
  const challengeType = kind === 'one-step' ? '1-STEP' : '2-STEP'
  const loss = kind === 'two-step' ? dailyLossType : 4   // 1-STEP у прайсі тільки з 4%
  const base = pricing?.[`${challengeType}-${tier}-${loss}`]
  return base == null
    ? null
    : Math.round(base * (drawdownMode === 'static' ? 1 + STATIC_DRAWDOWN_PREMIUM : 1))
}

const fee = priceFor(size, type)   // ← замінює basePrice + fee з рядків 113–118
```

Після цього `pricingChallengeType` (рядок 112) стає непотрібним — видали, інакше
`lint` дасть unused var.

Поки `pricing` не завантажився — чип показує `—` (не `$0`, не `Loading…`: місця немає).
Клік по чипу з `null` ціною дозволений (він змінює лише тип/розмір), а `openCheckout`
уже має власний захист від `fee == null` — не дублюй його в чипі.

### 2.7 Доступність

- `inert={!open}` + `aria-hidden={!open}` на контейнері чипів. Інакше скрінрідер
  бачить **десять** кнопок «1-Step» замість двох.
  Якщо встановлені типи React не приймають `inert` як `boolean` — використай
  `{...(!open ? { inert: '' } : {})}`, не `@ts-ignore`.
- `tabIndex={open ? 0 : -1}` на чипах: у закритому стані вони поза tab-порядком.
- `onFocus` на картці відкриває її пару з клавіатури (та сама логіка, що з мишкою);
  скидання — `onBlurCapture` на спільній обгортці (див. 2.3), з перевіркою
  `e.currentTarget.contains(e.relatedTarget as Node | null)`.
- DOM-порядок: п'ять радіо, потім п'ять груп чипів. `Tab` після останньої картки
  веде в **відкриту** пару; закриті групи `inert`, тож у tab-порядок не потрапляють.
- **Не додавай** `aria-expanded` на картку розміру: вона `role="radio"`, і `aria-expanded`
  на радіо — невалідна комбінація.
- Клік по чипу не має закривати панель: `hoverTier` лишається, `openTier` теж.

### 2.8 Респонсив

Нижче `lg` картки стоять у 2–3 колонки, і чипи під карткою неминуче наїдуть на
наступний рядок. Тому:

- `< lg`: зона прихована (`hidden`), місця не займає, а під сіткою
  показується звичайний `SegmentedControl` з `TYPE_OPTIONS` — той самий, що ми
  прибрали з правого боку, тільки тепер під картками: `className="mt-3 w-full max-w-sm lg:hidden"`.
- `≥ lg`: навпаки — `SegmentedControl` прихований, працюють чипи.

Це не компроміс, а чесна поведінка: на тачі hover не існує, і ховати єдиний контрол
типу за жест, якого немає, не можна.

### 2.9 Аналітика

Обидві події вже в аллоулисті (`lib/analytics/events.ts`), нові не потрібні:

- `account_tier_select` — при зміні розміру (з картки **або** з чипа).
- `evaluation_type_select` — при зміні типу (з чипа **або** з мобільного перемикача).
- `calculator_checkout_open` — без змін.

Наведення мишки **не** є подією. Не трекай hover.

### 2.10 Чого не ламати

- `CheckoutModal` (рядки 151–167 і 451–462) — обидва варіанти рендера, `presentation="inline"`.
- Тост `UNAVAILABLE_TIER_MESSAGE` і перевірку `fee == null` в `openCheckout`.
- `data-home-reveal` на `<section>` — на ньому тримається reveal-анімація лендінгу.
- `animate-step-in` на вбудованому checkout.
- Нотатку про waitlist (246–254) — вона лишається під сіткою, після мобільного перемикача.
- `overflow-hidden` на картці-контейнері (рядок 197): чипи, які вилізуть за її межі,
  будуть **обрізані**. Зона в 104 px усередині сітки — саме для того, щоб цього не сталося.
  Перевір на 1024 px: нижній чип не має торкатися `border-b`.
- **Не клади стилі чипів у блок `.home-motion-scope`.** Цей клас є тільки на лендінгу
  (`components/home-motion.tsx`), а в терміналі його немає — правила просто не
  застосуються, і в `New Challenge` чипи будуть без анімації.

---

## 3. Правка 2 — у `New Challenge` бар без селектора акаунта

### 3.1 Що зараз

`components/terminal/TerminalWorkspace.tsx`, `AccountBar` (рядки 389–447). Смуга
рендериться завжди, коли є `trader`, — і в терміналі, і в стані `challengeViewOpen`.
У ній:

- **404–424** — `<label>` з підписом `Account` і `<select>` зі списком акаунтів
  (`PFT-3K-29383 · funded`). Саме його обведено на референсі 3.
- **425** — email трейдера (`ml-auto`).
- **426–435** — кнопка `New Challenge` / `Back to terminal`.
- **436–444** — `Sign out`.

Коли відкрито екран покупки, селектор акаунта не має сенсу: людина купує **новий**
акаунт, а не перемикається між наявними. Він ще й збиває з пантелику — виглядає як
частина оформлення замовлення.

### 3.2 Що зробити

У `AccountBar` сховати **весь перший блок** (і `<label>` з селектором, і гілку
`No linked trading accounts`) під `challengeViewOpen`:

```tsx
{!challengeViewOpen && (
  trader.accounts.length > 0 ? ( …селектор… ) : ( …No linked trading accounts… )
)}
```

Далі — дві дрібниці, без яких бар виглядає зламаним:

1. **Email не має висіти праворуч сам.** Коли селектора немає, ліва частина порожня
   і між краєм та email з'являється діра. Дай email `mr-auto` у стані покупки:
   `className={cn('truncate text-[13px] text-[#8FA3C4]', challengeViewOpen ? 'mr-auto' : 'ml-auto')}`.
2. **`min-h-14` на смузі не чіпай.** Він тримає висоту, коли блок зникає; без нього
   термінал смикнеться по вертикалі при переході туди-сюди.

Нічого іншого в `AccountBar` не змінюй: `switchAccount`, `?account=` deep link,
`Back to terminal`, `Sign out` — усе працює як раніше.

### 3.3 Перевір після правки

- Термінал → `New Challenge`: у смузі немає ні `Account`, ні селектора; є email,
  `Back to terminal`, `Sign out`.
- `Back to terminal`: селектор повертається на місце, перемикання акаунта працює
  (URL отримує `?account=…`, чарт перезавантажується).
- Логін **без жодного акаунта** → `New Challenge`: смуга не показує
  «No linked trading accounts», не порожніє по висоті.

---

## 4. Приймання

### 4.1 Обов'язкові команди

```bash
npx tsc --noEmit
npm run lint          # 0 errors; попереджень не додавати
npm run build         # exit 0
```

### 4.2 Ручна перевірка (без неї робота не приймається)

Лендінг `/`, ширини **1440**, **1280**, **1024**, **390**:

1. Праворуч від карток розміру **немає** блоку `Evaluation type`.
2. Наведення на будь-яку картку → під нею виїжджають два чипи: `1-Step` згори,
   `2-Step` знизу, обидва під нахилом, з голубим свіченням.
3. Пара під **вибраною** карткою видима без наведення.
4. **Нічого не зсувається**: запиши `Y` нотатки про waitlist до і після наведення —
   значення однакове (це головний тест на hover-джитер).
5. Клік по `1-Step` під `$10k` → заголовок стає `$10,000 · 1-Step Challenge`, ціна
   в правій панелі й на кнопці дорівнює ціні чипа, картка `$10k` підсвічується.
6. `1024 px`: нижній чип не обрізаний `border-b` і не наїжджає на нотатку.
7. `390 px`: чипів немає, під картками є звичайний перемикач, він перемикає тип.
8. Клавіатура: `Tab` до картки → чипи з'явились; `Tab` далі → фокус у чипі;
   `Enter` вибирає тип; фокус-рінг видно.
9. `prefers-reduced-motion: reduce` (DevTools → Rendering) — чипи з'являються
   без руху, нахил лишається.
10. Скрінрідер (або Accessibility-панель): у дереві рівно **дві** кнопки
    `1-Step`/`2-Step`, не десять.

Термінал → `New Challenge`:

11. У верхній смузі немає селектора акаунта (референс 3 — саме цей елемент).
12. `Back to terminal` → селектор на місці, перемикання акаунта працює.
13. Висота смуги не змінюється між двома станами.
14. Термінал → `New Challenge`: екран покупки виглядає так само, як на лендінгу, і
    наведення на картку так само розкриває чипи (це головна перевірка того, що
    анімація не зав'язана на `.home-motion-scope`).

### 4.3 Скріншоти в PR

Додай чотири: лендінг з наведенням на `$10k`, лендінг без наведення, `390 px`,
термінал у `New Challenge`.

---

## 5. Поза скоупом

- Не чіпай ціни, правила челенджів, `CheckoutModal`, промокоди, `Frozen Backup`.
- Не рефактори `SegmentedControl` — він лишається як є (мобілка + drawdown).
- Не чіпай інші екрани термінала (`TradingChart`, `OrderPanel`, `PositionsTable`).
- Не додавай нових аналітичних подій і не змінюй `lib/analytics/events.ts`.
- Нові підкомпоненти тримай у тому ж файлі: не створюй `components/step-chips.tsx`.
  `ChallengeCalculator` уже експортується зі свого файлу — не переноси його «для чистоти».
