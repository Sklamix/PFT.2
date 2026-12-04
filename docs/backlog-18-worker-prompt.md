# Backlog 18 — тінь планети всередині кільця + космічний літак у лівому коридорі на скролі

Дві незалежні правки на лендінгу. Формат кожної: **симптом → причина (файл:рядок) →
кроки → приймання**. Пакети не перетинаються: §1 — 3D-сцена, §2 — DOM-оверлей поверх
неї. Роби по порядку, але коміти можна окремо.

| # | Правка | Основні файли | Ризик |
| - | ------ | ------------- | ----- |
| 1 | Темне коло (атмосфера) вилазить за золоте кільце знизу/справа | `components/home/hero-space-scene.tsx`, новий `components/home/hero-orbit-math.ts` | середній — треба пояснити проєкцію, а не «підібрати число» |
| 2 | Порожній лівий коридор: маленький літак на скролі з синім слідом і розворотом | новий `components/home/scroll-craft.tsx`, `hero-orbit-math.ts` (чиста математика), `components/hero.tsx`, `app/globals.css` | середній — RAF + напрямок скролу + доступність |

## 0. Референси

| # | Файл | Що з нього брати |
| - | ---- | ---------------- |
| 1 | `docs/backlog-18-assets/01-shadow-outside-ring.png` | Обведене червоним **темне кільце**, яке виходить за золоту лінію внизу й справа |
| 2 | `docs/backlog-18-assets/02-left-gutter-empty.png` | Обведена червоним **порожня вертикальна смуга** ліворуч від контенту — туди йде літак |

Обидва файли вже в репо, відкривай локально. Скрін 2 знято на 1918×924 — саме на такій
ширині коридор найширший (~159 px), і саме тут ефект видно найкраще.

---

# 1. Темна тінь виходить за межі золотого кільця

## 1.1. Симптом

На `01-shadow-outside-ring.png` планета оточена **широкою темно-сірою смугою**. Угорі
й зліва вона лежить усередині золотої лінії — це нормально. Але в нижньому правому
секторі (обведено червоним) ця смуга **перетинає золоту лінію й виходить назовні**,
утворюючи темний ореол на тлі зірок. Виглядає як «тінь planetи, що вилізла з орбіти».

Зараз цю смугу багато хто сприймає як тінь або другу планету — це **не** тінь і не
друга сфера. Це mesh атмосфери.

## 1.2. Причина (важливо зрозуміти, перш ніж міняти цифру)

`components/home/hero-space-scene.tsx:247-250`:

```tsx
<mesh ref={atmosphere} scale={2.4}>
  <sphereGeometry args={[1, 32, 32]} />
  <meshBasicMaterial color="#38bdf8" transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} />
</mesh>
```

Кільце — це `torusGeometry args={[2.62, …]}` у `<group rotation={[0.18, 0, -0.08]}>`
(`:257-265`). Тобто **коло нахилене** на 10.3° по X і 4.6° по Z. Подальша проєкція
не однакова для ближньої й дальньої дуги:

- ближня дуга (верх) наближається до камери → проєктується **більшою**;
- дальня дуга (низ) віддаляється → проєктується **меншою**.

Сфера атмосфери не залежить від повороту: її силует — завжди коло радіуса
`asin(R / d)` кутових одиниць, де `R = 2.4 × scale`, `d = 8.4 − earthZ` (камера
`position z = 8.4` на `:404`, `earthZ` на `:310`).

Підставимо реальні значення (`centerZ = −0.45`, `scale ≈ 0.9…1.0`):

| `scale` | Мін. проєктований радіус дальньої дуги кільця | Силует атмосфери `R=2.4` | Різниця |
| ------- | --------------------------------------------- | ------------------------ | ------- |
| 0.9 | 0.2502 | 0.2517 | **+0.6% — уже вилазить** |
| 1.0 | 0.2766 | 0.2817 | **+1.9%** |
| 1.2 | 0.3286 | 0.3442 | **+4.7%** |
| 1.4 | 0.3796 | 0.4104 | **+8.1%** |

Тобто чим більший масштаб (високий екран, режим `focus` із `×1.2`), тим сильніше
смуга вилазить. Підбір `z` або поворот отримаємо тим самим ефектом з іншого боку —
проблема в **співвідношенні радіусів після проєкції**, а не в позиції.

## 1.3. Кроки

1. Додати `components/home/hero-orbit-math.ts` — чисті константи й функції без React
   і без WebGL, щоб правило можна було перевірити тестом:

```ts
/** Камера сцени: components/home/hero-space-scene.tsx:404 */
export const HERO_CAMERA_Z = 8.4
export const RING_RADIUS = 2.62
export const RING_TILT_X = 0.18
export const RING_TILT_Z = -0.08
/** Новий радіус атмосфери: див. пояснення нижче */
export const ATMOSPHERE_RADIUS = 2.18

/**
 * Найменший кутовий радіус кільця в проєкції — шукаємо по точках кола,
 * бо через нахил він досягається на дальній дузі, а не «де завгодно».
 */
export function minProjectedRingRadius(scale: number, centerZ: number): number {
  const distance = HERO_CAMERA_Z - centerZ
  let minimum = Infinity
  for (let i = 0; i < 720; i += 1) {
    const angle = (i * Math.PI) / 360
    const x = RING_RADIUS * Math.cos(angle) * scale
    const y = RING_RADIUS * Math.sin(angle) * scale
    // Спочатку Z-поворот, потім X-нахил — як у <group rotation=[x,0,z]>.
    const x1 = x * Math.cos(RING_TILT_Z) - y * Math.sin(RING_TILT_Z)
    const y1 = x * Math.sin(RING_TILT_Z) + y * Math.cos(RING_TILT_Z)
    const y2 = y1 * Math.cos(RING_TILT_X)
    const z2 = y1 * Math.sin(RING_TILT_X)
    minimum = Math.min(minimum, Math.hypot(x1, y2) / (distance - z2))
  }
  return minimum
}

/** Кутовий силует сфери: tan(asin(R / d)). */
export function atmosphereProjectedRadius(scale: number, centerZ: number): number {
  const distance = HERO_CAMERA_Z - centerZ
  const radius = ATMOSPHERE_RADIUS * scale
  return Math.tan(Math.asin(radius / distance))
}
```

2. У `hero-space-scene.tsx`:
   - імпортувати `ATMOSPHERE_RADIUS` звідти;
   - замінити `scale={2.4}` на `scale={ATMOSPHERE_RADIUS}`;
   - **не чіпати** колір, `opacity`, blending, `depthWrite` — світіння лишається
     таким самим за інтенсивністю, просто стає вузьким ободком біля планети.

3. Чому `2.18`, а не `2.25`:
   - `2.25` все ще вилазить на `scale = 1.4` (на 0.34%);
   - `2.2` дає запас ~2.2% на `1.4`, але **0.6% на `1.6`** — занадто мало для
     майбутніх змін `targetScale`;
   - `2.18` = поверхня планети `2.1` + 0.08 ободка. На `scale` 0.7…1.4 і
     `centerZ` −0.8 / −0.55 / −0.45 запас від дальньої дуги кільця **3.2…11%**.
     Це виглядає як такий самий м'який ореол, але вже всередині лінії.

4. Додати тест `scripts/hero-orbit.test.ts`:

```ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ATMOSPHERE_RADIUS,
  atmosphereProjectedRadius,
  minProjectedRingRadius,
} from '../components/home/hero-orbit-math'

test('atmosphere stays inside the tilted ring on every scene depth and zoom', () => {
  for (const centerZ of [-0.8, -0.55, -0.45]) {
    for (const scale of [0.7, 0.9, 1, 1.2, 1.4]) {
      const glow = atmosphereProjectedRadius(scale, centerZ)
      const ring = minProjectedRingRadius(scale, centerZ)
      assert.ok(
        glow < ring * 0.98,
        `glow leaks at z=${centerZ} scale=${scale}: ${glow.toFixed(4)} >= ${ring.toFixed(4)}`,
      )
    }
  }
})

test('glow remains a rim, not a haze', () => {
  assert.ok(ATMOSPHERE_RADIUS > 2.1 && ATMOSPHERE_RADIUS < 2.25)
})
```

5. Підключити `test:hero-orbit` у `package.json` так само, як `test:planet-spots`:

```json
"test:hero-orbit": "node scripts/run-db-free-tests.cjs --import tsx --test scripts/hero-orbit.test.ts"
```

і додати `&& npm run test:hero-orbit` у кінець `test:unit` (зараз він закінчується
`… && npm run test:planet-spots`; додай сорок сьомим, не переписуй усього ланцюжка).

## 1.4. Приймання

1. На 1918×924, 1440×900, 1024×768 і 390×844 темної смуги **поза** золотою лінією
   немає — жодного пікселя. Дивись саме нижній правий сектор, як на скріні.
2. Режим `focus` (клік по планеті → `×1.2`) і `detail` (`×1.08`) — смуга лишається
   всередині.
3. Drag планети, наведення миші (parallax) і обертання Землі нічого не ламають:
   це не `earth.current`, а окремий mesh у групі.
4. Місяць (`r = 2.36`, backlog-17) лишається на місці — він у групі кільця, а не в
   атмосфері. Новоутворений ободок `2.18` **не** має його перекривати.
5. `npm run test:hero-orbit` → `# fail 0`.

---

# 2. Космічний літак у порожньому лівому коридорі

## 2.1. Симптом і бажана поведінка

На `02-left-gutter-empty.png` червоним обведено порожню смугу між краєм екрана й
контентною колонкою (`max-w-7xl` / `2xl:max-w-[1600px]` у `hero.tsx:240`). На 1918 px
її ширина `(1918 − 1600) / 2 = 159 px`, по вертикалі вона йде від шапки до низу hero.
Нічого, крім зірок і сітки, там немає.

Хочемо: **маленький космічний літак** (~34×46 px) летить уверх/вниз по цій смузі
вздовж наміченої траєкторії. Позиція прив'язана до **колеса миші / скролу**, а не до
часу: скролиш вниз — летить вниз, скролиш вгору — летить вгору. Позаду — синій
паливний слід. Коли напрямок скролу міняється, літак **з анімацією розвертається**
(ніс і полум'я міняються місцями).

## 2.2. Де саме в DOM

`components/hero.tsx` — шари вже розкладені:

| z | Що | Рядок |
| - | -- | ----- |
| 0 | фонові градієнти й сітка | 178-188 |
| 10 | сині blur-плями | 190-205 |
| 20 | `<HeroSpaceScene>` (canvas) | 207-216 |
| 25 | затемнюючий horizontal gradient | 218 |
| 26 | backdrop режиму explorer | 220-234 |
| 30 | контент (заголовок, CTA, картки) | 236-363 |
| 45 | картка маркера | 381-396 |

Літак має бути **над** затемненням `z-25`, бо інакше на лівому краю його
`rgba(7,11,22,0.86)` майже повністю з'їсть. Але він **декоративний**: тож
`z-[27]`, `pointer-events-none`, `aria-hidden="true"`, без tabindex, без кліків.
Коли відкритий explorer (`mode !== 'hero'`), додай `opacity-0` через `transition`
300 мс — у фокус-режимі він заважає.

Створи `components/home/scroll-craft.tsx` (`'use client'`) і підключи в `hero.tsx`
одразу після `<div className="... z-[25] ...">` (після рядка 218):

```tsx
<ScrollCraft dimmed={mode !== 'hero'} />
```

Нічого іншого в `hero.tsx` не міняй — зокрема не чіпай `planetSlotRef`, `PlanetHotspots`
і логіку `navigateToSection`.

## 2.3. Ширина коридору — не хардкод

Коридор існує тільки тоді, коли контент вужчий за екран. Ширина рахується з того
тим самим `max-w`, що й у `:240`:

```tsx
<div
  ref={laneRef}
  aria-hidden="true"
  className="pointer-events-none absolute inset-y-0 left-0 z-[27]"
  style={{ width: 'var(--craft-lane)' }}
>
```

```css
/* app/globals.css, поруч із .planet (~:243) */
.hero-craft-lane {
  --craft-lane: max(0px, calc((100% - min(100% - 4rem, 1600px)) / 2));
}
```

На 1918 px → 159 px. На 1600 px → 32 px. На 1440 px → 80 px. На 1280 px → 0.
У `useEffect` вимірюй `laneRef.current.getBoundingClientRect().width` через
`ResizeObserver` і **не рендери нічого, якщо ширина < 72 px** — інакше літак
вилазитиме на текст заголовка. На мобільному (`< 1024 px`) смуги немає взагалі.

Траєкторія малюється в тому ж самому SVG, що й літак. Лінія тонка, пунктирна,
малопомітна — це «вже закладений шлях», який бачить око:

```tsx
<svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 1000" preserveAspectRatio="none">
  <path
    ref={pathRef}
    d="M 50 30 C 18 180, 84 330, 48 500 S 18 780, 54 970"
    fill="none"
    stroke="#38bdf8"
    strokeOpacity="0.14"
    strokeWidth="1"
    strokeDasharray="3 7"
    vectorEffect="non-scaling-stroke"
  />
</svg>
```

`preserveAspectRatio="none"` розтягує viewBox по осі Y (смуга висока й вузька),
тому **не бери кут нахилу напряму з координат viewBox** — див. §2.5.

## 2.4. Позиція = скрол, а не час

Слухач скролу тільки записує стан; усі виміри — в одному `requestAnimationFrame`:

```ts
let targetScroll = window.scrollY
let direction: 1 | -1 = 1

const onScroll = () => {
  targetScroll = window.scrollY
  // …
}
window.addEventListener('scroll', onScroll, { passive: true })
```

У кадрі:

```ts
const rect = section.getBoundingClientRect() // section = lane.closest('section')
const progress = clamp(-rect.top / Math.max(rect.height, 1), 0, 1)
const length = path.getTotalLength()
const point = path.getPointAtLength(progress * length)
```

`progress` іде `0 → 1` рівно за один екран скролу hero. Коли hero вже за межею
(ease out), літак лишається в кінці шляху й плавно зникає (`opacity → 0`), щоб не
висів над наступною секцією. Використовуй `IntersectionObserver` на `<section id="top">`,
щоб зупинити RAF, коли hero не видно, і `visibilitychange` — коли таб неактивний.
Жодного `setState` у кадрі: тільки `element.style.transform`.

## 2.5. Нахил і розворот

Тangent рахуй **у пікселях**, бо viewBox розтягнутий:

```ts
const rectSvg = svg.getBoundingClientRect()
const toPx = (p: DOMPoint) => ({
  x: (p.x / 100) * rectSvg.width,
  y: (p.y / 1000) * rectSvg.height,
})
const a = toPx(path.getPointAtLength(distance))
const b = toPx(path.getPointAtLength(Math.min(distance + 2, length)))
const tangentDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
```

SVG літика малюй **носом догори**, тож базовий кут = `tangentDeg + 90`.
Розворот:

```ts
let heading = 90
const onScroll = () => {
  const y = window.scrollY
  const dy = y - lastY
  lastY = y
  const now = performance.now()
  if (Math.abs(dy) >= 2 && now - lastFlipAt > 140) {
    const next: 1 | -1 = dy > 0 ? 1 : -1
    if (next !== direction) {
      direction = next
      lastFlipAt = now
    }
  }
}

const target = tangentDeg + 90 + (direction === -1 ? 180 : 0)
const delta = ((target - heading + 540) % 360) - 180 // найкоротша дуга
heading += delta * (1 - Math.exp(-11 * dt))
craft.style.transform =
  `translate3d(${a.x}px, ${a.y}px, 0) rotate(${heading}deg) translate(-50%, -50%)`
```

Обов'язкові деталі:

- **Мертва зона 2 px і затримка 140 мс.** Без них трекпад (`deltaY: 1, -1, 1…`)
  змусить літак смикатися туди-сюди кожен кадр.
- **Найкоротша дуга** `((t−h+540)%360)−170…180`. Інакше з 179° у −179° він
  обертатиметься на 358° замість 2°.
- `dt = Math.min((now - last) / 1000, 0.05)` — після перемикання таба не стрибати.
- Під час розвороту **полум'я автоматично опиняється позаду**, бо воно частина
  того самого `<svg>`, що обертається. Не роби окремий transform для полум'я.

## 2.6. Сам літак і пальне

Компактний SVG 34×46, видимий на темному фоні, але не «іграшковий»:

```tsx
<div ref={craftRef} className="absolute left-0 top-0 will-change-transform">
  <svg width="34" height="46" viewBox="0 0 34 46" className="craft-flame">
    {/* крила */}
    <path d="M17 16 L2 27 L2 31 L17 25 L32 31 L32 27 Z" fill="#93c5fd" />
    {/* корпус, ніс догори */}
    <path d="M17 3 C20 9 21 20 21 29 L13 29 C13 20 14 9 17 3 Z" fill="#e0f2fe" />
    {/* кабіна */}
    <ellipse cx="17" cy="12" rx="2.2" ry="4" fill="#38bdf8" />
    {/* зовнішній синій факел */}
    <path d="M17 29 C12.5 36 14 42 17 46 C20 42 21.5 36 17 29 Z" fill="#38bdf8" opacity="0.45" />
    {/* ядро */}
    <path d="M17 30 C15.4 34 16 38 17 42 C18 38 18.6 34 17 30 Z" fill="#bae6fd" />
  </svg>
</div>
```

Кольори — з наявної палітри (`#38bdf8`, `#93c5fd`, `#bae6fd`, `#e0f2fe`), жодних
нових токенів. М'яке світіння — через CSS, не через фільтр WebGL:

```css
.craft-flame {
  filter: drop-shadow(0 0 6px rgb(56 189 248 / 0.75));
  transform-origin: 50% 100%;
  animation: craft-burn 900ms ease-in-out infinite;
}
@keyframes craft-burn {
  0%, 100% { opacity: 0.72; transform: scaleY(0.92); }
  50%      { opacity: 1;    transform: scaleY(1.12); }
}
@media (prefers-reduced-motion: reduce) {
  .craft-flame { animation: none; opacity: 0.9; }
}
```

Слід позаду літака не має бути довшим за ~50 px і не має зачіпати контент:
коридор вузький. Жодних частинок/іскр — одна хвиля полум'я + drop-shadow.

## 2.7. Доступність і продуктивність

1. `aria-hidden="true"` на контейнері, `pointer-events-none`, без `tabIndex`, без
   `<title>` — це чиста декорація, скрін-рідер не має її озвучувати.
2. `prefers-reduced-motion`: вимикаємо лише `@keyframes craft-burn` і CSS-переходи.
   **Рух від скролу лишаємо** — це пряма дія користувача, а не фонова анімація.
   Розворот у цьому режимі — миттєвий (або 120 мс замість ~300 мс).
3. Один RAF на весь компонент. У слухачі скролу — лише присвоєння числа.
4. `will-change-transform` тільки на самому літаку, не на SVG-шляху.
5. Не додавай залежностей (framer-motion, gsap, lenis). Усього ~110 рядків.
6. Не змінюй `scroll-behavior` на `<html>` — `navigateToSection()` покладається
   на нативний `scrollIntoView({ behavior: 'smooth' })`.

## 2.8. Чиста математика + тест

Щоб логіку розвороту не довелося ловити очима, винеси дві функції в
`components/home/hero-orbit-math.ts` (той самий файл, що й §1):

```ts
export function nextScrollDirection(
  previousY: number,
  currentY: number,
  current: 1 | -1,
  now: number,
  lastFlipAt: number,
): { direction: 1 | -1; lastFlipAt: number } {
  const dy = currentY - previousY
  if (Math.abs(dy) < 2 || now - lastFlipAt < 140) return { direction: current, lastFlipAt }
  const next: 1 | -1 = dy > 0 ? 1 : -1
  return next === current
    ? { direction: current, lastFlipAt }
    : { direction: next, lastFlipAt: now }
}

/** Поворот найкоротшою дугою: 179° → −179° це 2°, а не 358°. */
export function shortestTurn(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180
}
```

`scripts/scroll-craft.test.ts`:

```ts
test('ignores trackpad jitter', () => {
  const r = nextScrollDirection(100, 101, 1, 1000, 0)
  assert.equal(r.direction, 1)
  assert.equal(r.lastFlipAt, 0)
})

test('flips on a real direction change', () => {
  const r = nextScrollDirection(500, 480, 1, 1000, 0)
  assert.equal(r.direction, -1)
  assert.equal(r.lastFlipAt, 1000)
})

test('does not flip twice within the hold window', () => {
  const r = nextScrollDirection(480, 500, -1, 1100, 1000)
  assert.equal(r.direction, -1)
})

test('turns the short way round', () => {
  assert.ok(Math.abs(shortestTurn(179, -179) - 2) < 1e-9)
  assert.ok(Math.abs(shortestTurn(-90, 90) - 180) < 1e-9)
})
```

`"test:scroll-craft": "node scripts/run-db-free-tests.cjs --import tsx --test scripts/scroll-craft.test.ts"`
+ `&& npm run test:scroll-craft` у кінець `test:unit`.

## 2.9. Приймання

1. На 1918×924 у лівій смузі видно тонкий пунктирний шлях і маленький літак із
   синім факелом. Він **не перекриває** текст, CTA й картки.
2. Крутиш колесо вниз — літак повзе вниз, ніс униз, полум'я згори. Крутиш вгору —
   за ~250 мс він розвертається носом догори, полум'я переміщається під ніс.
3. Різка зміна напрямку (вгору → вниз) не викликає багаторазового «трясіння».
4. Якщо зупинити скрол, літак **замирає** на місці (факел продовжує дихати).
   Він не їде сам, як конвеєр сертифікатів.
5. Прокрутивши повністю повз hero — літак зникає разом із секцією, RAF зупинено.
6. На 1440×900 літак є (смуга 80 px); на 1280×800 і на мобільному — смуги немає,
   компонент нічого не рендерить, горизонтальний скрол не з'являється.
7. `mode === 'focus' / 'detail'` (клік по планеті або маркеру) — літак плавно
   гасне, повертається разом із режимом `hero`.
8. `prefers-reduced-motion: reduce` — факел не пульсує, рух по скролу і розворот
   працюють.
9. `npm run test:scroll-craft` → `# fail 0`, `npm run test:hero-orbit` → `# fail 0`.

---

# 3. Гейти перед пушем

```bash
npx tsc --noEmit
npm run lint                 # 0 errors; наявні warning-и не збільшуємо
npm run test:hero-orbit
npm run test:scroll-craft
npm run test:planet-spots    # не зламався з backbone-17
npm run build                # exit 0
```

Повний `npm run test:unit` — ланцюжок із 46+ скриптів, іде 10+ хвилин. Не гони його
через `| tail`: вивід не флашиться й команда висить. Пиши в
`> /tmp/unit.log 2>&1` і читай після `echo exit=$?`.

Візуальна перевірка обов'язкова: підйом на `next dev`, скрін на 1918 / 1440 / 1024 /
390, плюс 20 кадрів скролу вгору-вниз із трекпадом (перевірка мертвої зони).

# 4. Чого не робити

- Не чіпай `torusGeometry`, `rotation={[0.18, 0, -0.08]}` групи й позицію місяця
  `r = 2.36` — backlog-17 щойно прийнятий, відкат не потрібен.
- Не «прибирай тінь» через `opacity: 0` на атмосфері — вона тримає blueshift навколо
  планети, треба саме звузити радіус.
- Не додавай літак у WebGL-сцену: він буде під шаром `z-25` і на лівому краю його
  майже не видно; крім того, обертати SVG набагато простіше, ніж меш із полум'ям.
- Не роби `position: fixed` — смуга належить hero і має зникати разом із нею.
- Не чіпай `planet-controller.ts`, `planet-hotspots.tsx`, `payout-proofs.tsx` і
  `admin-desk.tsx` — це сусідні backlog-и.
- Не міняй `hero.tsx:218` gradient і z-порядок інших шарів.
- Не додавай нових кольорів у `tailwind.config`/CSS-токени — палітра вже є.
- Не коміть чужі нестрокові файли, які зараз у робочому дереві (`docs/design/shots/**`,
  `docs/reports/**`, `next-env.d.ts`) — це інші воркери.
