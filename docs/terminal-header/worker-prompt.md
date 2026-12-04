# Воркер: лейбл «Terminal» і hover-плашка на логотипі

## 0. Контекст

Проєкт: PFT (Professional Funded Trader), Next.js 16 App Router + Tailwind v4.
Сторінка `/terminal` — маркетингова сторінка продукту. Вона використовує **той самий**
`SiteHeader`, що й головна, тому будь-яка правка хедера автоматично зачіпає весь сайт.

**Головна вимога обох правок: вони мають бути видні ЛИШЕ на `/terminal`.**
Головна, футер, `/auth/*`, `/dashboard/*`, `/admin/*`, 404 — мусять виглядати точно як зараз.

Дві правки:

1. Додати два підписи `Terminal` під логотипом.
2. При наведенні на логотип показувати плашку `Home` з плавною появою/зниканням.

---

## 1. Референси

### 1.1 Куди саме ставити підписи (скетч замовника)

![Два підписи Terminal під логотипом](assets/01-terminal-labels-sketch.png)

Зверни увагу: на скетчі слово написане **двічі** — це не помилка малюнка, це вимога.
Перший підпис — під квадратом `PFT`, другий — під словом `Funded Trader`.
Замовник підтвердив саме такий варіант.

### 1.2 Як логотип виглядає зараз

![Поточний логотип](assets/02-logo-current.png)

### 1.3 Що має з'являтися при наведенні

![Плашка при ховері — місце, де вона має з'являтися](assets/03-hover-home-chip.png)

**Важливо:** зелена стрілка на цьому скетчі — це позначка замовника «веде на головну»,
а **не** елемент інтерфейсу. Ніякої стрілки в код не додавай.

Сам прямокутник праворуч — це і є плашка, яку треба зробити. На скетчі в ній написано
`головна сторінка` українською, **але в коді текст має бути `Home`** (див. 4.1).

Зелений колір на всіх трьох скетчах — це колір ручки, якою малювали. **Не використовуй
зелений hex.** У дизайн-системі для акценту є токен `highlight` (cyan `#55d6e8`).

---

## 2. Поточний стан коду (перевірено, не вигадане)

### `components/brand-logo.tsx` — весь файл, 17 рядків

```tsx
import { cn } from '@/lib/utils'

export function BrandLogo({ className, href = '#top' }: { className?: string; href?: string }) {
  return (
    <a href={href} className={cn('flex items-center gap-2.5', className)} aria-label="Professional Funded Trader home">
      <span className="relative flex h-8 items-center rounded-md bg-linear-to-br from-primary to-highlight p-px">
        <span className="flex h-full items-center rounded-[5px] bg-background px-2 font-mono text-xs font-bold tracking-widest text-foreground">
          PFT
        </span>
      </span>
      <span className="hidden text-sm font-semibold leading-tight tracking-tight text-foreground sm:block">
        Professional
        <span className="block font-normal text-muted-foreground">Funded Trader</span>
      </span>
    </a>
  )
}
```

Факти, які треба знати:

- Квадрат `PFT` — `h-8` (32px) з `p-px` градієнтною рамкою. Реальна ширина ≈ 40px.
- Вордмарк схований під `sm` (`hidden ... sm:block`) — на телефоні лишається тільки `PFT`.
- `href` за замовчуванням `#top`.

### `components/site-header.tsx`

- рядок 24: `export function SiteHeader({ actions = true }: { actions?: boolean })`
- рядок 66: `<header className="sticky top-0 z-50 border-b border-white/5 bg-background/55 backdrop-blur-2xl">`
- рядок 67: контейнер `flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8`
- рядок 68: `<BrandLogo />`

**Висота хедера — фіксована `h-16` (64px). Вона має такою й лишитись.**

### `app/terminal/page.tsx`

- рядок 30: `<SiteHeader actions={false} />` — на `/terminal` кнопок `Start challenge` / `Log in` немає.

### `components/site-footer.tsx`

- рядок 53: `<BrandLogo />` — футер рендериться і на `/terminal`.

### Реальний баг, який треба виправити заодно

`BrandLogo` за замовчуванням веде на `#top`. Елемент з `id="top"` є **тільки** в
`components/hero.tsx:178` (головна сторінка). На `/terminal` такого якоря немає —
клік по логотипу зараз нічого не робить.

Тому на `/terminal` логотип має вести на `/` (це і є сенс плашки `Home` —
вона показує, куди веде клік). У футері `/terminal` — теж `href="/"`.

---

## 3. Правка 1 — два підписи `Terminal`

### 3.1 Що зробити

Логотип перестає бути «рядком у один рівень» і стає двома колонками, у кожної з яких
під основним елементом стоїть свій підпис:

```
┌─────────┐
│   PFT   │   Professional
└─────────┘   Funded Trader
 Terminal     terminal
```

- **Підпис A** — під квадратом `PFT`, з капітальної: `Terminal`
- **Підпис B** — під словом `Funded Trader`, малими: `terminal`

Два різні регістри — це навмисно. Інакше два однакові слова поспіль читаються як
помилка верстки, а не як задум. Саме так намальовано на скетчі.

### 3.2 Структура (орієнтир, не догма)

```tsx
<a
  href={href}
  className={cn(
    'group relative flex gap-2.5',
    terminal ? 'items-start' : 'items-center',
    className,
  )}
  aria-label="Professional Funded Trader home"
>
  {/* колонка 1: квадрат + підпис A */}
  <span className="flex flex-col items-start gap-1">
    <span className="relative flex h-8 items-center rounded-md bg-linear-to-br from-primary to-highlight p-px">
      <span className="flex h-full items-center rounded-[5px] bg-background px-2 font-mono text-xs font-bold tracking-widest text-foreground">
        PFT
      </span>
    </span>
    {terminal ? (
      <span className="whitespace-nowrap font-mono text-[8px] font-semibold uppercase leading-none tracking-[0.12em] text-highlight">
        Terminal
      </span>
    ) : null}
  </span>

  {/* колонка 2: вордмарк + підпис B */}
  <span className={cn('hidden flex-col sm:flex', terminal && 'pt-2')}>
    <span className="text-sm font-semibold leading-tight tracking-tight text-foreground">
      Professional
      <span className="block font-normal text-muted-foreground">Funded Trader</span>
    </span>
    {terminal ? (
      <span className="mt-1 whitespace-nowrap font-mono text-[8px] leading-none tracking-[0.3em] text-highlight/80">
        terminal
      </span>
    ) : null}
  </span>
</a>
```

Ключові моменти:

- **`items-center` / `items-start` перемикаються пропом.** Якщо поставити `items-start`
  всім — на головній, у футері, в auth і admin логотип з'їде на 8px вгору. Це регресія
  на всьому сайті. Тому `items-start` і `pt-2` — **тільки** коли `terminal`.
- `pt-2` на вордмарку потрібен, щоб слово `Professional` оптично стояло на рівні
  тексту `PFT` (квадрат 32px із центрованим 12px-текстом). Перевір скріншотом і
  піджени значення, якщо 8px не те.
- Підписи мають бути `whitespace-nowrap` — інакше на вузьких екранах вони зламаються
  на два рядки.
- Підпис A не має залазити під вордмарк. При `text-[8px]` + `tracking-[0.12em]` він
  ≈45px при ширині квадрата ≈40px. Якщо на скріншоті вони стикаються — зменш
  `tracking` до `0.08em`, але **не** зменшуй шрифт нижче 8px.

### 3.3 Чому не absolute

Спокуса зробити підписи `absolute top-full` і не чіпати потік. Не роби так:
абсолютні підписи виходять за межі хедера (64px) і наїжджають на контент під ним.
У потоці висота логотипа стає ≈49px — це спокійно вміщується в `h-16`.

### 3.4 Телефон

Під `sm` вордмарк схований, тому лишається `PFT` + підпис A. Це очікувано.
Підпис A на телефоні показуй — саме він і робить логотип «термінальним».

---

## 4. Правка 2 — плашка `Home` на ховері

### 4.1 Що зробити

При наведенні курсора на логотип праворуч від нього плавно з'являється плашка
з текстом **`Home`**. При знятті курсора — так само плавно зникає.

Текст саме англійською. На скетчі 1.3 він написаний українською («головна сторінка») —
це був чорновий варіант замовника, фінальне рішення — `Home`, бо вся шапка й увесь
сайт англійською. **Не переносити український текст у код.**

Плашка є частиною того ж `<a>`, тому клік по ній теж веде на головну. Окремого
посилання створювати не треба.

### 4.2 Реалізація

Всередині `<a>` (після колонок), `<a>` вже має `relative` і `group`:

```tsx
{terminal ? (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute left-full top-1/2 ml-3 hidden -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-md border border-highlight/30 bg-highlight/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-highlight opacity-0 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.9)] transition-[opacity,transform] duration-300 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:translate-x-0 motion-reduce:transition-none sm:block"
  >
    Home
  </span>
) : null}
```

Розбір:

| Властивість | Навіщо |
|---|---|
| `absolute left-full ml-3 top-1/2 -translate-y-1/2` | праворуч від логотипа, по вертикалі по центру. Не зсуває навігацію — плашка поза потоком |
| `pointer-events-none` | плашка ніколи не перехоплює клік; вона всередині `<a>`, тож клік і так веде на головну |
| `aria-hidden="true"` | `aria-label` на `<a>` вже описує перехід; інакше скрін-рідер прочитає текст двічі |
| `opacity-0` → `group-hover:opacity-100` | плавна поява/зникання |
| `translate-x-1` → `group-hover:translate-x-0` | легкий зсув на 4px, щоб поява не була «пласкою» |
| `duration-300 ease-out` | таймінг; 300ms — узгоджено з рештою ховерів у проєкті |
| `group-focus-visible:*` | клавіатура: Tab на логотип теж показує плашку |
| `motion-reduce:*` | повага до `prefers-reduced-motion` — без зсуву й без анімації |
| `hidden ... sm:block` | на телефоні плашки немає (див. 4.3) |

### 4.3 Телефон і тач

Ховера на тачі немає, тому плашка там не має сенсу: вона або не з'явиться ніколи,
або залипне після тапу.

Рішення: плашка існує тільки від `sm` і тільки для пристроїв із курсором.
На телефоні логотип просто веде на головну — це стандартна поведінка, пояснювати її
не треба.

Перевір окремо, що після тапу по логотипу в емуляції тача плашка **не залипає**
у видимому стані. Якщо `group-hover` залипає — обгорни показ у `[@media(hover:hover)]:`.

### 4.4 Не наїжджати на навігацію

На `/terminal` хедер — це `justify-between`: логотип ліворуч, навігація праворуч.
Плашка `HOME` — чотири символи, ≈55px разом із падингом, тому місця вистачає з запасом.

Перевір усе одно на **1024px** (там навігація вже видима, але пункт `Terminal` ще схований)
і на **1280px** (усі 6 пунктів): плашка не має торкатися першого пункту меню.
Якщо раптом торкається — зменш `ml-3` до `ml-2`. Не зсувай навігацію
і не зменшуй `gap-6` у контейнері хедера.

---

## 5. Архітектура: як увімкнути це лише на `/terminal`

**Не використовуй `usePathname()`.** Він дає правильне значення тільки після гідратації,
тобто на першому рендері підписи блимнуть або зникнуть. Передавай проп із серверної
сторінки — рендер буде однаковий і на сервері, і в браузері.

Три файли:

1. **`components/brand-logo.tsx`** — додати проп `terminal?: boolean` (default `false`).
   Уся нова розмітка — під `terminal ? ... : null`. Коли `terminal === false`, розмітка
   і класи мають бути **байт-у-байт як зараз** (єдине виключення — `group relative`,
   які ні на що не впливають).

2. **`components/site-header.tsx`** — додати проп `terminal?: boolean` у сигнатуру
   (рядок 24) і передати: `<BrandLogo href={terminal ? '/' : '#top'} terminal={terminal} />`
   (рядок 68).

3. **`app/terminal/page.tsx`** — рядок 30: `<SiteHeader actions={false} terminal />`.

Футер: `components/site-footer.tsx` рядок 53 — `<BrandLogo href="/" />`.
Підписи й плашку туди **не** додавай, тільки виправ dead anchor (`#top` на `/terminal`
не існує). Якщо хочеш зробити це акуратно — додай у `SiteFooter` такий самий проп
`terminal` і передавай `href={terminal ? '/' : '#top'}`.

---

## 6. Чого НЕ робити

- Не додавати залежностей (`framer-motion`, `@headlessui/*` тощо). Тільки Tailwind + CSS.
- Не використовувати зелені hex (`#22C55E`, `emerald-*`, `green-*`) — на скетчі це
  колір ручки. Акцент — токен `highlight`.
- Не малювати стрілку зі скетча 1.3 — це анотація, не UI.
- Не чіпати `NAV_LINKS`, кнопки `Start challenge` / `Log in`, мобільне меню.
- Не змінювати висоту хедера (`h-16`) і `gap-6` контейнера.
- Не чіпати інші місця використання `BrandLogo` (`site-footer`, `auth/*`, `admin/*`,
  `not-found`, `copy`). Вони мають лишитись ідентичними.
- Не комітити, не пушити, не деплоїти. Усі зміни — тільки в робочому дереві.

---

## 7. Як підняти локальне середовище (важливо)

`.env.local` у цьому репозиторії вказує на недосяжну Neon-базу, тому `next dev` буде
висіти на запитах до БД. Використовуй прод-базу:

```bash
cd "C:/Users/User/Documents/Типовий проєкт"
set -a && . ./.env.production.local 2>/dev/null; set +a
export DATABASE_URL="${PFT_PROD_DATABASE_URL:-$DATABASE_URL}"
npx next dev -p 3013
```

Не запускай у фоні через `nohup`/`&` — процес уб'ється разом із шеллом.

---

## 8. Критерії приймання

Прогнати все, кожен пункт підтвердити скріншотом або виводом команди.

| # | Перевірка | Очікування |
|---|---|---|
| 1 | `/terminal` @1440 | два підписи `Terminal` / `terminal` видно, хедер в один рядок, висота 64px |
| 2 | `/terminal` @1440, hover на логотип | плашка `HOME` з'являється праворуч, плавно (≈300ms) |
| 3 | `/terminal` @1440, курсор знято | плашка зникає, нічого не зсувається |
| 4 | `/terminal` @1024, hover | плашка не торкається навігації |
| 5 | `/terminal` @390 | лише `PFT` + підпис `Terminal`, плашки немає, `scrollWidth === clientWidth` |
| 6 | `/` @1440 | логотип **ідентичний** тому, що був: без підписів, без плашки, висота 64px |
| 7 | `/auth/login`, `/dashboard`, `/admin`, 404 | логотип без змін |
| 8 | Клавіатура | Tab → фокус на логотип → плашка видима; Enter → перехід на `/` |
| 9 | `prefers-reduced-motion: reduce` | плашка без зсуву й без анімації |
| 10 | Консоль | 0 помилок, 0 попереджень про гідратацію |
| 11 | CLS | висота хедера не змінюється, навігація не стрибає |
| 12 | `npx tsc --noEmit` | 0 помилок |
| 13 | `npm run lint` | 0 errors (наявні warnings — не твої) |

Скріншоти складати в `docs/terminal-header/evidence/`:
`terminal-1440.png`, `terminal-1440-hover.png`, `terminal-1024-hover.png`,
`terminal-390.png`, `home-1440.png`.

Ховер у Playwright: `await page.locator('header a[aria-label="Professional Funded Trader home"]').hover()`
і почекати 400ms перед скріншотом, інакше анімація не встигне.

Playwright уже є в npx-кеші:
`file:///C:/Users/User/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs`

---

## 9. Звіт

Наприкінці — короткий звіт: що змінено по файлах, результати 13 перевірок, шляхи
скріншотів, і будь-яке місце, де довелося відступити від цього промпта (з причиною).
