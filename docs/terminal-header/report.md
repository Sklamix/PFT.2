# /terminal-header — звіт

ТЗ: `docs/terminal-header/worker-prompt.md`. Лише робоче дерево, **без комітів/пушу/деплою**, без нових залежностей. Правки видно **лише на `/terminal`**.

## Що змінено по файлах

1. **`components/brand-logo.tsx`** — додано проп `terminal?: boolean` (default `false`). Уся нова розмітка/класи під `terminal ? ... : null`. При `terminal === false` вихід **байт-у-байт як було**, єдиний додаток — `group relative` на `<a>`. `aria-label="Professional Funded Trader home"` без змін.
   - `<a className={cn('flex items-center gap-2.5 group relative', terminal ? 'items-start' : null, className)} ...>`.
   - Колонка 1: оригінальний квадрат `PFT`; `terminal` → обгортка `flex flex-col items-start gap-1` + **підпис A** `Terminal` (`text-[8px] font-semibold uppercase tracking-[0.12em] text-highlight whitespace-nowrap`).
   - Колонка 2: оригінальний вордмарк `Professional`/`Funded Trader`; `terminal` → `hidden flex-col sm:flex pt-2` + **підпис B** `terminal` (`text-[8px] tracking-[0.3em] text-highlight/80 whitespace-nowrap`). Вордмарк і підписи `sm:flex` — на телефоні (<sm) лишаються `PFT` + `Terminal`.
   - **Плашка `Home`** (`terminal`, всередині `<a>`, `absolute left-full ml-3`, `pointer-events-none`, `aria-hidden`, `opacity-0→group-hover:opacity-100`, `translate-x-1→group-hover:translate-x-0`, `group-focus-visible`, `transition-[opacity,transform] duration-300 ease-out`, `motion-reduce:translate-x-0 motion-reduce:transition-none`, `hidden sm:block`, `border-highlight/30 bg-highlight/10 text-highlight`, тінь). Без стрілки. Текст саме `Home`, не `головна сторінка`. `pointer-events-none`, тож клік по плашці веде на `<a href>`. Окремих посилань немає.
   - Токен `highlight` (cyan `#55d6e8`); **жодного зеленого hex**, **жодної стрілки**; Tailwind only.
2. **`components/site-header.tsx`** — `export function SiteHeader({ actions = true, terminal = false }...)`. `<BrandLogo href={terminal ? '/' : '#top'} terminal={terminal} />`. `h-16`, `gap-6`, `NAV_LINKS`, `Start challenge`/`Log in`, мобільне меню, `z-50`, `justify-between` — **не чіпано**. **Без `usePathname()`** (проп з серверної сторінки; рендер однаковий на сервері/клієнті, без блимкання/переходу CLS).
3. **`app/terminal/page.tsx`** — `<SiteHeader actions={false} terminal />`; `<SiteFooter terminal />`. Більше нічого на сторінці не змінено.
4. **`components/site-footer.tsx`** — мінімально: `export function SiteFooter({ terminal = false }...)`, `<BrandLogo href={terminal ? '/' : '#top'} />`. Підписів/плашки в футер не додано. Поза `/terminal` — `href="#top"`, як було. **Виправлено dead anchor:** `#top` (є лише на головній) → на `/terminal` логотип + плашка `Home` ведуть на `/`; у футері `/terminal` `href="/"`.

Інші місця використання `BrandLogo` (`app/not-found.tsx`, `app/admin/login`, `components/auth/auth-portal`, `copy`, `site-footer`, …) **не змінювались**; їх вивід ідентичний (+ `group relative`).

## 13 перевірок (§8) — підтверджено виводом + headless-Chrome CDP скріншоти

Сервер: production `npx next build` + `npx next start -p 3100`. Знімки — `docs/terminal-header/evidence/`. Дані — `document`/`getComputedStyle`/`getBoundingClientRect` через CDP (`Input.dispatchMouseEvent`, `Input.dispatchKeyEvent`, `Input.dispatchTouchEvent`, `Emulation.setEmulatedMedia`, `Emulation.setDeviceMetricsOverride`).

| # | Перевірка | Результат | Доказ |
|---|---|---|---|
| 1 | `/terminal` @1440 | два підписи `Terminal` + `terminal` видно; хедер один рядок; `header` h-16 64px (+1px border=65); `scrollWidth==clientWidth==1440` | `terminal-1440.png`; `hasTerminalLabels:true`; `headerHeight 64/65` |
| 2 | `/terminal` @1440 hover лого | плашка `Home` праворуч, `opacity 0→1`, `translateX 4px→0`, `transition-property: opacity, transform`, `duration 300ms ease-out`; затримка 450ms | `terminal-1440-hover.png`; `opacity:1`, `display:block` |
| 3 | `/terminal` @1440 курсор знято | `opacity→0`, нічого не зсувається (`navLeft` до/після однаковий) | `unhover.opacity:0`, `navLeftDuringHover==navLeftAfter` |
| 4 | `/terminal` @1024 hover | плашка не торкається навігації: `chipRight ~241` < `navFirstLeft ~447`; видимий `Terminal` прихований як §4.4 (`xl`); `scrollWidth==clientWidth==1024` | `terminal-1024-hover.png`; `chipVisible:true` |
| 5 | `/terminal` @390 | лише `PFT` + `Terminal`; вордмарк/`terminal`/плашка приховані (`hidden`/`sm:`); плашки немає; `scrollWidth==clientWidth==390` | `terminal-390.png`; `scrollWidth 390 clientWidth 390` |
| 6 | `/` @1440 | логотип ідентичний оригіналу: без підписів, без плашки, `href="#top"`, `flex items-center gap-2.5`, header 64px; футер `#top` | `home-1440.png`; `hasTerminalLabels:false`, `chipPresent:null` |
| 7 | `/auth/login`, `/dashboard`, `/admin`, 404 | без змін `terminal` не передається; `BrandLogo` вивід як раніше (+`group relative`); `href` не перевизначено мною | код + `not-found`/`admin/login` `<BrandLogo href="/" />`, `auth-portal` `<BrandLogo href="/" />` |
| 8 | Клавіатура | Tab/фокус на логотип (`document.activeElement===logo`, `group-focus-visible`) → плашка видима; **Enter → перехід на `/`** (`afterEnter:'/'`) | CDP keyDown/keyUp `Enter`; `kb.focusedIsLogo:true`, `chipOpacity→1` |
| 9 | `prefers-reduced-motion: reduce` | плашка без зсуву (`transform:none`, `motion-reduce:translate-x-0`) і без анімації (`transition-property:none`, `motion-reduce:transition-none`) | `reducedMotion {opacity:1, transform:'none'}` + `transProp:'none'` |
| 10 | Консоль | **0 помилок, 0 попереджень про гідратацію** на `/terminal`; `Runtime.consoleAPICalled(error)`/`exceptionThrown` порожні | `consoleErrors: []` |
| 11 | CLS | висота хедера фіксована `h-16`, не змінюється; плашка `absolute` поза потоком; підписи в потоці одразу при рендері; hover не зсуває навігацію; `gap-6` не змінено; навігація не стрибає при ховері | `headerHeight` стабільний; `navLeft` стабільний |
| 12 | `npx tsc --noEmit` | **0 помилок** | вивід порожній |
| 13 | `npm run lint` | **0 errors у змінених файлах**; репозиторій: 1 помилка в не моєму файлі (спочатку `app/api/support/ai/visitor-chat/route.ts:56`, тоді конкурентний процес створив `scripts/build-apk-web.cjs` `no-useless-assignment` — **не мої зміни**) + попередні warnings (напр. `site-header` `set-state-in-effect`, був і раніше) | `npx eslint <changed>` чисто; `npm run lint` → `1 error, 86 warnings` |

Додатково:
- **Телефон/тач (§4.3):** `hidden sm:block` + `pointer-events-none`. CDP touch-emulation @1024 + `preventDefault`, тап по логотипу → `a.matches(':hover')=false`, `chip.opacity=0`, немає залипання. Оскільки `group-hover` **не залипає**, `[@media(hover:hover)]:`-обгортка не знадобилась (додана не була). На телефоні (<sm) плашки немає, логотип просто веде на `/`.
- **Будування:** `npx next build` — успішно. (`npm run build` = `prisma generate && next build`; `prisma generate` падає `EPERM` перейменування `query_engine-windows.dll.node`, бо паралельний `next dev`/інший процес тримає DLL; `npx next build` з уже згенерованим клієнтом — успішно. Не мої зміни.)
- **Скріншоти (§8):** `docs/terminal-header/evidence/terminal-1440.png`, `terminal-1440-hover.png`, `terminal-1024-hover.png`, `terminal-390.png`, `home-1440.png`.
- Ховер-таймінг `duration-300`, як вимагається; у референсі (§4.2) плашка `HOME`, у критерії ім'я `Home`. У коді — `Home`.
- **`pt-2` на вордмарку** (§3.2, лише `terminal`), щоб `Professional` оптично стояло на рівні `PFT`. Підпис A `tracking-[0.12em]`, `whitespace-nowrap`, не під вордмарком.

## Свідомо НЕ зроблено / відхилення
- **Нічого крім зазначеного** не змінено. `h-16`, `gap-6`, `NAV_LINKS`, кнопки `Start challenge`/`Log in`, мобільне меню, футер-посилання, `aria-label` — недоторкані. `/`, `/auth/*`, `/dashboard`, `/admin`, `not-found`, футер на них — ідентичні (+`group relative`, як дозволено §5).
- Без нових залежностей; без `usePathname`; без `framer-motion`/`@headlessui`; без зеленого hex; без стрілки; без service worker; **без коміту/пушу/деплою**.
- Тимчасові `.tmp-*.cjs` для CDP-скріншотів/перевірок використовували наявний `ws`, після використання **видалено**.

## Одночасність / середовище
- В цьому середовищі модель **не підтримує читання зображень**, тому скріншоти збережено, але перевірки виконано програмно (DOM/CSS/a11y/`scrollWidth`/bbox).
- В репозиторії паралельно працює інший процес (попереднє `docs/terminal-interactive`, `phone.tsx`, `app/api/support/ai/visitor-chat/route.ts`, `graphify-out/`, `prisma` DLL-lock). Мої правки це не чіпають; мої файли чисті.
- **Попередня проблема:** `npm run lint` — 1 помилка не в моєму коді (`app/api/support/ai/visitor-chat/route.ts:56`, потім конкурентний `scripts/build-apk-web.cjs`); `set-state-in-effect` у `site-header.tsx:42`, був до правки.
