# Backlog 17 — місяць на кільці, розкидані маркери, CTA на термінал, конвеєр сертифікатів, чистка адмінки

П'ять незалежних правок на лендінгу й в адмінці. Формат кожної: **симптом → причина
(файл:рядок) → кроки → приймання**. Роби по порядку, пакети не перетинаються, крім
§2 і §3 — вони обидва чіпають `planet-spots.ts`.

| # | Правка | Основні файли | Ризик |
| - | ------ | ------------- | ----- |
| 1 | Місяць виходить за золоте кільце | `components/home/hero-space-scene.tsx` | низький |
| 2 | Маркери злипаються в одному місці | `components/home/planet-spots.ts` | низький |
| 3 | `See the platform` веде не туди | `planet-spots.ts`, `components/hero.tsx` | низький |
| 4 | Порожнє місце в картці сертифіката + конвеєр | `components/payout-proofs.tsx` | середній |
| 5 | Прибрати `Payouts management` / `Trading conditions` | `components/admin/admin-desk.tsx` | низький |

## 0. Референси

| # | Файл | Що з нього брати |
| - | ---- | ---------------- |
| 1 | `docs/backlog-17-assets/01-moon-on-ring-before.png` | **Як зараз:** куля сидить **на** золотій лінії, половина виходить за кільце |
| 2 | `docs/backlog-17-assets/02-moon-inside-ring-target.png` | **Як треба:** куля цілком у темній смузі між планетою і кільцем |
| 3 | `docs/backlog-17-assets/03-markers-clustered.png` | Два маркери майже злиплися у верхньому правому куті (обведені) |
| 4 | `docs/backlog-17-assets/04-platforms-cta.png` | Кнопка `See the platform →` у картці `Trading Platforms` |
| 5 | `docs/backlog-17-assets/05-terminal-section-target.png` | Секція, куди вона має вести — `The desk you actually trade on.` |
| 6 | `docs/backlog-17-assets/06-certificate-cards-empty-space.png` | Порожня права половина картки сертифіката |
| 7 | `docs/backlog-17-assets/07-admin-payouts-conditions.png` | Дві панелі в адмінці, які треба прибрати |

Усі сім файлів уже в репо — відкривай локально.

---

# 1. Місяць виходить за межі золотого кільця

## 1.1. Симптом

На `01-moon-on-ring-before.png` маленька світла куля стоїть **рівно на** золотій лінії
кільця у верхньому правому куті — її центр лежить на лінії, тому половина кулі
виглядає **за** кільцем. На `02-moon-inside-ring-target.png` куля сидить у темній смузі
**між** поверхнею планети і кільцем, не торкаючись лінії, приблизно посередині смуги.

## 1.2. Причина

`components/home/hero-space-scene.tsx:261-264`:

```tsx
<mesh position={[1.55, 1.75, 0.8]} scale={0.055}>
  <sphereGeometry args={[1, 8, 8]} />
  <meshBasicMaterial color="#fef3c7" toneMapped={false} />
</mesh>
```

Кільце — це `torusGeometry` у **локальній площині XY**, повернутий
`rotation={[0.18, 0, -0.08]}` (`:252`). Нормаль цієї площини після повороту —
`(0, −0.179, 0.984)`. Куля ж стоїть у світових координатах і відхилена від площини
кільця на

```
p · n = 1.75 · (−0.179) + 0.8 · 0.984 = 0.474
```

тобто на **18% радіуса кільця** (2.62). У 3D куля формально «всередині» — її
in-plane радіус 2.425 < 2.62, — але в перспективній проєкції точка, винесена з
площини кола, проєктується **за** проєкцію кола. Саме тому куля виглядає так, ніби
вона на лінії або за нею.

Висновок: проблему не можна лікувати підбором `x/y/z` у світових координатах —
будь-яке положення поза площиною кільця знову дасть зсув у проєкції. Куля має жити
**в тій самій системі координат, що й кільце**.

## 1.3. Кроки

1. Обгорнути обидва torus-меші **і** кулю в один `<group>` з тим самим поворотом, а
   позицію кулі задати в локальній площині кільця — тоді вона фізично не може
   вийти за коло:

```tsx
{/* Кільце і його місяць живуть в одній нахиленій площині: куля не може
    вийти за коло, бо вона в тій самій системі координат, що й torus. */}
<group rotation={[0.18, 0, -0.08]}>
  <mesh>
    <torusGeometry args={[2.62, 0.014, 8, 160]} />
    <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={2.4} toneMapped={false} />
  </mesh>
  <mesh scale={1.015}>
    <torusGeometry args={[2.62, 0.045, 8, 160]} />
    <meshBasicMaterial color={ringColor} transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} />
  </mesh>

  {/* r = 2.36 — рівно посередині між поверхнею планети (2.1) і кільцем (2.62):
      0.26 темної смуги з кожного боку. 0.62 рад = 35.5° — верхній правий кут. */}
  <mesh position={[2.36 * Math.cos(0.62), 2.36 * Math.sin(0.62), 0]} scale={0.055}>
    <sphereGeometry args={[1, 8, 8]} />
    <meshBasicMaterial color="#fef3c7" toneMapped={false} />
  </mesh>
</group>
```

2. `scale` лишити `0.055`. На екрані це ~15 px при радіусі кільця ~350 px — саме
   стільки, скільки на макеті. Не збільшуй «щоб було видніше».
3. Нічого іншого в `<Earth>` не чіпати: `earth` mesh, атмосферу, порядок мешів,
   `targetScale` — усе лишається як є.

## 1.4. Чому саме так

- **Група, а не `z = 0`.** Просте обнулення `z` дало б точку в площині XY *до*
  повороту, але після `rotation` вона все одно з'їхала б. Локальні координати групи —
  єдиний спосіб гарантувати копланарність.
- **2.36, а не 2.5.** 2.5 — це 0.12 до кільця, куля (діаметр 0.11) майже торкалася б
  лінії. 2.36 дає однаковий відступ з обох боків, як на макеті.
- **Куля не має обертатися разом із планетою.** Вона в групі кільця, а не в
  `earth.current`, тож drag планети її не рухає — так було й до правки, зберігаємо.

## 1.5. Приймання

1. На 1440 / 1024 / 390 куля **цілком** у темній смузі, між планетою і кільцем,
   лінії не торкається.
2. `Drag to rotate` на планеті — куля нерухома (вона частина кільця, не планети).
3. Клік по маркеру (режим `detail`, планета збільшується до `×1.08`, `focus` — `×1.2`) —
   куля лишається в смузі, пропорція не ламається.
4. `npm run build` — без помилок типів (`<group>` усередині `<group>` типізується).

---

# 2. Маркери злипаються в одному місці

## 2.1. Симптом

На `03-markers-clustered.png` чотири видимі маркери лежать нерівномірно: два з них
(обведені) — на правій половині, один над одним, тоді як ліва половина має два
рознесені, а верх і низ планети — порожні. Око читає це як «купка справа», хоча
точки формально не злиплися в одну.

## 2.2. Причина

`components/home/planet-spots.ts:22,31,40,49,58` — координати підібрані руками, без
перевірки кутових відстаней. Фактичні кути між нормалізованими векторами (п'ять
найменших пар із десяти):

| Пара | Кут |
| ---- | --- |
| `challenges` ↔ `payouts` | **44.2°** ← злипаються |
| `challenges` ↔ `rules` | 57.2° |
| `payouts` ↔ `platforms` | 67.8° |
| `rules` ↔ `platforms` | 73.5° |
| `challenges` ↔ `platforms` | 78.5° |

44° — це 0.77 рад, тобто 0.72 радіуса планети на екрані: точки не зливаються в одну,
але обидві падають у праву половину, і саме це читається як купка. Для п'яти точок на
сфері мінімум можна тримати 60–70°, і тоді жодні дві не ділять один сектор.

## 2.3. Кроки

1. У `planet-spots.ts` додати конвертер, щоб координати читалися як географія, а не
   як магія:

```ts
/**
 * Широта/довгота в градусах → одиничний вектор у локальній системі планети.
 * lat +90 — північ, lon 0 — фронт (до камери), lon +90 — правий край.
 */
function latLon(lat: number, lon: number): readonly [number, number, number] {
  const phi = (lat * Math.PI) / 180
  const theta = (lon * Math.PI) / 180
  return [Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta)]
}
```

2. Замінити п'ять `position` на ці значення (мін. кут між будь-якою парою — **67.2°**,
   три маркери видно при початковому обертанні, рознесені по трьох квадрантах):

| id | lat | lon | де видно при `rotation = 0` |
| -- | --- | --- | --------------------------- |
| `challenges` | 38 | 10 | верх-центр |
| `rules` | −20 | −55 | низ-ліво |
| `payouts` | −30 | 62 | низ-право |
| `platforms` | 5 | 170 | задня півкуля, центр |
| `faq` | 50 | −130 | задня півкуля, верх-ліво |

```ts
position: latLon(38, 10),    // challenges
position: latLon(-20, -55),  // rules
position: latLon(-30, 62),   // payouts
position: latLon(5, 170),    // platforms
position: latLon(50, -130),  // faq
```

3. **Нічого не міняти** в `hero-space-scene.tsx:216-231` — там
   `localPoint.set(...spot.position).normalize().multiplyScalar(2.16)`, тобто вектор
   нормалізується ще раз. Одиничний вектор це переживає без змін.
4. Додати тест, бо наступна ручна правка координат тихо поверне проблему.

`scripts/planet-spots.test.ts`:

```ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PLANET_SPOTS } from '../components/home/planet-spots'

const angle = (a: readonly number[], b: readonly number[]) => {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI
}

test('every planet marker is a unit vector', () => {
  for (const spot of PLANET_SPOTS) {
    const length = Math.hypot(...spot.position)
    assert.ok(Math.abs(length - 1) < 1e-6, `${spot.id} is not normalised (${length})`)
  }
})

test('no two planet markers sit closer than 60 degrees', () => {
  for (let i = 0; i < PLANET_SPOTS.length; i += 1) {
    for (let j = i + 1; j < PLANET_SPOTS.length; j += 1) {
      const gap = angle(PLANET_SPOTS[i].position, PLANET_SPOTS[j].position)
      assert.ok(
        gap >= 60,
        `${PLANET_SPOTS[i].id} and ${PLANET_SPOTS[j].id} are ${gap.toFixed(1)}deg apart`,
      )
    }
  }
})

test('at least three markers face the camera at rest', () => {
  const visible = PLANET_SPOTS.filter((spot) => spot.position[2] > 0.1)
  assert.ok(visible.length >= 3, `only ${visible.length} markers are in front`)
})
```

5. Підключити тест у `package.json`:

```json
"test:planet-spots": "node scripts/run-db-free-tests.cjs --import tsx --test scripts/planet-spots.test.ts",
```

і додати `&& npm run test:planet-spots` у кінець `test:unit` (там уже 43 скрипти,
додай сорок четвертим — не переписуй список).

## 2.4. Приймання

1. Перше завантаження: три маркери, по одному у верхньому центрі, нижньому лівому і
   нижньому правому — жодні два не ближче ніж ~1 радіус планети на екрані.
2. Повільне обертання на 360°: усі п'ять маркерів по черзі виходять наперед, жодного
   моменту, коли дві «кульки» майже зливаються.
3. `npm run test:planet-spots` → `# fail 0`.
4. Маркери, як і раніше, зникають на зворотній півкулі (`opacity 0.08` / `0`) —
   поведінку `planet-controller.ts:86-89` не змінювати.

---

# 3. `See the platform` веде в нікуди

## 3.1. Симптом

Картка `Trading Platforms` (`04-platforms-cta.png`) має лінк `See the platform →`.
Клік закриває картку і майже нічого не робить: сторінка зсувається на кілька десятків
пікселів у межах того ж hero-блоку. Користувач очікує секцію
`The desk you actually trade on.` (`05-terminal-section-target.png`).

## 3.2. Причина

`components/home/planet-spots.ts:48`:

```ts
ctaLabel: 'See the platform',
href: '#platforms',
```

Але `#platforms` — це **не секція**, а рядок чіпів з назвами платформ усередині самого
hero (`components/hero.tsx:349`):

```tsx
<div id="platforms" className="mt-[clamp(0.5rem,1vh,0.9rem)] flex flex-wrap items-center gap-2">
```

Тобто `scrollIntoView('#platforms')` скролить на кілька десятків пікселів нижче місця,
де картка вже стояла. Секція терміналу має інший id — `components/terminal-teaser.tsx:17`:
`<section id="terminal" …>`, і hero вже успішно лінкує туди (`components/hero.tsx:291`).

## 3.3. Кроки

1. У `planet-spots.ts` розширити тип цілі. Зараз `href` жорстко прив'язаний до id
   маркера, тому `#terminal` туди просто не влізе:

```ts
export type PlanetTarget = `#${PlanetSpotId}` | '#terminal'

export type PlanetSpot = {
  // …
  href: PlanetTarget
}
```

2. Поставити `href: '#terminal'` для `platforms`. `ctaLabel` **не змінюй** — на макеті
   кнопка підписана `See the platform`, це її текст у картці.
3. `components/hero.tsx:156` — сигнатура `navigateToSection` приймає старий тип:

```ts
const navigateToSection = useCallback(
  (href: PlanetTarget) => {
    trackEvent('advantage_card_cta', { spot: href.slice(1) })
    // …
  },
  [closeExplorer, reducedMotion],
)
```

Не забудь додати `type PlanetTarget` у імпорт з `planet-spots` (рядок 12).
`planet-advantage-card.tsx:22` і `planet-advantage-sheet.tsx:19` уже типізовані як
`PlanetSpot['href']` — вони підхоплять новий тип самі, чіпати не треба.

4. **Опційно, але бажано:** зараз лінк робить `preventDefault()` і скролить вручну,
   тому URL не змінюється і якір не можна скопіювати. Після скролу додати
   `history.replaceState(null, '', href)` — тоді `/#terminal` стає шареним. Якщо
   робиш, зроби це для всіх п'яти маркерів, а не тільки для терміналу.

## 3.4. Приймання

1. Планета → маркер `Trading Platforms` → `See the platform` → картка закривається,
   сторінка плавно доїжджає до заголовка `The desk you actually trade on.`
2. На мобільному (bottom sheet) — те саме після закриття шита.
3. `prefers-reduced-motion: reduce` — скрол миттєвий, без анімації (уже реалізовано
   через `reducedMotion`, не зламай).
4. Інші чотири CTA (`See the challenge`, `Read the rules`, `See payout proof`,
   `Open the FAQ`) ведуть туди ж, куди й раніше.

---

# 4. Сертифікати: мініатюра в картці + конвеєр

## 4.1. Мініатюра

### Симптом

`06-certificate-cards-empty-space.png`: картка сертифіката — це одна колонка з
бейджем, датою, лейблом, ім'ям і лінком `Verify certificate`. Права половина картки
порожня, хоча сітка тримає три колонки і місця вистачає.

### Причина

`components/payout-proofs.tsx:82-111` — `CertificateCard` це `flex flex-col gap-5` без
другої колонки. Нічого не «загубилось», компонент просто ніколи не мав превью.

### Кроки

1. Перевести картку в двоколонковий layout: текст зліва, мініатюра справа.

```tsx
function CertificateCard({
  certificate,
  duplicate,
  fluid,
}: {
  certificate: PublicCertificate
  duplicate?: boolean
  fluid?: boolean
}) {
  const renderUrl = `/api/certificates/${encodeURIComponent(certificate.publicId)}/render`
  return (
    <li
      aria-hidden={duplicate || undefined}
      className={cn(
        'home-card group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md',
        // У сітці картка тягнеться по колонці, у конвеєрі — фіксована ширина,
        // інакше трек виходить різної довжини й «стрибає» на стику копій.
        fluid ? 'w-full' : 'w-[19rem] shrink-0 sm:w-[20rem]',
      )}
    >
      <span className="pointer-events-none absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-primary/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {/* бейдж + дата, лейбл + ім'я + accountLabel, лінк — як зараз */}
      </div>

      {/* Зменшена копія самого сертифіката: той самий SVG, що відкривається
          за /verify/<id>. Це дублікат лінка «Verify certificate», тому він
          декоративний для скрін-рідера і не бере участі в tab-порядку. */}
      <a
        href={`/verify/${certificate.publicId}`}
        tabIndex={-1}
        aria-hidden="true"
        className="relative w-[104px] shrink-0 -rotate-2 overflow-hidden rounded-lg border border-white/10 shadow-[0_10px_30px_-16px_rgb(0_0_0/0.9)] transition-transform duration-300 group-hover:rotate-0 lg:w-[132px]"
      >
        <img
          src={renderUrl}
          alt=""
          width={1500}
          height={1000}
          loading="lazy"
          decoding="async"
          className="h-auto w-full"
        />
      </a>
    </li>
  )
}
```

2. Ключові деталі, які легко зіпсувати:
   - **`width`/`height` обов'язкові.** Сертифікат — SVG `viewBox="0 0 1500 1000"`,
     тобто 3:2. Без атрибутів браузер до завантаження тримає нульову висоту, і картка
     сіпається, коли превью приходить.
   - **`loading="lazy"`.** Один такий SVG — **130 KB** (90 KB — base64-шрифти Inter,
     30 KB — base64-підпис, решта — QR і розмітка). Шість карток = ~780 KB. Без lazy
     це помітний удар по LCP лендінгу.
   - **`alt=""` + `aria-hidden` на лінку.** Це дублікат інформації, яка вже є текстом
     у картці; скрін-рідер не має читати сертифікат двічі. `tabIndex={-1}` — щоб не
     було двох однакових посилань у tab-порядку.
   - **`-rotate-2`** — легкий нахил, щоб превью читалося як фізична картка. Кут не
     більше 3°, інакше `overflow-hidden` картки почне зрізати кути.

3. SVG рендериться в `<img>` коректно, бо він самодостатній: шрифти, підпис і QR
   вшиті як `data:` URI (`lib/certificates/render.ts:43,125,174,182`). Зовнішніх
   запитів немає. У репо вже є прецедент — `components/admin/certificates-panel.tsx:129`
   показує той самий ендпоінт через `<img>`.

4. **Не додавай** `?variant=thumb` і не чіпай `render.ts`. Ідея «полегшеного» SVG без
   шрифтів виглядає логічно, але це окрема правка з окремим ризиком для артефакту,
   який уже прийнятий. Спершу lazy-load, заміри — потім.

## 4.2. Конвеєр

### Коли вмикається

Сітка `lg:grid-cols-3` вміщає три картки. Четверта вже створює другий рядок, тому:

```tsx
const showConveyor = proofCards.length >= 4
```

Менше чотирьох — звичайна сітка з мініатюрами (§4.1). Чотири й більше — конвеєр.

### Структура

«Крутитися по кругу» тут означає **безкінечний горизонтальний цикл**, а не 3D-карусель
по колу: картки їдуть в один бік, на стику копій межа невидима, і трек можна крутити
рукою в обидва боки. 3D-обертання навколо осі зробило б текст карток нечитабельним і
зламало б сітку — не роби цього.

Не намагайся анімувати `animate-marquee` (`.animate-marquee` у `app/globals.css:302`)
і одночасно тягати його мишкою: CSS-анімація і drag — два власники одного
`transform`, і вони будуть битися. Позицію веде **один** `requestAnimationFrame`.

```tsx
function CertificateConveyor({ certificates }: { certificates: PublicCertificate[] }) {
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const firstCopy = useRef<HTMLUListElement>(null)
  const secondCopy = useRef<HTMLUListElement>(null)

  const offset = useRef(0)      // px, скільки трек уже проїхав
  const velocity = useRef(0)    // px/s, інерція після кидка
  const period = useRef(0)      // px, довжина одного повного кола
  const paused = useRef(false)  // hover або focus
  const dragging = useRef(false)

  // …
}
```

Розмітка — **три копії списку** в одному треку:

```tsx
<div
  ref={viewport}
  role="group"
  aria-label="Verified certificates — drag or use the arrow keys"
  tabIndex={0}
  className="relative mt-4 touch-pan-y overflow-hidden outline-none mask-[linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent)] focus-visible:ring-2 focus-visible:ring-primary/40"
>
  <div ref={track} className="flex w-max will-change-transform">
    {[0, 1, 2].map((copy) => (
      <ul
        key={copy}
        ref={copy === 0 ? firstCopy : copy === 1 ? secondCopy : undefined}
        className="flex gap-3.5"
      >
        {certificates.map((certificate) => (
          <CertificateCard
            key={`${certificate.publicId}-${copy}`}
            certificate={certificate}
            duplicate={copy > 0}
          />
        ))}
      </ul>
    ))}
  </div>
</div>
```

**Чому три, а не дві.** Трек має покривати `період + ширина вікна`. При порозі
`>= 4` картки період ≈ 1320 px (4 × 320 + 3 × 14), а контейнер на `2xl` — до 1600 px.
Двох копій (2640 px) не вистачить: на `offset ≈ 1300` праворуч відкриється діра в
~300 px. Три копії закривають будь-який екран до ~2600 px, а мережа не страждає —
усі копії тягнуть ті самі шість URL, і браузер віддає їх з кешу.

`CertificateCard` отримує `duplicate?: boolean`. У копії `<li>` уже має
`aria-hidden`, а лінк `Verify certificate` має випасти з tab-порядку — рівно як
`PayoutCard` робить на `:41,67`:

```tsx
<a … tabIndex={duplicate ? -1 : undefined}>Verify certificate</a>
```

Мініатюра декоративна в обох копіях, тому в неї `aria-hidden` + `tabIndex={-1}`
завжди (див. §4.1). Інакше скрін-рідер прочитає кожен сертифікат тричі, а `Tab` тричі
пройде по тих самих посиланнях.

### Період циклу

Не рахуй `scrollWidth / copies`. Між копіями є той самий `gap-3.5`, тому така
частка коротша за реальний період на пів-гепа, і на стику буде стрибок ~7 px.
Точна довжина — відстань між початками копій:

```ts
const measure = () => {
  if (!firstCopy.current || !secondCopy.current) return
  period.current = secondCopy.current.offsetLeft - firstCopy.current.offsetLeft
}
```

Викликати в `useEffect` після монтування і з `ResizeObserver` на обох списках
(шрифт доїхав, картки перерахувались — період змінився).

### Цикл

```ts
useEffect(() => {
  let frame = 0
  let last = performance.now()

  const tick = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05) // після tab-switch не стрибаємо
    last = now

    // 22 px/s — повне коло шести карток (~1990 px) за ~90 с. Повільно, як просили.
    // На hover не зупиняємось у нуль: завмерлий конвеєр виглядає зламаним.
    const cruise = dragging.current ? 0 : paused.current ? 5.5 : 22
    offset.current += (velocity.current + cruise) * dt
    velocity.current *= Math.exp(-2.4 * dt)
    if (Math.abs(velocity.current) < 1) velocity.current = 0

    const length = period.current
    if (length > 0) offset.current = ((offset.current % length) + length) % length

    if (track.current) track.current.style.transform = `translate3d(${-offset.current}px, 0, 0)`
    frame = requestAnimationFrame(tick)
  }

  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}, [])
```

`((x % p) + p) % p` — обов'язково, а не просто `x % p`: при drag вправо `offset`
стає від'ємним, і звичайний модуль дасть стрибок у кінець треку.

### Зміна списку

`usePublicStats` оновлюється кожні 60 с (`lib/stats/use-public-stats.ts:8`), тож
`certificates` може змінитись під час роботи. На зміну `certificates.length` —
`offset.current = 0` і повторний `measure()`, інакше трек «стрибне» на стару довжину.
`useEffect(..., [certificates.length])` достатньо.

## 4.3. Взаємодія

1. **Drag.** `pointerdown` → записати `{ id, startX, startY, lastX, lastAt, axis: null }`,
   `setPointerCapture`. `pointermove`:
   - поки `axis === null`, чекати 6 px, потім визначити вісь;
   - якщо `|totalY| > |totalX|` — це вертикальний скрол, `axis = 'y'`, вийти й нічого
     не робити (сторінка скролиться далі);
   - якщо горизонталь — `axis = 'x'`, `dragging.current = true`, і далі
     `offset.current -= dx`, `velocity.current = clamp(-dx / dt * 1000, -1600, 1600)`.

   Це той самий патерн, що вже працює на планеті — `components/home/planet-hotspots.tsx:84-98`.
   Скопіюй логіку осі звідти, не вигадуй нову.

2. **`touch-action: pan-y`** на viewport. Без нього мобільний браузер забере
   горизонтальний жест собі (свайп «назад») і конвеєр не покрутиться.

3. **Hover** — `paused.current = true` (швидкість падає до 5.5 px/s, не до нуля).
   **Focus-within** — теж пауза: користувач із клавіатури має встигнути дотабати до
   `Verify certificate`.

4. **Клавіатура.** `ArrowLeft` / `ArrowRight` на сфокусованому viewport:
   `velocity.current = -600` / `+600` (не прямий стрибок `offset` — інакше картинка
   телепортується, бо `transform` переписується кожен кадр). Обов'язково
   `event.preventDefault()`, інакше сторінка скролиться разом із конвеєром.

5. **`prefers-reduced-motion`.** Автопрокрутка вимикається (`cruise = 0`), drag і
   стрілки лишаються — це дія користувача, її глушити не можна. Патерн читання
   налаштування — як у `components/hero.tsx:55-59` (`matchMedia` + `change`).

6. **Підпис під конвеєром** (щоб жест було видно):

```tsx
<p className="mt-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground/70">
  <MoveHorizontal className="size-3.5 text-primary" aria-hidden="true" />
  Drag to browse · hover to slow down
</p>
```

`MoveHorizontal` уже імпортується в `planet-hotspots.tsx` — додай його в наявний імпорт
з `lucide-react` у `components/payout-proofs.tsx` (рядок 3, там уже є `ArrowUpRight` і
`BadgeCheck`).

## 4.4. Побічна правка, без якої все це не має сенсу

`components/payout-proofs.tsx:148`:

```tsx
{showPayouts ? (
  <> … маркі конвеєра виплат … </>
) : (
  <ul …> … сітка сертифікатів … </ul>
)}
```

Сертифікати рендеряться **тільки коли виплат немає взагалі**. Щойно в проді з'явиться
хоч один payout proof — весь блок сертифікатів зникне разом із новим конвеєром.
А після §5 додати payout proof вручну буде нічим, тобто це питання часу.

Перебудувати: виплати (якщо є) — зверху, сертифікати — **завжди** під ними, з
підзаголовком, коли показані обидва блоки:

```tsx
{showPayouts ? <>{/* існуючий блок виплат */}</> : null}

{proofCards.length > 0 ? (
  <div className={showPayouts ? 'mt-14' : 'mt-10'}>
    {showPayouts ? (
      <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        Verified certificates
      </p>
    ) : null}
    {showConveyor ? (
      <CertificateConveyor certificates={proofCards} />
    ) : (
      <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Verified certificates">
        {proofCards.map((certificate) => (
          <CertificateCard key={certificate.publicId} certificate={certificate} fluid />
        ))}
      </ul>
    )}
  </div>
) : null}
```

Заголовок секції (`SectionHeading`, `:136-146`) лишити як є: коли виплат немає — це
`Real traders. Verifiable records.`, коли є — `Clear terms. No fine print.` і блок
сертифікатів під ним із власним підзаголовком.

## 4.5. Приймання

1. Дві картки, як на `06-certificate-cards-empty-space.png`, тепер мають мініатюру
   сертифіката справа; клік по ній веде на `/verify/<publicId>`.
2. Мініатюра — це **той самий** сертифікат: той самий номер, ім'я, дата, підпис.
   Перевір очима проти `/verify/<id>`.
3. Чотири й більше сертифікатів → конвеєр їде сам, ~90 с на повне коло, без ривків
   на стику копій (дивись 20 с поспіль на межу — жодного стрибка).
4. Мишкою тягнеться вліво і вправо, з інерцією; після відпускання плавно повертається
   до автопрокрутки.
5. На телефоні вертикальний скрол сторінки не ламається; горизонтальний свайп крутить
   конвеєр.
6. `Tab` доходить до `Verify certificate` першої картки, конвеєр на цей час
   сповільнюється; дублікати в tab-порядок не потрапляють.
7. `prefers-reduced-motion: reduce` — конвеєр стоїть, drag працює.
8. Один payout + два сертифікати → на сторінці видно **обидва** блоки.

---

# 5. Прибрати `Payouts management` і `Trading conditions`

## 5.1. Що саме

`07-admin-payouts-conditions.png` — вкладка `Operations`. Під
`TelemetryController` там дві панелі: `Payouts management` (публічні payout-пруфи,
`$38,516,975`, `14,900` трейдерів) і `Trading conditions` (спреди, комісії, execution
speed). Обидві прибрати. Телеметрію лишити.

## 5.2. Причина, чому це саме тут

`components/admin/admin-desk.tsx:545-551`:

```tsx
{section === 'operations' ? (
  <>
    <TelemetryController state={telemetry} />
    <PayoutsManagement canManage={user.role === 'ADMIN'} />
    <TradingConditionsManagement canManage={user.role === 'ADMIN'} />
  </>
) : null}
```

## 5.3. Кроки

1. Прибрати обидва компоненти з блоку `operations`, лишивши `TelemetryController`.
2. Прибрати імпорти — `admin-desk.tsx:18` (`PayoutsManagement`) і `:24`
   (`TradingConditionsManagement`). Якщо лишити, `npm run lint` упаде на
   `no-unused-vars`.
3. Видалити файли `components/admin/payouts-management.tsx` і
   `components/admin/trading-conditions-management.tsx` — інших імпортів немає
   (перевірено `grep`).
4. **Не чіпати:**
   - `app/api/admin/payout-proofs/**` і `app/api/admin/trading-conditions/**` — API
     лишається робочим;
   - моделі `PayoutProof` і `TradingInstrument` у `prisma/schema.prisma` (`TradingCondition` —
     це TS-тип у `lib/market/conditions-types.ts`, не таблиця);
   - `components/trading-conditions-card.tsx` і `lib/market/conditions-*` — це
     **публічний** блок на лендінгу (`components/features-bento.tsx:4`), він читає
     `/api/market/conditions` і не залежить від адмінки;
   - вкладку `operations` у списку секцій (`:60`) **не видаляти** — телеметрія
     лишається; чи перейменувати підпис, див. п. 5.
5. Підпис вкладки після видалення панелей звучить надто широко. На розсуд: `Telemetry`
   точніше за `Operations`. Якщо перейменовуєш — тільки `label`, `id` лишається
   `operations`, інакше зламається `?section=operations` у закладках.

## 5.4. Наслідок, який треба розуміти

Після цієї правки payout-пруфи більше **нічим** додати з UI — тільки через API або
БД. Публічна секція `Recent payouts` на лендінгу показуватиме лише реальні дані
(або нічого, і тоді працює блок сертифікатів, див. §4.4). Це саме те, чого просив
власник: прибрати ручні пруфи. Не «виправляй» це назад.

## 5.5. Приймання

1. Адмінка → `Operations`: лишилась телеметрія, обох панелей немає.
2. `grep -rn "PayoutsManagement\|TradingConditionsManagement" components app` → порожньо.
3. Лендінг: блок `Trading conditions` у `FeaturesBento` працює як раніше (дані з
   `/api/market/conditions`).
4. `npm run build` — без «module not found» на видалених файлах.

---

# 6. Гейти перед пушем

```bash
npx tsc --noEmit
npm run lint          # 0 errors; warnings — наявні, нових не додавай
npm run test:unit     # exit 0, включно з новим test:planet-spots
npm run build         # exit 0
```

`npm run test:unit` — це ланцюжок із 43 скриптів; він іде 10+ хвилин. Не запускай
його через `| tail`, поки не завершиться: вивід не флашиться, і команда висить.
Пиши у файл (`> /tmp/unit.log 2>&1`) і читай після `echo exit=$?`.

# 7. Чого не робити

- Не чіпати `lib/certificates/render.ts` — артефакт уже прийнятий, а будь-яка правка
  там змінює всі видані сертифікати.
- Не міняти кольори планети, `SCENES`, геометрію torus, `targetScale`.
- Не додавати залежностей (framer-motion, embla, swiper). Конвеєр — це 60 рядків на
  `requestAnimationFrame`; бібліотека тут дорожча за код.
- Не «покращувати» `planet-controller.ts` і логіку `facing` — маркери на зворотній
  півкулі мають лишатися приглушеними.
- Не перейменовувати `#platforms` id у `hero.tsx:349` — він більше нікому не потрібен,
  але його видалення нічого не дає, а зламати може (якір у документації/закладках).
- Не переносити `CertificateCard` в окремий файл: він живе в `payout-proofs.tsx`
  поруч із `PayoutCard`, і діф має лишатися читабельним.
