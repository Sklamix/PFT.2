# Backlog 21 — політ до кінця сторінки, розворот, support FAB, анімація планети, нові картки челенджів

Шість правок. Перші три — один компонент (`scroll-craft.tsx`), решта незалежні.
Формат: **симптом → причина (файл:рядок) → кроки → приймання**. Роби по порядку:
§1 — найкрихкіший, §4 — найбільший.

| # | Правка | Основні файли | Ризик |
| - | ------ | ------------- | ----- |
| 1 | Політ обривається на hero, а не йде до кінця сторінки | `components/home/scroll-craft.tsx`, `components/final-cta.tsx` | середній |
| 2 | Перед `Ready to start?` немає закруглення й розвороту | `scroll-craft.tsx` | середній |
| 3 | Вниз літак летить **поруч** із дорогою, вгору — по ній | `scroll-craft.tsx` | низький, але точний |
| 4 | Sticky `$10k — Start` перекриває кнопку support | `components/site-header.tsx`, `components/support/launch-widget.tsx` | низький |
| 5 | Після кліку на планету немає плавної анімації; картка зникає миттєво | `components/hero.tsx`, `app/globals.css` | середній |
| 6 | Картки челенджів надто прості | `components/challenge-calculator.tsx`, новий `challenge-planet.tsx` | високий |

## 0. Референси

| # | Файл | Що з нього брати |
| - | ---- | ---------------- |
| 1 | `docs/backlog-21-assets/01-craft-road-ends-midpage.png` | Дорога обривається на висоті ~470 px, хоча сторінка йде далі |
| 2 | `docs/backlog-21-assets/02-craft-end-before-final-cta.png` | **Синім обведено кінець польоту** — перед карткою `Ready to start?` |
| 3 | `docs/backlog-21-assets/03-craft-off-road-when-descending.png` | Літак зліва від дороги, коли летить униз |
| 4 | `docs/backlog-21-assets/04-sticky-cta-overlaps-support.png` | Чорний sticky `$10K · $43 — START` перекриває синю кнопку support |
| 5 | `docs/backlog-21-assets/05-planet-click.png` | Планета після кліку — велика, по центру |
| 6 | `docs/backlog-21-assets/06-planet-to-card.png` | Картка зліва, планета справа; стрілка показує напрямок «розходження» |
| 7 | `docs/backlog-21-assets/07-challenge-cards-target.png` | **Цільовий дизайн** п'яти карток із планетами |
| 8 | `docs/backlog-21-assets/08-challenge-cards-before.png` | **Як зараз** — пласкі картки без планет |
| 9 | `docs/backlog-21-assets/09-challenge-copy-scope.png` | Обведено `ACCOUNT SIZE` — єдиний текст, який можна змінювати |

> ⚠️ У робочому дереві зараз чужі незакомічені правки (`terminal-page/*`, `brand-logo`,
> `site-header/footer`, `visitor-chat`). Не відкочуй їх. Коміт — тільки свої файли.
> Гілка вже містить `0617255` (fixed lane + clip до hero); §1 його **переробляє**, а не
> відкочує.

---

# 1. Політ до кінця сторінки

## 1.1. Симптом

На `01-craft-road-ends-midpage.png` дорога закінчується на висоті ~470 px — рівно там,
де закінчується hero. Нижче (Terminal, Challenges, FAQ) дороги немає, хоча власник
хоче бачити політ аж до фінального блоку.

## 1.2. Причина

`components/home/scroll-craft.tsx`:

- `:84-87` — `progress = -rect.top / rect.height`, де `rect` — **hero**;
- `:87-99` — `clipPath: inset(0 0 (innerHeight - heroRect.bottom) 0)` обрізає смугу
  рівно по нижньому краю hero;
- `:144` — смуга `fixed`, тобто фізично може висіти над усією сторінкою, але її
  штучно ріжуть по hero.

Тобто механізм уже fixed; треба змінити **джерело прогресу** й **точку кінця**, а не
переписувати анімацію.

## 1.3. Кроки

1. У `components/final-cta.tsx:8` додати `id="final-cta"` до `<section>`. Це якір, за
   яким смуга знайде кінець польоту. Нічого іншого в компоненті не чіпати.

2. Прибрати `IntersectionObserver` на hero: він зупиняв би RAF, щойно hero зникає,
   і політ завмирав би на Terminal. Замість нього:
   - `endEl = document.getElementById('final-cta')` — для прогресу й кінця;
   - `document.visibilitychange` — пауза, коли таб неактивний (RAF і так
     зупиняється браузером, але прапорець потрібен для коректного кадру).

3. Прогрес рахувати від **скролу сторінки**, а не від rect hero:

```ts
const endEl = document.getElementById('final-cta')
let endScroll = 1

const measureEnd = () => {
  if (!endEl) return
  const top = endEl.getBoundingClientRect().top + window.scrollY
  // Коли верх фінальної картки доходить до 65% висоти вьюпорта — політ завершено.
  endScroll = Math.max(1, top - window.innerHeight * 0.65)
}
measureEnd()
window.addEventListener('resize', measureEnd, { passive: true })

// у кадрі:
const progress = Math.max(0, Math.min(1, window.scrollY / endScroll))
```

`endScroll` перераховувати ще раз після `document.fonts.ready` — шрифти змінюють
висоту сторінки на 100–300 px, і без цього кінець польоту «їде».

4. **Видалити** рядок із `clipPath` (а не ставити `none` — його перезапише RAF
   кожного кадру). Замість нього — **fade після кінця**:

```ts
const afterEnd = Math.max(0, window.scrollY - endScroll)
const fade = 1 - Math.min(1, afterEnd / (window.innerHeight * 0.45))
clipRef.current.style.opacity = String(pageVisible ? fade : 0)
```

`pageVisible` — це `!document.hidden`, оновлюється у `visibilitychange`. У `tick`
умова стає `if (pageVisible && laneWidth >= 72 && svg)`. `intersectionObserver`
видалити разом із `disconnect()`.

Тобто після досягнення кінця смуга плавно гасне за ~0.45 екрана, коли користувач
доскролює до футера. До цього вона повністю видима на всіх секціях.

5. Смуга лишається `fixed inset-y-0 left-0` і `z-[27]`. Перевір, що вона не перекриває
   контент: на всіх секціях контейнер `max-w-7xl` / `2xl:max-w-[1600px]`, а смуга
   живе в лівому gutter. Якщо якась секція має непрозорий full-bleed фон і перекриває
   смугу — не піднімай z-index навмання, а перевір `position`/`isolation` цієї секції.

6. `dimmed` (режим explorer) лишається як є: `opacity` на зовнішньому div.

## 1.4. Приймання

1. На 1919×918 дорога видима від hero до картки `Ready to start?`, не обривається на
   межі hero.
2. На 1440×900 — те саме; на 1024×768 смуга або є, або коректно прихована (ширина <72).
3. На 390×844 корабля й дороги немає.
4. Після фінальної картки, біля футера, смуга плавно згасає, а не стрибає.
5. Ресайз 1919 → 1440 → 1919 не ламає `endScroll` (перевір після `fonts.ready`).

---

# 2. Закруглення й розворот перед `Ready to start?`

## 2.1. Симптом

На `02-craft-end-before-final-cta.png` синім обведено місце, де має закінчитися політ.
Зараз дорога просто обривається (або йде за екран), літак не розвертається.

## 2.2. Що треба

Дорога в кінці має **загнутися півколом** (U-turn), а літак — пройти цю дугу й
розвернутися носом у зворотний бік. Не «телепорт» і не миттєвий flip: саме дуга дає
плавний розворот через дотичну.

## 2.3. Кроки

1. Замінити `CRAFT_PATH` на 3.5 хвилі + loop у нижній частині (viewBox `0 0 100 1000`):

```ts
const CRAFT_PATH =
  'M 50 90 ' +
  'C 24 150, 76 210, 50 270 ' +
  'C 24 330, 76 390, 50 450 ' +
  'C 24 500, 76 535, 50 560 ' +
  // U-turn: ліва дуга вниз, повернення вгору праворуч
  'C 30 572, 22 596, 40 604 ' +
  'C 58 612, 66 588, 50 574'
```

Максимум `y ≈ 612` — це ~61% висоти вьюпорта на 918 px, тобто дуга сидить **вище**
картки `Ready to start?` (її верх — 65%). Перевір на 1440×900 і підправ ±20 одиниць,
щоб між дугою і заголовком було 60–120 px.

2. Нічого в логіці `shortestTurn` не міняти: на дузі дотична сама проверне літак на
   ~180°. Але **прибери верхню межу flip**:

```ts
// було: progress > 0.02 && progress < 0.98
const flip = directionRef.current === -1 && progress > 0.02
```

Інакше на `progress = 1` (у самому кінці) скрол угору не розверне літак, і він
полетить назад хвостом.

3. Якщо після дуги літак «застрягає» на останньому кадрі — це нормально: політ
   завершено, далі смуга гасне за §1.4.

## 2.4. Приймання

1. Скролиш до фінальної картки: літак доходить до низу дороги, плавно загинається
   вліво-вниз і повертається вгору, ніс дивиться назад.
2. Скролиш назад угору: літак знову проходить дугу й розвертається в напрямку руху.
3. Немає різкого стрибка кута на 180° за один кадр — тільки дуга.
4. `prefers-reduced-motion`: розворот миттєвий, але позиція на дузі правильна.

---

# 3. Вниз літак летить поруч із дорогою

## 3.1. Симптом

На `03-craft-off-road-when-descending.png` літак зміщений **праворуч** від лінії
дороги. Коли летить угору — стоїть рівно на ній.

## 3.2. Причина — transform-origin, а не координати

`scroll-craft.tsx:154-162`:

```tsx
<div ref={craftRef} className="absolute left-0 top-0 will-change-transform">
  <svg width="30" height="40" viewBox="0 0 34 46" ...>
```

`transform` у кадрі:

```ts
`translate3d(${x}px, ${y}px, 0) rotate(${heading}deg) translate(-50%, -50%)`
```

У div **немає `transform-origin`**, тобто діє `50% 50%`. Через це `translate(-50%,-50%)`
рахується двічі: один раз як частина матриці, другий — через origin. Центр корабля
виходить не в точці `(x, y)`, а зміщений на повернутий піврозмір. Замір на живій
сторінці: точка дороги `(91.4, 384.5)`, центр корабля `(119.5, 426.5)` — зсув
`(+28, +42)`. Коли напрямок міняється, повертається й зсув, тому в один бік літак
на дорозі, в інший — поруч.

## 3.3. Кроки

Додати `origin-top-left` (або `style={{ transformOrigin: '0 0' }}`) на `craftRef`:

```tsx
<div ref={craftRef} className="absolute left-0 top-0 origin-top-left will-change-transform">
```

З origin `0 0` матриця `T(x,y) · R(θ) · T(-15,-20)` кладе центр елемента рівно в
`(x, y)` для будь-якого кута. Порядок функцій **не змінюй** — саме цей порядок
працює з origin `0 0`.

## 3.4. Приймання

1. На 1919 при русі вниз і вгору центр корабля лежить на лінії дороги (допуск ±2 px).
2. Перевір на хвилях із різним нахилом: на вертикальних ділянках і на дузі.
3. `getBoundingClientRect()` центру корабля збігається з `path.getPointAtLength()`
   у межах 2 px в обох напрямках.

---

# 4. Sticky CTA перекриває support

## 4.1. Симптом

На `04-sticky-cta-overlaps-support.png` чорний pill `$10K · $43 — START` (sticky CTA)
лежить поверх синьої круглої кнопки support. Обидві `fixed` у правому нижньому куті.

## 4.2. Причина

- `components/site-header.tsx:136-148` — sticky CTA: `fixed right-[max(1rem,...)] bottom-[max(1rem,...)] z-[60] h-12`, тільки `lg:hidden`.
- `components/support/launch-widget.tsx:169` — FAB: `fixed bottom-5 right-5 z-50 size-14`.
- `:177` — панель чату: `fixed bottom-24 right-5`.

CTA вищий за FAB по z-index і стоїть у тій самій точці. На мобільному вони фізично
не можуть співіснувати в одному куті.

## 4.3. Кроки — поставити FAB **над** CTA

1. `launch-widget.tsx:169` — на мобільному підняти FAB на висоту CTA + gap, на
   десктопі лишити як було:

```tsx
className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-50 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-blue-950/40 transition-transform hover:scale-105 lg:right-5 lg:bottom-5"
```

Розрахунок: CTA `bottom 1rem` + `h-12` = верх на 64 px; FAB `bottom 5rem` = 80 px,
висота 56 → верх на 136 px, зазор 16 px. На десктопі CTA немає (`lg:hidden`), тому
FAB повертається в звичний кут.

2. Панель чату `:177` на мобільному теж підняти, інакше вона перекриє FAB:

```tsx
className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+9rem)] z-50 flex h-[min(640px,72vh)] w-[min(390px,calc(100vw-2rem))] ... lg:right-5 lg:bottom-24"
```

`9rem = 144 px` — це вище за верх FAB (136 px). Висоту панелі на мобільному зменш до
`72vh`, щоб вона не вилізла за екран.

3. Не чіпай `showStickyCta` логіку й `z-[60]` — CTA лишається головним у куті.
4. Перевір safe-area на iPhone: `env(safe-area-inset-bottom)` має бути в обох.

## 4.4. Приймання

1. 390×844: sticky CTA внизу, FAB над ним, зазор ≥12 px, жодного перекриття.
2. Тап по FAB відкриває панель; панель не накриває FAB і не виходить за екран.
3. 360×640 — те саме, панель скролиться всередині.
4. 1440×900: sticky CTA немає, FAB у звичному правому нижньому куті.
5. Клавіатурний фокус на FAB видимий, `aria-label` не змінений.

---

# 5. Плавна анімація планети та «розходження» на картку

## 5.1. Симптом

Клік по планеті (`05-planet-click.png`) переводить її у focus-режим, але перехід
виглядає різко. Ще гірше з карткою: при закритті вона **зникає миттєво**, бо
розмонтовується разом зі зміною `mode`.

## 5.2. Причина

`components/hero.tsx:381-396`:

```tsx
<div inert={mode !== 'detail'} ... className={cn(..., mode === 'detail' ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0')}>
  {desktopExplorer && activeSpot ? <PlanetAdvantageCard ... /> : null}
</div>
```

Картка рендериться **тільки** при `mode === 'detail'`. `closeExplorer()` (`:82-87`)
одразу ставить `mode='hero'`, тому на закритті картка зникає з DOM до завершення
transition. На відкритті вона є, але без власного transform — тільки fade контейнера.

3D-частина вже плавна: `hero-space-scene.tsx:167-181` демпфує позицію/масштаб
(`THREE.MathUtils.damp(..., 4.2, delta)`). Її переписувати не треба.

## 5.3. Кроки

1. У `hero.tsx` додати `type PlanetSpot` в імпорт із `planet-spots` (`:12`) і стан,
   який переживає закриття:

```tsx
const [cardSpot, setCardSpot] = useState<PlanetSpot | null>(null)
const [cardOpen, setCardOpen] = useState(false)
const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

const openSpot = useCallback((spot: PlanetSpotId, trigger: HTMLButtonElement) => {
  trackEvent('planet_marker_open', { spot })
  lastTrigger.current = trigger
  setActiveSpotId(spot)
  setCardSpot(PLANET_SPOTS.find((item) => item.id === spot) ?? null)
  setMode('detail')
  requestAnimationFrame(() => setCardOpen(true))
}, [])

const closeExplorer = useCallback((restoreFocus = true) => {
  setCardOpen(false)
  setMode('hero')
  if (closeTimer.current) clearTimeout(closeTimer.current)
  closeTimer.current = setTimeout(() => setCardSpot(null), 300)
  if (restoreFocus) requestAnimationFrame(() => lastTrigger.current?.focus())
  else lastTrigger.current = null
}, [])
```

Не забудь чистити таймер у `useEffect` на unmount (поруч із `scrollTimer`, `:141-146`).

2. Рендер картки замінити на `cardSpot` + `data-open`:

```tsx
{desktopExplorer && cardSpot ? (
  <div
    className="planet-card-shell pointer-events-auto w-full max-w-[520px]"
    data-open={cardOpen}
    inert={!cardOpen}
    onPointerDown={(event) => event.stopPropagation()}
  >
    <PlanetAdvantageCard spot={cardSpot} onClose={() => closeExplorer(true)} onNavigate={navigateToSection} />
  </div>
) : null}
```

Зовнішній контейнер `:381-396` лишити для позиціонування/inert, але **прибрати** з
нього `translate-y-3`/`opacity` для картки — інакше буде дві анімації одночасно.
Backdrop — це окремий шар `:220-234`, його не чіпай.

3. CSS у `app/globals.css` (поруч із `.hero-craft-lane`):

```css
.planet-card-shell {
  transform-origin: 100% 50%; /* планета праворуч — картка виростає з неї */
  transition:
    opacity 320ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 420ms cubic-bezier(0.22, 1, 0.36, 1),
    filter 320ms ease;
}
.planet-card-shell[data-open='false'] {
  opacity: 0;
  transform: translate3d(56px, 0, 0) scale(0.94);
  filter: blur(6px);
}
.planet-card-shell[data-open='true'] {
  opacity: 1;
  transform: none;
  filter: none;
}
```

4. «Розходження планети на карточки» — без частинок і нових залежностей. Додай
   всередині картки stagger для чотирьох блоків: eyebrow, title, body, CTA. Кожен
   отримує `style={{ '--i': n }}` і:

```css
.planet-card-shell [data-stagger] {
  transition: opacity 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: calc(var(--i, 0) * 45ms);
}
.planet-card-shell[data-open='false'] [data-stagger] {
  opacity: 0;
  transform: translateX(18px);
}
.planet-card-shell[data-open='true'] [data-stagger] {
  opacity: 1;
  transform: none;
}
```

Це читається як «планета розсипається на блоки картки»: контейнер летить із боку
планети, а вміст доїжджає слідом. Не додавай окремих 3D-частинок — на слабких
ноутбуках це дає jank, а ефект уже є.

5. Легкий відгук на клік по самій планеті: додай у hero `aria-hidden` overlay
   `pointer-events-none absolute inset-0 z-[24]` з
   `background: radial-gradient(circle at 76% 50%, rgba(56,189,248,0.16), transparent 38%)`,
   який плавно з'являється/зникає при `mode !== 'hero'` (той самий 500ms transition,
   що й `contentHidden`). Це пом'якшує перехід, не чіпаючи R3F.

6. `prefers-reduced-motion`: прибрати transform/filter/transition-delay, лишити
   миттєву появу. Патерн — як у `hero.tsx:54-60`.

## 5.4. Приймання

1. Клік по планеті: вона плавно їде в центр/збільшується, текст іде, з'являється
   м'яке синє світіння; без стрибка.
2. Клік по маркеру: картка виїжджає **справа наліво** (з боку планети), блоки
   з'являються з інтервалом ~45 ms.
3. Закриття: картка їде назад до планети, блік/блюр, і тільки після 300 ms
   розмонтовується; фокус повертається на маркер.
4. Повторне відкриття під час закриття не ламає таймер (clearTimeout).
5. Мобільний bottom sheet не зламаний: відкривається/закривається як раніше.
6. `prefers-reduced-motion`: без transform, контент доступний одразу.

---

# 6. Нові картки челенджів

## 6.1. Симптом

На `08-challenge-cards-before.png` картки — пласкі кнопки з ціною, ціною челенджу й
дрібним `2-STEP`. Вони губляться на фоні й не продають продукт. Цільовий дизайн —
`07-challenge-cards-target.png`: великі картки з планетою праворуч, ціною, ціною
входу, типом челенджу й золотим виділенням вибраної.

## 6.2. Що саме міняємо

`components/challenge-calculator.tsx:226-262` — тільки сітка `role="radiogroup"` з
п'ятьма кнопками. **Не чіпай:**

- `SectionHeading` (`:204-211`) — заголовок і опис лишаються як є;
- `SegmentedControl` для мобільного (`:264-270`);
- step-chips під картками (`:272-319`) — це вибір 1-Step/2-Step, він функціональний;
- блок ціни/підсумку й `CheckoutModal`;
- `priceFor()` і `ACCOUNT_TIERS` — ціни тільки живі, не з макета.

З тексту змінюється **лише** `Account size` (`:223-225`): зроби з нього pill-бейдж
як на `09-challenge-copy-scope.png`:

```tsx
<p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.2em] text-primary">
  <Gem className="size-3" aria-hidden="true" />
  Account size
</p>
```

`Choose Your Challenge`, `Select the account size...` та інші тексти з макета **не
додавати**. Велику планету на фоні секції **не додавати** — декоративні кола
`:197-199` лишаються.

## 6.3. Компонент планети

Створи `components/challenge-planet.tsx` — чистий SVG без хуків:

```tsx
type PlanetKind = 'mercury' | 'mars' | 'jupiter' | 'earth' | 'saturn'

export function ChallengePlanet({
  kind,
  id,
  className,
}: {
  kind: PlanetKind
  /** Унікальний префікс для <defs>, напр. `challenge-planet-10000` */
  id: string
  className?: string
}) {
  // …
}
```

`id` передає картка (`challenge-planet-${tier.size}`), а не `useId()`: компонент
лишається серверним, а `url(#...)` не залежить від формату React-ідентіфікаторів.

Вимоги:

- `viewBox="0 0 120 120"`, `aria-hidden="true"`, `focusable="false"`.
- Сфера — `radialGradient` зі зміщенням світла `cx="34%" cy="28%"`, темний край.
- `mercury` — сірий, 6–8 кратерів; `mars` — теракота, темні плями; `jupiter` —
  горизонтальні смуги; `earth` — синій океан + 3 зелені континенти + білі хмари;
  `saturn` — пісочні смуги + еліптичне кільце (задня дуга за сферою, передня — після).
- Палітра: `#8b8f98/#4b505a`, `#c96b4a/#7a2f22`, `#d8b48a/#8a5a3c`,
  `#3b82f6/#22c55e/#e0f2fe`, `#e3c9a1/#9a7a52`.
- `id` обов'язковий і унікальний: п'ять карток на сторінці, однакові `id`
  градієнтів дадуть плутанину (той самий урок, що з `TerminalChart`).
- Жодних растрових картинок і зовнішніх URL. Якщо власник захоче фотореалізм — це
  окрема задача з п'ятьма WebP у `public/challenges/`, не в цьому коміті.

## 6.4. Картка

Структура кнопки (зберегти `role="radio"`, `aria-checked`, `onPointerEnter`,
`onFocus`, `onClick`):

```tsx
<button
  key={tier.size}
  role="radio"
  aria-checked={selected}
  data-selected={selected}
  onPointerEnter={() => setHoverTier(tier.size)}
  onFocus={() => setHoverTier(tier.size)}
  onClick={() => selectType(tier.size, type)}
  className={cn(
    'home-price-card group relative min-h-[112px] overflow-hidden rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow] duration-300 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-[124px]',
    selected
      ? 'border-[#f5c76a]/70 bg-[#f5c76a]/[0.06] shadow-[0_0_42px_-18px_rgba(245,199,106,0.8)]'
      : 'border-white/10 bg-white/[0.025] hover:border-white/25 hover:bg-white/[0.05]',
  )}
>
  {selected ? <Star className="absolute right-3 top-3 size-4 fill-[#f5c76a] text-[#f5c76a]" aria-hidden="true" /> : null}
  <span className="relative z-10 flex h-full flex-col">
    <span className="font-mono text-[22px] font-semibold leading-none tracking-tight text-white">
      {formatCompact(tier.size).replace('K', 'k')}
    </span>
    <span className="mt-1.5 font-mono text-sm tabular-nums text-slate-400">
      {tierFee == null ? 'Loading…' : formatPrice(tierFee)}
    </span>
    <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[10px] uppercase tracking-[0.14em] text-slate-500">
      <Layers className="size-3" aria-hidden="true" />
      {type === 'one-step' ? '1-Step' : '2-Step'}
    </span>
  </span>
  <ChallengePlanet
    kind={PLANET_BY_SIZE[tier.size]}
    id={`challenge-planet-${tier.size}`}
    className="pointer-events-none absolute -right-4 top-1/2 size-20 -translate-y-1/2 opacity-90 transition-transform duration-500 group-hover:scale-105 lg:-right-5 lg:size-24"
  />
  <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_88%_50%,rgba(56,189,248,0.10),transparent_55%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
</button>
```

Мапа (поклади поруч із `TYPE_OPTIONS`):

```ts
const PLANET_BY_SIZE: Record<number, PlanetKind> = {
  1000: 'mercury',
  3000: 'mars',
  5000: 'jupiter',
  10000: 'earth',
  25000: 'saturn',
}
```

Деталі, які легко зіпсувати:

- **Текст не має заходити під планету.** Ліва колонка `max-w-[62%]`, планета
  `pointer-events-none`, `overflow-hidden` на картці. На 360 px перевір, що `$25k` і
  `$109` не ріжуться.
- **Висота однакова.** `min-h` + `flex-col` + `mt-auto` для типу; інакше картки з
  різними цінами стрибають.
- **Ціна з API.** `tierFee` уже приходить із `priceFor`; не вписуй `$49` з макета.
  Поточні значення на проді — `$9/$19/$29/$43/$109`.
- **Золоте виділення** — тільки для `selected`; hover не робить картку золотою.
  Але `globals.css:617-621` на `.home-price-card:hover` примусово ставить **синю**
  рамку й тінь. Додай override, інакше вибрана картка на hover стане синьою:

```css
.home-motion-scope .home-price-card[data-selected='true']:hover {
  border-color: rgb(245 199 106 / 0.8);
  box-shadow: 0 0 30px -14px rgb(245 199 106 / 0.8);
}
```
- **`home-price-card`** лишити: на ньому зав'язані `globals.css:556-651` (hover
  підйом, reduced-motion). Нові `rounded-2xl`/`min-h` не конфліктують.
- **Сітка**: `grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5`. На мобільному
  п'ять карток у два стовпці; п'ята не має розтягуватися на всю ширину — або
  `last:col-span-2` з меншою планетою, або лишити порожню клітинку. Обери перше й
  перевір 360/390.
- **Клавіатура**: стрілки між радіо — якщо їх не було, не додавай; достатньо
  `Tab` + `Space/Enter`, як зараз.

## 6.5. Приймання

1. 1440×900 і 1919×918: п'ять карток у ряд, у кожної планета праворуч, ціна зверху,
   ціна входу під нею, `2-Step` знизу; вибрана — золота рамка + зірка.
2. 390×844: дві колонки, п'ята картка на всю ширину (або акуратна порожня клітинка),
   текст і планета не перекриваються, горизонтального скролу немає.
3. Перемикання 1-Step/2-Step змінює підпис і ціну в кожній картці (дані з
   `priceFor`), без перезавантаження.
4. Клік по картці вибирає розмір; `aria-checked` перемикається; фокус-рінг видно.
5. Немає CLS: висота карток не змінюється після завантаження цін.
6. Заголовок секції, опис, step-chips і блок підсумку — без змін.
7. `npm run test:entry-price` / `test:promo-codes` не зламані (вони залежать від
   `ACCOUNT_TIERS`).

---

# 7. Гейти

```bash
npx tsc --noEmit
npm run lint
npm run test:hero-orbit
npm run test:entry-price
npm run build
```

`npm run build` може впасти на `prisma generate` з `EPERM`, якщо поруч працює
`next start`/`next dev` — це не помилка коду. Зупини сервер або запусти
`npx next build` напряму.

Візуальна перевірка обов'язкова: 1919 / 1440 / 1024 / 390; скрол до фінальної картки
й назад; клік по планеті, маркеру, закриття; перемикання 1-Step/2-Step.

# 8. Чого не робити

- Не переписувати `hero-space-scene.tsx` і `planet-controller.ts` — 3D-демпфування
  вже плавне; анімація живе в DOM-шарі.
- Не додавати framer-motion / GSAP / particles — CSS transition + `requestAnimationFrame`
  достатньо.
- Не робити картки челенджів на canvas/WebGL — п'ять SVG-планет дешевші й чіткіші.
- Не міняти `ACCOUNT_TIERS`, `priceFor`, `CHALLENGES` — тільки рендер.
- Не додавати тексти з макета (`Choose Your Challenge`, `Select the account size...`).
- Не чіпати `launch-widget` логіку чату — тільки позицію FAB/панелі.
- Не комітити чужі незакомічені файли.
