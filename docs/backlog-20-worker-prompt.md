# Backlog 20 — космічний корабель на скролі: зліва, хвиляста дорога, реальний рух

Одна задача, але в ній **три дефекти**, і всі три треба закрити разом: компонент не
змонтований, його рух зламаний копіпастою з конвеєра сертифікатів, а дорога надто
пряма. Формат: **симптом → причина (файл:рядок) → кроки → приймання**.

| # | Дефект | Файли | Ризик |
| - | ------ | ----- | ----- |
| 1 | Корабля немає на сторінці взагалі | `components/hero.tsx` | низький |
| 2 | Якщо змонтувати — корабель стоїть у верхній точці й не рухається | `components/home/scroll-craft.tsx` | середній |
| 3 | Дорога майже пряма, немає хвилястості; мобільний гард ламає гідратацію | `scroll-craft.tsx`, `app/globals.css` | середній |

## 0. Референс

| # | Файл | Що з нього брати |
| - | ---- | ---------------- |
| 1 | `docs/backlog-20-assets/01-craft-left-wavy-road.png` | Зелена лінія — **бажана форма дороги** (5–6 хвиль), червоний трикутник — корабель. Обидва намальовані від руки поверх **лівої** смуги |

Важливо: зелений колір на скріні — це маркер, а не вимога до кольору. Дорога
лишається в наявній блакитній палітрі (`#38bdf8` / `#7dd3fc`), як у §3.

---

# 1. Компонент існує, але не змонтований

## 1.1. Симптом

На `01-craft-left-wavy-road.png` видно лише ручну зелену лінію й червоний трикутник.
На живій сторінці **немає ні дороги, ні корабля**.

## 1.2. Причина

`grep -rn "ScrollCraft" components app` повертає **тільки** оголошення в
`components/home/scroll-craft.tsx:7`. У `components/hero.tsx` немає ні імпорту, ні
`<ScrollCraft />`. Компонент створили в backlog-18 (`26869d8`), але в розмітку hero
не вставили.

## 1.3. Кроки

1. У `components/hero.tsx` додати імпорт поруч із `PlanetController` (`:10`):

```tsx
import { ScrollCraft } from '@/components/home/scroll-craft'
```

2. Вставити одразу **після** затемнюючого градієнта `z-[25]` (рядок 218) і **перед**
   backdrop-ом `z-[26]`:

```tsx
<ScrollCraft dimmed={mode !== 'hero'} />
```

`z-[27]` уже стоїть у самому компоненті — він має бути над затемненням, інакше на
лівому краї його з'їдає `rgba(7,11,22,0.86)`.

3. Більше в `hero.tsx` нічого не чіпати: ні `planetSlotRef`, ні `PlanetHotspots`, ні
   `navigateToSection`.

---

# 2. Рух зламаний: корабель назавжди в точці `0`

## 2.1. Симптом

Якщо просто змонтувати компонент, корабель з'явиться біля верхнього краю дороги й
**не зрушить з місця** ні при скролі, ні при колесі.

## 2.2. Причина — це не «майже правильно», це мертвий код

`components/home/scroll-craft.tsx` — копія конвеєра сертифікатів, у якій замінили
розмітку, але лишили фізику:

1. `:49-59` — `measure()` шукає `ul` всередині смуги й рахує період як
   `second.offsetLeft - first.offsetLeft`. У цьому компоненті **немає жодного `<ul>`**,
   тому `periodRef.current` назавжди `0`.
2. `:157-159` — довжина шляху береться з того ж `periodRef`:
   `path.getPointAtLength(progress * (length || 0))`. Множник завжди `0`, тобто
   `getPointAtLength(0)` — верхня точка. Тому корабель прибитий до місця.
3. `:173-177` — `offsetRef` / `velocityRef` / `cruise` рахуються, але у `transform`
   (`:181`) не використовуються взагалі. Автору здавалося, що є автопрокрутка — її
   немає.
4. `:81-147` — drag, `:131-140` — стрілки, `:142-147` — hover-пауза. Усе це з
   конвеєра; воно мутує ті самі мертві `offset`/`velocity`. Плюс на контейнері
   `pointer-events-none`, тож події туди все одно не доходять.
5. `:206` — `useEffect(..., [dimmed])`: зміна режиму планети перезапускає всі
   слухачі й RAF. Достатньо `[]`, бо `dimmed` застосовується інлайн-стилем.

Правильна модель проста: **позиція = прогрес скролу**, без інерції, без drag, без
автопрокрутки. Корабель не «їде сам» — він стоїть, коли стоїть сторінка.

## 2.3. Кроки — замінити тіло компонента

Лишити `'use client'`, імпорти `nextScrollDirection` / `shortestTurn` і проп
`dimmed`. Усе інше — видалити й написати так:

```tsx
'use client'

import { useEffect, useRef } from 'react'

import { nextScrollDirection, shortestTurn } from './hero-orbit-math'

/**
 * П'ять повних хвиль у viewBox 0 0 100 1000. Кожен сегмент починається й
 * закінчується на x=50, тому дотична в стику неперервна — без «зламів».
 */
const CRAFT_PATH =
  'M 50 90 C 24 150, 76 210, 50 270 ' +
  'C 24 330, 76 390, 50 450 ' +
  'C 24 510, 76 570, 50 630 ' +
  'C 24 690, 76 750, 50 810 ' +
  'C 24 870, 76 930, 50 990'

export function ScrollCraft({ dimmed }: { dimmed: boolean }) {
  const laneRef = useRef<HTMLDivElement>(null)
  const craftRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const headingRef = useRef(180)
  const directionRef = useRef<1 | -1>(1)
  const lastFlipAtRef = useRef(0)
  const lastYRef = useRef(0)
  const reducedRef = useRef(false)

  useEffect(() => {
    const lane = laneRef.current
    const path = pathRef.current
    if (!lane || !path) return
    const section = lane.closest('section')
    if (!section) return

    const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncReduced = () => { reducedRef.current = reducedMedia.matches }
    syncReduced()
    reducedMedia.addEventListener('change', syncReduced)

    lastYRef.current = window.scrollY

    // ВАЖЛИВО: не display:none. Прихована через display смуга має ширину 0,
    // ResizeObserver більше ніколи не побачить її справжню ширину, і після
    // ресайзу з мобільного на десктоп вона не повернеться.
    let laneWidth = 0
    const measure = () => {
      laneWidth = lane.getBoundingClientRect().width
      lane.style.visibility = laneWidth < 72 ? 'hidden' : ''
    }
    measure()
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(lane)

    let visible = true
    const intersectionObserver = new IntersectionObserver(
      (entries) => { visible = entries.some((entry) => entry.isIntersecting) },
      { threshold: 0 },
    )
    intersectionObserver.observe(section)

    const onScroll = () => {
      const y = window.scrollY
      const result = nextScrollDirection(
        lastYRef.current,
        y,
        directionRef.current,
        performance.now(),
        lastFlipAtRef.current,
      )
      directionRef.current = result.direction
      lastFlipAtRef.current = result.lastFlipAt
      lastYRef.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    const svg = path.ownerSVGElement
    const total = path.getTotalLength()
    let frame = 0
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05) // після tab-switch не стрибаємо
      last = now

      if (visible && laneWidth >= 72 && svg) {
        const rect = section.getBoundingClientRect()
        const progress = Math.max(0, Math.min(1, -rect.top / Math.max(rect.height, 1)))
        const distance = progress * total

        const point = path.getPointAtLength(distance)
        const ahead = path.getPointAtLength(Math.min(distance + 2, total))
        const svgRect = svg.getBoundingClientRect()
        const scaleX = svgRect.width / 100
        const scaleY = svgRect.height / 1000

        // Дотична — у пікселях: viewBox розтягнутий по Y, тому кути з
        // координат viewBox не збігаються з кутом на екрані.
        const tangent = Math.atan2(
          (ahead.y - point.y) * scaleY,
          (ahead.x - point.x) * scaleX,
        )
        const flip = directionRef.current === -1 && progress > 0.02 && progress < 0.98
        const target = (tangent * 180) / Math.PI + 90 + (flip ? 180 : 0)
        const alpha = reducedRef.current ? 1 : 1 - Math.exp(-11 * dt)
        headingRef.current += shortestTurn(headingRef.current, target) * alpha

        if (craftRef.current) {
          craftRef.current.style.transform =
            `translate3d(${point.x * scaleX}px, ${point.y * scaleY}px, 0) ` +
            `rotate(${headingRef.current}deg) translate(-50%, -50%)`
        }
      }

      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      reducedMedia.removeEventListener('change', syncReduced)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
    }
  }, [])

  return (
    <div
      ref={laneRef}
      aria-hidden="true"
      className="hero-craft-lane pointer-events-none absolute inset-y-0 left-0 z-[27] hidden transition-opacity duration-300 lg:block"
      style={{ width: 'var(--craft-lane)', opacity: dimmed ? 0 : 1 }}
    >
      <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 1000" preserveAspectRatio="none">
        {/* м'яке світло дороги */}
        <path
          d={CRAFT_PATH}
          fill="none"
          stroke="#38bdf8"
          strokeOpacity="0.1"
          strokeWidth="7"
          vectorEffect="non-scaling-stroke"
        />
        {/* сам пунктир */}
        <path
          ref={pathRef}
          d={CRAFT_PATH}
          fill="none"
          stroke="#7dd3fc"
          strokeOpacity="0.3"
          strokeWidth="1"
          strokeDasharray="2 8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div ref={craftRef} className="absolute left-0 top-0 will-change-transform">
        <svg width="30" height="40" viewBox="0 0 34 46" className="craft-flame">
          <path d="M17 16 L2 27 L2 31 L17 25 L32 31 L32 27 Z" fill="#93c5fd" />
          <path d="M17 3 C20 9 21 20 21 29 L13 29 C13 20 14 9 17 3 Z" fill="#e0f2fe" />
          <ellipse cx="17" cy="12" rx="2.2" ry="4" fill="#38bdf8" />
          <path d="M17 29 C12.5 36 14 42 17 46 C20 42 21.5 36 17 29 Z" fill="#38bdf8" opacity="0.45" />
          <path d="M17 30 C15.4 34 16 38 17 42 C18 38 18.6 34 17 30 Z" fill="#bae6fd" />
        </svg>
      </div>
    </div>
  )
}
```

### Чому саме так

- **`path.getTotalLength()` — один раз.** Шлях статичний; перераховувати його в
  кожному кадрі немає сенсу.
- **`progress` — 0…1 за один екран скролу.** `-rect.top / rect.height`; hero має
  `min-h-[100svh]`, тому відчуття 1:1: прокрутив 100 px — корабель проїхав ~100 px
  дороги.
- **`flip` тільки в середині шляху.** На `progress ≈ 0` і `≈ 1` гумовий overscroll
  смикає `direction`, і без цього гарда корабель крутиться на місці, хоча нікуди не
  їде.
- **`shortestTurn`** уже покритий тестом у `scripts/hero-orbit.test.ts` — не дублюй.
- **`alpha` для reduced-motion = 1** — розворот миттєвий, без анімації.

---

# 3. Дорога мусить бути хвилястою

## 3.1. Симптом

Поточний `d="M 50 30 C 18 180, 84 330, 48 500 S 18 780, 54 970"` — це 2.5 повільні
хвилі на 940 px висоти. На екрані читається як «трохи крива лінія», а не як
космічна дорога. На референсі — 5–6 виразних хвиль.

## 3.2. Кроки

1. Замінити `d` на `CRAFT_PATH` з §2.3: **п'ять повних хвиль**, амплітуда 26
   одиниць viewBox (≈ 24–41 px залежно від ширини смуги).
2. Малювати **два** `<path>` з тим самим `d`: широкий напівпрозорий (`strokeWidth 7`,
   `opacity 0.1`) як світло дороги і тонкий пунктир (`1px`, `dasharray 2 8`,
   `opacity 0.3`). Це дає ефект «траси», не роблячи лінію кричущою.
3. `ref={pathRef}` — **тільки на тонкому** path. Широкий потрібен лише для вигляду.
4. Не роби дорогу зеленою: зелений на скріні — маркер. Палітра — `#38bdf8` /
   `#7dd3fc`, як у решті hero.
5. Перевірити, що на 1440 px (смуга 80 px) амплітуда не виводить корабель за межі
   смуги: 26 × 0.8 = 20.8 px, півширина корабля 15 px, центр 40 px → краї 4.2…75.8 px.
   Влізає. Тому корабель зменшений до `30×40` (`viewBox` лишається `34×46`).

---

# 4. Мобільний: відсутній, без hydration mismatch

## 4.1. Симптом

`:208` — `if (typeof window !== 'undefined' && window.innerWidth < 1024) return null`.
Це виконується **під час рендера**. Клієнтські компоненти все одно рендеряться на
сервері, тому сервер віддає `<div>`, а мобільний клієнт — `null`. React ловить
розбіжність гідратації й перемальовує дерево.

## 4.2. Кроки

1. Прибрати `window.innerWidth` з рендера повністю.
2. Смуга має `hidden lg:block` (уже додано в коді §2.3) — до 1024 px її немає в
   лейауті, без жодного JS.
3. Видимість у проміжку 1024–1423 px, де смуга є, але вужча за 72 px, керується
   `visibility` з `measure()` (див. §2.3). **Не `display`** — інакше ширина стає 0 і
   після ресайзу смуга не повертається.
4. `ResizeObserver` на смузі перераховує `laneWidth`; RAF пропускає кадри, поки
   `laneWidth < 72`.

---

# 5. Приймання

1. На 1919×918 у лівій смузі видно пунктирну хвилясту дорогу (5 хвиль) і корабель
   біля її верхньої точки; корабель **не** перекриває заголовок і CTA.
2. Крутиш колесо вниз — корабель їде вниз **рівно на стільки, на скільки
   прокрутилась сторінка**; зупинив скрол — корабель завмер (факел продовжує
   дихати). Автопрокрутки немає.
3. Крутиш угору — за ~250 мс корабель розвертається носом угору, факел переїжджає
   під ніс; на хвилях він нахиляється за дотичною.
4. Швидка зміна напрямку не викликає трясіння (мертва зона 2 px / 140 мс).
5. На 1440×900 корабель їде по дорозі й не виходить за смугу; на 1280×800 і
   390×844 корабля **немає**, горизонтального скролу немає.
6. Ресайз 390 → 1440 без перезавантаження: корабель з'являється (перевірка
   `visibility`, а не `display`).
7. `mode === 'focus' / 'detail'` — смуга плавно гасне, після повернення в `hero` —
   знову видима.
8. `prefers-reduced-motion: reduce` — факел не пульсує, розворот миттєвий, рух по
   скролу працює.
9. Консоль: жодного `Hydration failed` / `Text content does not match`.

# 6. Гейти

```bash
npx tsc --noEmit
npm run lint                 # 0 errors
npm run test:hero-orbit      # shortestTurn / nextScrollDirection не зламані
npm run build                # exit 0
```

Окремий юніт-тест не потрібен: уся логіка напрямку вже в `hero-orbit-math.ts` і
покрита `scripts/hero-orbit.test.ts`; нова робота — суто візуальна.

# 7. Чого не робити

- Не переносити смугу направо. Власник явно уточнив: **зліва** (`left-0`).
- Не повертати drag/стрілки/hover-паузу з конвеєра — корабель керується **тільки
  скролом**.
- Не додавати `display: none` інлайн для приховування смуги (див. §4.2).
- Не чіпати `hero-space-scene.tsx`, `planet-controller.ts`, `planet-spots.ts` —
  планета й маркери поза задачею.
- Не змінювати `app/globals.css:344-361` (`--craft-lane`, `.craft-flame`,
  `craft-burn`) — вони вже правильні; правка лише в компоненті.
- Не робити дорогу зеленою і не додавати нових кольорів.
- Не комітити чужі незакомічені файли, якщо вони з'являться в дереві.

---

# 8. Пост-рев'ю (2026-12-03)

Після здачі перевірка на живій сторінці знайшла три дефекти, яких не було в
початковому плані:

1. **Смуга була `absolute`.** `progress = -rect.top / rect.height` додавався до
   елемента, який сам їде вгору разом із секцією, тому `laneTop + p·H ≡ 0` —
   корабель стояв біля верхнього краю, а не рухався вниз. Виправлено на `fixed`.
2. **`fixed` без кліпу висів над наступною секцією.** Додано
   `clip-path: inset(0 0 (100vh − rect.bottom) 0)` на внутрішню обгортку — дорога
   обрізається рівно по нижньому краю hero.
3. **`--craft-lane` нижче 2xl рахувалася від `100% − 4rem`**, хоча контейнер там
   `max-w-7xl` (1280px). На 1440 це давало 32px замість 80px, і корабель був
   прихований. Додано брейкпойнт: до 1536 — `min(100% − 4rem, 1280px)`, далі —
   `1600px`.

Коміт `0617255`. Перевірено: 1919 (корабель 103 → 405 → 764 px), 1440 (80px
смуга, корабель у ній), 390 (display:none, без горизонтального скролу), розворот
187° → 350°.
