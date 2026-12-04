# Backlog 19 — 3D-телефон iPhone 18 Pro Max на сторінці термінала + swap колонок

Три правки в одному блоці `/terminal`. Формат: **симптом → де саме (файл:рядок) →
кроки → приймання**. Пакети йдуть у порядку 1 → 2 → 3: спершу обгортка, потім
корпус, потім перестановка.

| # | Правка | Основні файли | Ризик |
| - | ------ | ------------- | ----- |
| 1 | Телефон плоский, його не можна крутити | новий `components/terminal-page/phone-stage.tsx`, `app/globals.css` | середній |
| 2 | Корпус «якогось смартфона» → iPhone 18 Pro Max | `components/terminal-page/phone.tsx` | низький |
| 3 | Текст зліва / телефон справа → поміняти місцями | `components/terminal-page/hero.tsx` | низький |

## 0. Референси

| # | Файл | Що з нього брати |
| - | ---- | ---------------- |
| 1 | `docs/backlog-19-assets/01-phone-terminal-hero-before.png` | **Як зараз:** `Your desk. Not a dashboard.` ліворуч, плоский телефон у червоному колі праворуч |
| 2 | `docs/backlog-19-assets/02-swap-phone-and-text.png` | Червона двостороння стрілка між колонками — **поміняти телефон і текст місцями** |

Обидва файли вже в репо.

> ⚠️ **Перед початком.** У робочому дереві зараз чужі незакомічені правки в
> `components/terminal-page/hero.tsx` (додано `<DownloadMenu />`), `demo-data.ts`,
> `workspace.tsx` і нові `download-menu.tsx`, `workspace-demo.tsx`,
> `workspace-panels.tsx`. **Не відкочуй і не переписуй їх.** Працюй поверх поточного
> стану файлів; коміт роби тільки своїми файлами. `phone.tsx` наразі чистий.

---

# 1. Телефон можна крутити в 3D

## 1.1. Симптом

На `01-phone-terminal-hero-before.png` телефон — плоский DOM-прямокутник із
`rounded-[38px]` (`phone.tsx:50`). Він виглядає як скріншот, наклеєний на сторінку:
немає товщини, рамки з відблиском, бічних кнопок, і його неможливо повернути.

Хочемо: легкий 3/4-нахил, товщину, титанову рамку й **drag-обертання мишкою/пальцем**
по обох осях з інерційним затуханням.

## 1.2. Рішення — CSS 3D, не другий WebGL-канвас

Створи `components/terminal-page/phone-stage.tsx` (`'use client'`). Він **не малює**
телефон, а обгортає вже наявний `<Phone>` у perspective-сцену. Чому не R3F:

- екран телефона — живий DOM із Tailwind і `TerminalChart`; у WebGL його довелося б
  перетворювати на текстуру, і текст/графік стали б розмитими;
- `drei <Html transform>` тримає DOM, але блокує pointer-події й додає другий
  WebGL-контекст поруч із планетою на головній — зайва вартість;
- у `phone.tsx:4-7` прямо написано: макет має лишатися синхронним із `/m` shell.
  Перенесення в 3D-текстуру цю синхронізацію ламає.

CSS-трансформ дає справжній вигляд обертаного об'єкта при crispy тексті.

## 1.3. Кроки

```tsx
'use client'
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function PhoneStage({ children }: { children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null)
  const base = useRef({ x: -4, y: -16 })     // початковий 3/4-ракурс
  const current = useRef({ x: -4, y: -16 })
  const drag = useRef<{ id: number; x: number; y: number; bx: number; by: number } | null>(null)
  const reduced = useRef(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { reduced.current = media.matches }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05) // після tab-switch не стрибаємо
      last = now
      const sway = reduced.current ? 0 : Math.sin(now * 0.00035) * 5
      const tx = clamp(base.current.x, -12, 12)
      const ty = clamp(base.current.y + sway, -34, 34)
      current.current.x += (tx - current.current.x) * (1 - Math.exp(-8 * dt))
      current.current.y += (ty - current.current.y) * (1 - Math.exp(-8 * dt))
      if (body.current) {
        body.current.style.transform =
          `rotateX(${current.current.x}deg) rotateY(${current.current.y}deg)`
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      bx: base.current.x,
      by: base.current.y,
    }
  }
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    base.current.y = clamp(d.by + (event.clientX - d.x) * 0.16, -32, 32)
    // На тач-пристрої вертикальний жест лишається скролом сторінки.
    if (event.pointerType === 'mouse') {
      base.current.x = clamp(d.bx - (event.clientY - d.y) * 0.1, -12, 12)
    }
  }
  const onUp = () => { drag.current = null }

  return (
    <div
      role="img"
      aria-label="PFT terminal preview on an iPhone 18 Pro Max — drag to rotate"
      className="phone-stage relative mx-auto w-full max-w-[340px] select-none"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div ref={body} className="phone-stage__body [transform-style:preserve-3d] will-change-transform" aria-hidden="true">
        {children}
      </div>
    </div>
  )
}
```

Стилі в `app/globals.css` (поруч із `.planet`, ~`:243`):

```css
.phone-stage {
  perspective: 1200px;
  touch-action: pan-y;   /* вертикальний скрол не ламаємо */
  cursor: grab;
}
.phone-stage:active { cursor: grabbing; }
.phone-stage__body { transform-origin: 50% 50%; }
```

Обов'язкові деталі:

1. **`touch-action: pan-y`.** Без нього мобільний браузер забере жест собі, і
   телефон не повертатиметься. Горизонтальний drag обертає `rotateY`, вертикальний
   мишкою — `rotateX` у межах ±12°.
2. **`role="img"` + `aria-label`; усередині `aria-hidden="true"`.** Це product
   preview, а не інтерактивний застосунок: скрін-рідер озвучує один лейбл, а не
   двадцять демо-цифр. Підпис «Drag to rotate» — окремим `<p>` **поза** role="img".
3. **Кут не скидається після відпускання** — користувач сам вибирає ракурс.
   `sway ±5°` — лише дихання, поверх вибраного `base`.
4. **Не перехоплюй `wheel`** — колесо має скролити сторінку (на відміну від
   літака з backlog-18, тут скрол не є керуванням).
5. Один RAF на компонент, жодного `setState` у кадрі.

---

# 2. Корпус iPhone 18 Pro Max

## 2.1. Що міняти в `phone.tsx`

Зовнішній контейнер `:50` — зараз `w-full max-w-[310px] rounded-[38px] border
border-white/10 bg-[#070b16] p-2 shadow-[…]`. Заміни на титановий корпус із
співвідношенням екрана ~6.9" (`1320:2868 ≈ 1:2.17`):

```tsx
<div className="relative mx-auto aspect-[1320/2868] w-full max-w-[310px] rounded-[52px] bg-linear-to-br from-[#98a2b3] via-[#202634] to-[#596273] p-[3px] shadow-[0_60px_140px_-60px_rgba(67,136,255,0.85),0_20px_50px_-30px_rgba(0,0,0,0.9)]">
  {/* задня кришка дає товщину при повороті */}
  <div
    aria-hidden="true"
    className="absolute inset-y-[3px] -inset-x-[2px] -z-10 rounded-[52px] bg-linear-to-br from-[#2b3140] to-[#080b12]"
    style={{ transform: 'translateZ(-14px)' }}
  />
  {/* бічні кнопки */}
  <span aria-hidden="true" className="absolute -left-[3px] top-[21%] h-[30px] w-[3px] rounded-l bg-linear-to-b from-[#aab4c6] to-[#3d4657]" style={{ transform: 'translateZ(-2px)' }} />
  <span aria-hidden="true" className="absolute -left-[3px] top-[31%] h-[46px] w-[3px] rounded-l bg-linear-to-b from-[#aab4c6] to-[#3d4657]" style={{ transform: 'translateZ(-2px)' }} />
  <span aria-hidden="true" className="absolute -right-[3px] top-[29%] h-[54px] w-[3px] rounded-r bg-linear-to-b from-[#aab4c6] to-[#3d4657]" style={{ transform: 'translateZ(-2px)' }} />

  <div className="relative h-full overflow-hidden rounded-[49px] border border-black/70 bg-[#070b16] p-[3px]">
    <div className="relative h-full overflow-hidden rounded-[46px] bg-[#0b1122]">
      {/* Dynamic Island замість просто рядка «9:41» по центру (`:67`) */}
      <div aria-hidden="true" className="absolute left-1/2 top-[8px] z-20 h-[22px] w-[82px] -translate-x-1/2 rounded-full bg-black shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]">
        <span className="absolute right-[7px] top-1/2 size-[7px] -translate-y-1/2 rounded-full bg-[#0b1122]" />
      </div>
      {/* скляний відблиск */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 rounded-[46px] bg-linear-to-tr from-transparent via-white/[0.03] to-white/[0.07]" />
      {/* у весь існуючий вміст екрана — без змін */}
    </div>
  </div>
</div>
```

## 2.2. Деталі, які роблять саме 18 Pro Max, а не «абиякий айфон»

- **Dynamic Island**, а не «виріз-горбок» і не звичайний статус-бар. Час `9:41`
  (`phone.tsx:67`) лишається **зліва** від острова, праворуч — маленькі іконки
  сигналу / Wi-Fi / акумулятора. Розташування часу по центру зараз неправильне.
- **Титановий край**: не чистий `#070b16`, а градієнт сірі-metal + тонкий
  `border-black/70` між рамкою і склом. Без цього при `rotateY(30°)` край зливається
  з фоном.
- **Кнопки**: зліва Action + дві групові гучності, справа живлення. Три-чотири
  смужки по 3 px — достатньо, не малюй реалістичну 3D-модель.
- **USB-C** маленьким темним овалом по центру нижнього краю, `translateZ(-2px)`.
- **Співвідношення**: висота = `2.17 ×` ширина. Поточний вміст (`h-20` chart на
  `:118`) коротший за це — **розтягни проміжки й зроби графік `h-28`**, щоб заповнити
  екран. Не масштабуй у весь екран через `transform: scale()`: текст стане розмитим,
  а `tabular-nums` цифри — нерівними.
- Жодних нових брендових логотипів/написів «iPhone 18 Pro Max» на екрані — це
  макет продукту PFT, а не реклама Apple.

## 2.3. Приймання

1. На 1440×900 телефон повністю вліз у viewport (шапка + hero), нижній край не
   обрізаний, графік і кнопки SELL/BUY читаються.
2. При `rotateY(±30°)` видно титановий край, задню кришку й бічні кнопки; екран
   залишається непрозорим (не «скляна картка» наскрізь).
3. Зміст екрана — той самий `DEMO` з `demo-data.ts`: `$27,284.60`, Funded badge,
   EURUSD, Live, meters. **Не вигадуй нових цифр.**
4. `Phone` залишається чистим presentational компонентом: без стор, без
   `useState`, без нових props окрім наявних `variant` / `chartId`.

---

# 3. Поміняти телефон і текст місцями

## 3.1. Де саме

`components/terminal-page/hero.tsx`:

- `:16` — фоновий радіальний градієнт `ellipse_at_15%_35%` (під старим розташуванням
  тексту);
- `:18` — `grid lg:grid-cols-[1.05fr_0.95fr]`;
- `:19-49` — текстова колонка;
- `:50-52` — обгортка телефона `flex justify-center lg:justify-end`.

## 3.2. Кроки

1. **Порядок у DOM лишаємо текстом першим** (це правильний порядок читання для
   скрін-рідера й для мобільного). Міняємо **візуальний** порядок через `order`:

```tsx
<div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:px-8 2xl:max-w-[1600px]">
  <div className="lg:order-2">{/* текст: бейдж, h1, абзац, CTA + DownloadMenu, метрики */}</div>
  <div className="flex justify-center lg:order-1 lg:justify-start">
    <PhoneStage>
      <Phone variant="quotes" chartId="hero-phone-chart" />
    </PhoneStage>
    <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
      Drag to rotate
    </p>
  </div>
</div>
```

   - `lg:grid-cols-[0.95fr_1.05fr]` — телефон вищий, йому треба трохи більше
     місця; на `2xl` це дає ~760 px на колонку.
   - **Не додавай** `order-*` для мобільного: на `<1024 px` текст і так перший,
     заголовок лишається над згином. Якщо власник попросить swap і на мобільному —
     додай `order-2 lg:order-1` на текст і `order-1 lg:order-2` на телефон разом,
     але тоді перевір, що CTA видно без скролу.
   - Текст лишається **лівовирівняним** навіть у правій колонці — як на макеті.

2. Фон `:16` переїжджає за телефоном: `ellipse_at_15%_35%` → `ellipse_at_85%_35%`.
   `cosmic-stars` (`:17`) не чіпай.

3. `<DownloadMenu />` з чужого незакоміченого коміту **лишається** в блоці CTA.
   `event="terminal_open_cta_click"` на `TrackedLink` не змінюй.

## 3.3. Приймання

1. На 1918×924 і 1440×900: телефон **ліворуч**, `Your desk. Not a dashboard.`
   **праворуч**, як показано стрілкою на `02-swap-phone-and-text.png`.
2. На 1024×768 дві колонки не зліпаються, текст не перекриває телефон.
3. На 390×844: спочатку заголовок і CTA, потім телефон; горизонтального скролу
   немає; вертикальний скрол працює під час drag по телефону.
4. Клік по `Open the terminal` і `DownloadMenu` працює як раніше (події аналітики
   не змінились).
5. Головна сторінка (`/#terminal` → ця ж секція через `navigateToSection`) і
   `components/terminal-teaser.tsx` не змінюються — це інший блок.

---

# 4. Гейти

```bash
npx tsc --noEmit
npm run lint          # 0 errors; нових warning-ів не додавай
npm run build         # exit 0
```

Окремого юніт-теста тут **не потрібно** — це візуальна й pointer-робота, чистої
математики для тесту майже немає (`clamp` на три рядки). Замість цього обов'язкова
ручна перевірка:

- `next dev`, `/terminal` на 1918 / 1440 / 1024 / 390;
- 10 drag-ів мишкою вліво-вправо й вгору-вниз, потім такий самий swipe на телефоні;
- увімкнути `prefers-reduced-motion: reduce` — дихання зникає, drag лишається.

# 5. Чого не робити

- Не додавай `@react-three/fiber` / `@react-three/drei` у цей блок — другий
  WebGL-канвас і текстова текстура тут дорожчі за результат (див. §1.2).
- Не чіпай планету на головній (`hero-space-scene.tsx`) і матеріали backlog-18
  (`scroll-craft.tsx`) — це інші задачі.
- Не змінюй `DEMO` / `money()` / `signedMoney()` — цифри макета мають збігатися з
  реальним демо термінала.
- Не перейменовуй `hero-phone-chart` — `TerminalChart` використовує id для
  ізоляції canvas.
- Не ховай `<Phone>` за `next/dynamic` — він серверний і дешевий; клієнтська
  обгортка `PhoneStage` не вимагає `ssr: false`.
- Не коміть чужі незакомічені файли зі списку в початку документа.
