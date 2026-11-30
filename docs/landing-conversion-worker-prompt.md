# Промпт воркеру: конверсія головної сторінки PFT

> Це завдання на **маркетингову правку**, а не на редизайн заради редизайну.
> Кожен пункт нижче — це втрачений клієнт, який уже прийшов на сайт.
> Не додавай нічого «щоб було красиво». Додавай тільки те, що знімає конкретний сумнів.

---

## 0. Роль і результат

Ти — фронтенд-воркер, який переписує головну сторінку `pft-app-prod.vercel.app`
(Next.js App Router, `app/page.tsx`). Мета — підняти конверсію з «зайшов» у
«оплатив челендж» на сторінці, яка вже має трафік, але втрачає його на кількох
конкретних місцях.

Результат: один PR-еквівалент змін у робочому дереві + звіт за формою з §9.
Нічого не пушити, не деплоїти, не комітити без окремої команди.

**Головний принцип:** ми не можемо вигадати соціальний доказ, якого немає.
Тому завдання ділиться на дві половини — прибрати те, що нас топить, і
побудувати те, що переконує **правдою**.

---

## 1. Контекст продукту (перевірено в проді 29.11.2026)

| Факт | Значення |
|---|---|
| Користувачів у БД | **8** |
| Торгових акаунтів | **4** |
| Виплат зі статусом `DISBURSED` | **1** |
| Рядків `PayoutProof` (докази виплат) | **0** |
| Максимальний доступний розмір | **$25,000** (50k/100k/200k — `isAvailable: false`) |
| Ціна входу | **від $15** (1-Step $1k) |
| Спліт | 80% |
| Цикл виплат | 7 днів, обробка 1–3 бізнес-дні |
| Платіж | тільки крипто (Cryptomus); картка вимкнена |

Тобто сайт виглядає як зріла компанія, а даних за ним — на тиждень роботи.
Це не привід брехати. Це привід **перестати робити вигляд** і продавати те,
що в нас справді найсильніше: 80% спліт, відсутність дедлайнів і швидкість.

---

## 2. Обов'язкове читання перед першим рядком коду

```
app/page.tsx
components/hero.tsx
components/home/hero-proof-bar.tsx
components/payout-proofs.tsx
components/challenge-calculator.tsx
components/features-bento.tsx
components/news-trading-card.tsx
components/trading-conditions-card.tsx
components/rules-section.tsx
components/faq-section.tsx
components/dashboard-preview.tsx
components/site-header.tsx
components/site-footer.tsx
components/system-status-badge.tsx
components/auth/auth-portal.tsx
components/checkout-modal.tsx
lib/challenges.ts
lib/stats/use-public-stats.ts
lib/stats/defaults.ts
lib/analytics/events.ts
app/api/health/route.ts
app/api/stats/route.ts
DESIGN.md
```

Порядок секцій зараз: `Hero → PayoutProofs → ChallengeCalculator → FeaturesBento →
RulesSection → DashboardPreview → FaqSection → Footer`.

---

## 3. Жорсткі правила

1. **Жодних вигаданих цифр.** Не можна писати «14,900 traders», «$38M paid»,
   «Trustpilot 4.8», логотипи бірж, яких у нас немає, або відгуки, яких ніхто
   не писав. Якщо числа немає в БД — числа немає на сторінці.
2. **Схема БД не змінюється.** Ніяких міграцій, ніяких нових колонок.
   Усе, що треба показати, уже є в `PayoutProof`, `Certificate`, `Payout`.
3. **Нуль нових залежностей** у `package.json`. Нові секції — звичайний JSX +
   Tailwind, як решта сторінки.
4. **Кольори тільки з `DESIGN.md`** (`primary`, `highlight`, `danger`,
   `warning`, `muted-foreground`). Ніяких нових hex.
5. **Не чіпати** термінал, дашборд, API торгівлі, платіжну логіку, схему
   `Certificate`. Це окремі роботи.
6. **`npm run build` має бути зеленим** до кінця роботи. `tsc --noEmit` — чисто.
7. **Не пушити і не деплоїти.** У дереві можуть бути чужі незакомічені файли —
   їх не чіпати, не комітити, не форматувати.

---

## 4. Діагноз: де саме ми втрачаємо клієнта

Нижче — 12 знайдених проблем. Кожна перевірена на живому проді, не «на око».
Класифікація: **P0** — прямо краде гроші зараз, **P1** — суттєво, **P2** — гігієна.

### Клас A. Ми самі себе принижуємо (текстом)

**A1 · P0 · «Card processing in review» просто в ціні.**
`components/challenge-calculator.tsx:420`:
`Crypto payments accepted — card processing in review`
`components/checkout-modal.tsx:480–492` — радіокнопка `Credit Card / Apple Pay`
показана **вимкненою**, з підписом `Card processing in review / Crypto instant`.
`checkout-modal.tsx:203–205` — якщо її все ж вибрати, помилка: `Card processing is
in review. Pay with crypto for instant activation.`

Що це коштує: людина бачить **мертву опцію** в момент оплати. Мертва кнопка в
чекауті читається як «сервіс недопрацьований» і як «у них проблеми з платежами».
Це найдорожче місце на всій сторінці.

**A2 · P0 · Вибачення за Google-логін на сторінці входу.**
`components/auth/auth-portal.tsx:284–286`:
кнопка `Continue with Google` + під нею дрібним `Google sign-in is not configured
for this environment yet.`

Що це коштує: людина, яка вже клікнула «Log in», бачить внутрішню технічну
відмову. Це витік «кухні» на найчутливішому екрані.

**A3 · P0 · «A dash means no verified sample».**
`components/trading-conditions-card.tsx:167` — під таблицею спредів:
`A dash means no verified sample or tariff is available yet.`

Що це коштує: ми показуємо таблицю «Raw spreads & zero slippage» як доказ
якості — і тут же зізнаємось, що частина даних відсутня. Доказ сам себе скасовує.

**A4 · P0 · Постійний бейдж «Degraded performance» у футері.**
`components/site-footer.tsx:120` рендерить `SystemStatusBadge`, який тягне
`/api/health`. Живий прод **зараз** віддає `{"status":"degraded"}`.

Корінь (перевірено в прод-БД): компонент `manual:alerts-check` має
`expectedMs = 30000` (30 секунд), а його останній heartbeat — `2026-11-24`,
тобто 5 днів тому. `app/api/health/route.ts` вважає будь-який прострочений
heartbeat деградацією → сайт **назавжди** жовтий.

Що це коштує: на маркетинговій сторінці, де людина вирішує довіряти гроші,
стоїть бурштинова точка й слова «Degraded performance». Це гірше, ніж відсутність
бейджа взагалі.

**A5 · P1 · Секція «Built for professionals» описує обмеження.**
`components/news-trading-card.tsx:87–89` — картка `News trading with clear windows`,
весь текст якої: `prohibited 5 minutes before and 5 minutes after high-impact
releases`, `treated as news-window exposure`, `receive a risk warning`.
Це єдина картка в блоці, яка замість переваги перелічує заборони.

**A6 · P1 · Фраза, що принижує конкурентів і сіє страх.**
`components/features-bento.tsx:32`:
`...rules designed around how real traders operate — not around how to make them fail.`

Що це коштує: (а) це непряме визнання, що «інші роблять так, щоб ти злив»,
тобто людина вперше думає про провал саме на нашій сторінці; (б) звучить
образливо для аудиторії, яка вже торгує в інших фірмах.

**A7 · P1 · FAQ складається з відмов.**
`components/faq-section.tsx:4–35`. Шість питань, з яких чотири — про погане:
`Is the challenge fee refundable? → No.`, `What happens if I breach?`,
`Which countries are restricted?`, плюс `KYC` як умова.
Немає жодного питання, яке цікавить покупця насправді: як швидко дадуть доступ,
чи можна тримати через ніч і вихідні, які інструменти, скільки можна зняти.

**A8 · P1 · Негативні слова в першому екрані матриці.**
`components/challenge-calculator.tsx:194` — підзаголовок секції:
`... One-time fee. No subscription. Evaluation fee is non-refundable.`
Плюс `:403` — буліт `Fee is non-refundable` у самій картці ціни (дубль).
Плюс `:239–243` — три картки `COMING SOON`.

Заміряно на живій сторінці (видимий текст, 915 слів):
`no` — 12, `not` — 7, `risk` — 6, `breach` — 3, `non-refundable` — 2,
`coming soon` — 3. Це не «прозорість», це тон відмов.

### Клас B. Порожнє місце там, де має бути доказ

**B1 · P0 · Секція «Payout Proofs» не показує жодного доказу.**
`components/payout-proofs.tsx:77` — `payouts.slice(0, 12)`, у проді `payouts: []`.
`:125–135` — заголовок `Recent payouts` рендериться лише якщо `cards.length > 0`,
`:138` — інакше `null`. `components/home/hero-proof-bar.tsx` теж повертає `null`
(бо `proofs.count === 0`).

Що бачить людина: заголовок `Clear terms. No fine print.` + чотири плитки
`$25K / 80% / 7 days / 0` — і **порожнечу під ними на пів-екрана**.
Це буквально та сама інформація, що в герої (порівняй `hero.tsx:329–339` і
`payout-proofs.tsx:82–87`) — дубль, після якого йде дірка.

Найгірше: у навігації пункт називається **`Payout Proofs`**, і веде він саме сюди.
Людина свідомо клікає «докази виплат» і не бачить жодного.

**B2 · P1 · Публічний API віддає цифри, яких ніхто не підтвердить.**
`GET /api/stats` → `totalRewardsPaid: 38516975`, `fundedTradersCount: 14900`,
`countriesServedCount: 170` — при 8 користувачах і 1 виплаті в БД.
Ці числа не рендеряться на сторінці (тільки в адмінці), але вони **публічні**:
один `curl` — і будь-хто порівняє їх із реальністю. Це юридичний і репутаційний
ризик, а не маркетинговий актив.

### Клас C. Суперечність обіцянок

**C1 · P0 · Герой обіцяє $25K, мок показує $100K.**
`components/hero.tsx:249` — `$25,000.`, `:330` — плитка `$25K / Max simulated capital`.
`components/dashboard-preview.tsx:84` — `$100,000 · 2-Step Evaluation · Funded`,
`:122` — `Your 80% share: $7,840`.

Найпереконливіший візуальний актив сторінки рекламує продукт, який **не можна
купити** (тариф $100k у `lib/challenges.ts:11` — `isAvailable: false`).
Людина або не помітить, або помітить і вирішить, що ми неохайні.

**C2 · P0 · «Projected first payout at Phase 1 target» — неправда.**
`components/challenge-calculator.tsx:124` — `projectedPayout = phase1Amount * 0.8`,
`:388–394` — підпис `Projected first payout at Phase 1 target`.

За Phase 1 **нічого не виплачують**. Виплата можлива тільки на funded-акаунті,
через 7 днів після першої угоди. Ми показуємо «$640» як «першу виплату» — це
вводить в оману і є прямим порушенням рекламних правил у більшості юрисдикцій.
Це найнебезпечніший рядок на сторінці.

**C3 · P1 · «1–3d Payout review» поруч із «weekly payouts».**
`hero.tsx:333` — плитка `1–3d / Payout review`, `:257` — `payouts available every 7 days`.
Технічно обидва правдиві, але разом читаються як «виплата за 1–3 дні», що
суперечить 7-денному циклу. Потрібне одне формулювання.

**C4 · P2 · Пункт навігації веде в нікуди.**
`site-header.tsx:12` — `Trading Platforms → #platforms`, а `#platforms`
(`hero.tsx:342–352`) — це один чип `PFT Web Terminal` у самому низу героя.
Клік по пункту меню повертає людину вгору на крихітну пігулку.

**C5 · P2 · Мертві посилання у футері.**
`site-footer.tsx:26–28` — `About`, `Affiliates`, `Careers` усі ведуть на `#top`.
`:44–50` — соцмережі ведуть на `https://x.com`, `https://discord.com`,
`https://youtube.com` (головні сторінки сервісів, не наші профілі).

### Клас D. CTA і шлях до оплати

**D1 · P0 · У шапці немає кнопки покупки.**
`site-header.tsx:71–82` — праворуч лише `Log in`, який з'являється після скролу.
На першому екрані правий верхній кут **порожній**. Людина, яка вже переконалась,
не має куди натиснути, крім як шукати CTA в контенті.

**D2 · P1 · CTA «Get Funded» не говорить, що станеться.**
`hero.tsx:273–280` — `Get Funded` веде на `#challenges`, тобто просто скролить.
Очікування («мене профінансують») ≠ реальність («прокрутиться сторінка до ціни»).
Ціна при цьому з'являється лише на **третьому екрані** — після героя і порожньої
секції доказів.

**D3 · P1 · Немає фінального заклику.**
Сторінка закінчується `FaqSection` і одразу футером із дисклеймером
(`site-footer.tsx:101–116`). Останнє, що читає людина перед виходом, —
юридичний текст про ризики. Жодного CTA внизу немає.

**D4 · P1 · На мобільному доказів немає взагалі.**
`hero.tsx:319–324` — планета займає `min(36svh, 16.5rem)` перед плитками, тому на
390×844 плитки `$25K / 80% / 0 / 1–3d` опиняються за фолдом. Перше, що бачить
мобільний відвідувач після CTA, — декоративна планета.

**D5 · P2 · Немає вимірювання воронки.**
Існують лише `hero_cta_click`, `hero_login_click`, `planet_*`,
`calculator_checkout_open`, `proof_verify_click`
(`lib/analytics/events.ts`). Немає подій на перегляд ціни, відкриття FAQ,
клік по липкому CTA, кроки чекауту. Без цього «стало краще» — це віра.

---

## 5. Що зробити

### 5.1 P0 — прибрати те, що топить (робити першим)

**1. Прибрати всі внутрішні вибачення з UI.**

| Файл | Що прибрати | Що замість |
|---|---|---|
| `challenge-calculator.tsx:420` | `Crypto payments accepted — card processing in review` | `Instant activation · USDT, USDC, BTC` |
| `checkout-modal.tsx:480–492` | вимкнену радіокнопку картки | нічого не рендерити (тільки доступні методи) |
| `checkout-modal.tsx:203–205` | гілку помилки для `card` | прибрати разом з опцією |
| `auth-portal.tsx:284–286` | кнопку Google + підпис | прибрати блок повністю, поки не налаштовано |
| `trading-conditions-card.tsx:167` | `A dash means no verified sample…` | `Live quotes refresh every 60 seconds.` |

Правило: **якщо функції немає — її не видно.** Внутрішній статус не показуємо.

**2. Прибрати бейдж статусу з маркетингового футера.**
`site-footer.tsx:120` — прибрати `<SystemStatusBadge />` з головної.
Компонент лишити для `/staff` або сторінки статусу, якщо вона є.
Окремо (не в цьому завданні, але зафіксувати в звіті): `manual:alerts-check` у
проді має `expectedMs = 30000` і не оновлюється з 24.11 — через це `/api/health`
вічно `degraded`. Це баг конфігурації, не привід показувати жовте на лендінгу.

**3. Виправити «Projected first payout» (C2).**
`challenge-calculator.tsx:124`, `:388–394`.
Замінити блок на чесний:

```
Reward at Phase 1 target        ← замість "Projected first payout"
$800 profit  →  your 80% = $640
Paid on a funded account, 7 days after your first trade
```

Тобто показуємо **прибуток** і **нашу частку**, а не «виплату». Підпис унизу
блоку обов'язковий — саме він робить цифру правдивою.

**4. Прибрати суперечність $25K / $100K (C1).**
`dashboard-preview.tsx:84` — замінити `$100,000` на `$25,000`.
Але одного числа мало: `components/equity-chart.tsx:4` має `const START = 100_000`,
а серія генерується з `drift = 60` і `shock = ±1400` (рядки 12–14) — це
калібровано під $100k. Якщо просто поміняти `START` на `25_000`, крива стане
абсурдно волатильною (шок ±1400 на $25k — це ±5.6% за один бар).

Правильно: масштабувати обидва параметри тим самим коефіцієнтом `0.25` —
`START = 25_000`, `drift = 15`, `shock = ±350`. Форма кривої й відсотковий
приріст збережуться, абсолютні числа стануть правдивими.
Плюс `equity-chart.tsx:41` — `aria-label` містить зашите `$100,000`, його теж
треба зробити похідним від `START`.

`dashboard-preview.tsx:122` — `Your 80% share` рахується з `profit * 0.8`, тому
перерахується сам; перевір очима, що вийшло ціле число доларів.

**5. Прибрати три картки `COMING SOON` з матриці (A8).**
`challenge-calculator.tsx:215–252` — рендерити **тільки** тарифи з
`isAvailable: true`. Замість трьох сірих карток — один рядок під сіткою:

```
Larger accounts ($50k–$200k) are paused while we scale liquidity.
Join the waitlist →
```

Кнопка веде на `mailto:support@pft.trade?subject=Waitlist%20—%20larger%20accounts`
(без нових роутів). Це перетворює «у нас немає продукту» на «є попит, є черга».

Сітка зараз `grid-cols-2 sm:grid-cols-4` (`:213`). П'ять карток у чотирьох
колонках дадуть сирітську п'яту картку в другому рядку — це виглядає як
помилка верстки. Постав `grid-cols-2 sm:grid-cols-3 lg:grid-cols-5`, щоб на
десктопі всі п'ять стояли в один ряд, а на планшеті — 3 + 2.

**6. Переписати підзаголовок матриці (A8).**
`challenge-calculator.tsx:194`:

```
Configure your evaluation and see every rule before you pay.
One-time fee, no subscription.
```

Слово `non-refundable` з підзаголовка прибрати — воно вже є в умовах і в FAQ.
Буліт `Fee is non-refundable` (`:403`) замінити на `One-time fee — no subscription`.

**7. Додати CTA в шапку (D1).**
`site-header.tsx:71–82`. Праворуч, завжди видимий:

- primary: `Start challenge` → `#challenges` (pill, `bg-primary`, як hero-кнопка)
- secondary: `Log in` — текстове посилання, без рамки

Логіку `showCta` (поява після скролу) лишити **тільки** для мобільного
плаваючого CTA. На десктопі кнопка має бути з першого пікселя.

### 5.2 P1 — перебудувати шлях до покупки

**8. Новий порядок секцій.**

```
Hero
HowItWorks          ← НОВА (3 кроки, серверний компонент)
PayoutProofs        ← переробити (див. п.9)
ChallengeCalculator
FeaturesBento
RulesSection
DashboardPreview
FaqSection
FinalCta            ← НОВА (смуга перед футером)
Footer
```

Обґрунтування: ціна має бути на **другому** екрані, а не на третьому; між
«хочу» і «скільки» не має стояти порожня секція.

**9. Переробити `PayoutProofs` так, щоб вона не була діркою (B1).**

Три стани, і всі три мають виглядати завершено:

- **Є `PayoutProof`** → поточна карусель карток + `Verify` (логіка вже є).
- **Немає `PayoutProof`, але є `Certificate`** → сітка 3–6 останніх сертифікатів
  із посиланням `/verify/<publicId>`. Це вже справжній, клікабельний доказ.
- **Немає нічого** → секція не рендериться взагалі (`return null`), а її плитки
  `$25K / 80% / 7 days / 0` **переїжджають у нову `HowItWorks`**. Порожня
  секція з заголовком — гірше, ніж її відсутність.

Дубль плиток із героєм прибрати в будь-якому разі: у герої лишити **дві**
(`80% split`, `7-day payouts`), решту віддати `HowItWorks`.

Пункт меню `Payout Proofs` (`site-header.tsx:11`) перейменувати на
`Payouts` і ховати разом із секцією, якщо доказів немає.

**10. Нова секція `HowItWorks` — найважливіша нова річ.**
Файл: `components/how-it-works.tsx`, серверний компонент, `id="how-it-works"`.

Три кроки, горизонтально на десктопі, вертикально на мобільному:

| # | Заголовок | Текст | Мета-рядок |
|---|---|---|---|
| 01 | Pick your account | $1,000 to $25,000. One-time fee, no subscription. | `from $15` |
| 02 | Get credentials | Terminal access lands in your inbox the moment payment clears. | `instant` |
| 03 | Trade, then get paid | No deadlines. Request your share every 7 days. | `80% split` |

Під блоком — один рядок-заспокоєння:
`No time limits · No minimum trading days on funded accounts · USDT, USDC, bank wire`

(Перевір `minTradingDays` у `lib/challenges.ts`: 3 для 1-Step, 4 для 2-Step —
якщо це стосується і funded-фази, формулювання змінити на `No maximum trading days`.)

**11. Нова фінальна смуга `FinalCta` (D3).**
Файл: `components/final-cta.tsx`, серверний компонент, перед `<SiteFooter />`.

```
Готовий почати?
$1,000–$25,000 · 80% split · paid every 7 days
[ Start challenge — from $15 ]     [ See the rules ]
```

Фон — той самий `cosmic-card` + `radial-gradient`, що в інших секціях.
Ніяких нових кольорів.

**12. Переписати FAQ під питання покупця (A7).**
`components/faq-section.tsx:4–35`. Порядок і формулювання:

1. `How fast do I get my credentials?` → `Instantly after payment clears…`
2. `How much can I withdraw, and when?` → `80% of profit, every 7 days, 1–3
   business days to process.`
3. `Can I hold positions overnight and over the weekend?` → правда з
   `rules-section`/`news-trading-card` (перевір фактичні правила).
4. `What can I trade?` → Forex 1:100, Indices/Metals 1:30, Crypto 1:2
   (з `lib/challenges.ts:63–68`).
5. `What happens if I breach a limit?` → **переписати конструктивно**: спочатку
   «акаунт закривається, ви отримуєте лист із деталями», потім «ресет зі
   знижкою 20% протягом 2 днів», і тільки потім обмеження.
6. `Is the fee refundable?` — лишити, але **останнім**, і додати речення про
   те, що ви купуєте (доступ до симулятора + оцінка), а не «квиток у казино».
7. `When is KYC required?` — лишити, змінивши акцент: `Only once you pass…`.
8. `Which countries can join?` — замість `restricted`.

Правило: **кожна відповідь починається з того, що людина отримує**, і лише
потім — обмеження.

**13. Прибрати «COMING SOON» із заголовків секцій (A8).**
Заголовок `No hidden rules. No fine print.` (`rules-section.tsx:61`) і
`Clear terms. No fine print.` (`payout-proofs.tsx:105`) — це два однакові
заперечення в двох секціях. Лишити одне, друге замінити на стверджувальне:
`Every limit, visible in your portal.`

**14. Переписати підзаголовок `FeaturesBento` (A6).**
`features-bento.tsx:32`:

```
Execution quality and rules built for how professional traders actually work.
```

Без `not around how to make them fail`.

**15. Переписати картку новин (A5).**
`news-trading-card.tsx:87–89`. Заголовок лишити, текст перевернути: спочатку
**що дозволено**, потім вікно.

```
Trade the news on evaluation accounts — no restrictions.
On funded accounts, a 5-minute window around high-impact releases is
protected: positions opened inside it don't count toward your payout cycle.
```

**Увага:** це зміна змісту правила. Перед правкою **прочитай фактичну логіку**
в `lib/trading/*` (news window) і сформулюй рівно те, що вона робить. Якщо
правило справді каральне — не пом'якшуй брехнею, а переформулюй нейтрально:
`Funded accounts have a 5-minute news window around high-impact releases.`

**16. Прибрати дубль плиток і зайву порожнечу в герої (D4).**
`hero.tsx:327–340`. На мобільному плитки мають бути **до** планети
(змінити порядок: блок плиток вище `planetSlotRef`), щоб перший екран мобільного
показував хоч один доказ. Планету на мобільному зменшити до
`h-[min(28svh,12rem)]`.

### 5.3 CTA-стратегія (окремий розділ, бо це головне питання)

**Одна дія на всю сторінку.** Зараз на сторінці конкурують `Get Funded`,
`Start Challenge — $43`, `Log in`, `Contact support`, `Verify`, `Join waitlist`.
Це шість різних дій. Лишаємо **одну** головну і **одну** допоміжну.

| Місце | Кнопка | Текст | Куди |
|---|---|---|---|
| Шапка (десктоп, завжди) | primary | `Start challenge` | `#challenges` |
| Шапка | ghost | `Log in` | `/auth/login` |
| Герой | primary | `Start challenge` (замість `Get Funded`) | `#challenges` |
| Герой | ghost | `How it works` (замість `Already have credentials?`) | `#how-it-works` |
| HowItWorks | primary | `See account sizes` | `#challenges` |
| Матриця | primary | `Start $10k — $43` | відкриває чекаут |
| FinalCta | primary | `Start challenge — from $15` | `#challenges` |
| Мобільний sticky | primary | `$10k · $43 — Start` | `#challenges` |

Нюанс із `Log in` у герої: `hero.tsx:281–287` — це десктопний лінк
(`hidden sm:inline-flex`), а `:302–310` — окремий мобільний (`sm:hidden`).
Міняй **тільки десктопний** на `How it works`; мобільний лінк `Log in` лиши,
бо в мобільній шапці логіна немає (тільки бургер). Інакше користувач, що
повернувся, не матиме входу на першому екрані.

**Чому ціна в тексті кнопки.** Для продукту за $43 пряме переходження в чекаут
працює краще, ніж абстрактне «Get Funded»: людина бачить суму до кліку, тому
немає цінового шоку на третьому екрані й менше покинутих чек-аутів. Ціна в
кнопці також відсіює тих, хто не купить, і не витрачає їхній час.

**Чому `Start challenge`, а не `Get Funded`.** `Get Funded` обіцяє результат,
який настане через тижні, і не описує клік. `Start challenge` описує рівно те,
що станеться: відкриється вибір акаунта.

**Ціновий якір у герої.** `hero.tsx:255–258` — додати в кінець підзаголовка:
`Accounts from $15.` Це знімає головний страх («а скільки це коштує?») ще до
скролу і не псує заголовок.

**Мікрозобов'язання замість стрибка.** Між героєм і чекаутом має бути
`HowItWorks` — людина робить один маленький крок («зрозумів, як це працює»),
перш ніж натиснути «оплатити». Зараз між ними порожня секція.

**Липкий CTA на мобільному.** `site-header.tsx:116–126` — уже є, але текст
`Get Funded` замінити на ціну + дію: `$10k · $43 — Start`. Показувати після
того, як hero-CTA пішов за фолд (логіка `showCta` уже це робить).

**Що НЕ робити з CTA:**
- Не додавати штучну терміновість («лишилось 3 місця», таймери, «ціна зросте
  завтра»), якщо це неправда. У нас уже є справжній дефіцит — тарифи вище $25k
  на паузі — і він поданий як вада, а не як попит.
- Не робити дві primary-кнопки поруч.
- Не використовувати `danger`-червоний для CTA. Червоний у нас = збиток.

### 5.4 P2 — гігієна довіри

**17. Мертві посилання (C4, C5).**
- `About`, `Affiliates`, `Careers` → або прибрати з футера, або завести реальні
  сторінки. `#top` — це не сторінка.
- Соцмережі: або реальні профілі PFT, або прибрати блок повністю. Посилання на
  `x.com` без акаунта — це сигнал «нас не існує».
- `Trading Platforms` у меню: або зробити окрему секцію з описом терміналу
  (скріншот, інструменти, ліцензія), або прибрати пункт із меню.

**18. Публічні цифри (B2).**
`app/api/stats/route.ts` віддає `38,516,975 / 14,900 / 170`, які нічим не
підтверджені. Не чіпай логіку агрегатів у цьому завданні — але **винеси в звіт**
окремим пунктом: ці поля треба або рахувати з `Payout`/`PayoutProof`, або
прибрати з публічної відповіді. Поки вони там, будь-який журналіст може
порівняти їх із 8 користувачами.

**19. Вимірювання воронки (D5).**
`lib/analytics/events.ts` — додати події й викликати їх:

| Подія | Де |
|---|---|
| `pricing_section_view` | `IntersectionObserver` на `#challenges`, один раз |
| `account_tier_select` | `challenge-calculator.tsx:229` (`{ tier, fee }`) |
| `evaluation_type_select` | `SegmentedControl` onChange |
| `how_it_works_view` | `#how-it-works`, один раз |
| `faq_open` | `Accordion` (`{ question }`) |
| `sticky_cta_click` | мобільний sticky |
| `final_cta_click` | `FinalCta` |
| `checkout_step_view` | крок чекауту (`{ step }`) |

Без цих подій неможливо довести, що правки працюють. Це не «ніця», це умова
приймання.

---

## 6. Тон і мова (обов'язково)

Сайт англомовний. Правила для всього нового тексту:

1. **Стверджувальні речення.** Замість «немає дедлайнів» → «торгуй у своєму темпі».
   Заперечення лишаємо тільки там, де воно знімає реальний страх
   (`no subscription` — ок, бо це страх переплати).
2. **Спочатку вигода, потім умова.** Ніколи навпаки.
3. **Жодних слів:** `unfortunately`, `please note`, `currently`, `temporarily`,
   `in review`, `not configured`, `coming soon`, `degraded`.
4. **Жодних порівнянь із конкурентами** — ні прямих, ні «натяків».
5. **Числа тільки з коду/БД.** Якщо число береться з константи — посилання на
   неї в комментарі.
6. **Один і той самий факт — один раз.** `non-refundable` зараз у трьох місцях.

---

## 7. Критерії приймання

Перевіряються на **запущеному проді або `npm run dev`**, не по діфу.

**Текст і тон**
1. На сторінці немає слів: `in review`, `not configured`, `degraded`,
   `coming soon`, `A dash means`, `make them fail`. Перевірка:
   `grep -ri "in review\|not configured\|degraded\|coming soon\|make them fail" components/`
2. Слово `non-refundable` трапляється **не більше одного разу** на сторінці.
3. Кількість `no`/`not` у видимому тексті зменшилась **мінімум на 40%**
   від базових 19 (12 + 7). Замір — скриптом, як у §8.
4. Кожна відповідь FAQ починається з вигоди, а не з обмеження.
5. Немає жодного речення, яке описує внутрішній стан системи.

**Правдивість**
6. `Projected first payout` більше не існує; замість нього — прибуток + частка
   + підпис про funded-акаунт і 7 днів.
7. Мок дашборда показує той самий розмір акаунта, що доступний у матриці
   (зараз `$25,000`).
8. У матриці рендеряться **тільки** 5 доступних тарифів. Три сірих картки
   `COMING SOON` відсутні, замість них — один рядок про waitlist.
9. На сторінці немає жодної цифри, якої немає в БД або в `lib/challenges.ts`.

**CTA**
10. У шапці на десктопі з першого пікселя видно `Start challenge`.
11. На сторінці рівно **одна** primary-кнопка в кожному в'юпорті.
12. Текст головного CTA містить ціну (`from $15` або `$10k — $43`).
13. Після останньої секції перед футером є `FinalCta` з primary-кнопкою.
14. Мобільний sticky CTA містить ціну.

**Структура**
15. Порядок: `Hero → HowItWorks → PayoutProofs → Challenges → Features → Rules →
    Dashboard → FAQ → FinalCta → Footer`.
16. `HowItWorks` має рівно 3 кроки і рендериться серверним компонентом
    (`'use client'` немає).
17. Якщо `PayoutProof` порожній і сертифікатів немає — секція доказів **не
    рендериться** (нуль порожніх заголовків, нуль порожнечі).
18. Пункт меню `Payout Proofs` не веде в порожню секцію.

**Технічне**
19. `npx tsc --noEmit` — чисто.
20. `npm run lint` — 0 errors, кількість warnings не зросла.
21. `npm run build` — зелений.
22. Нових залежностей у `package.json` немає (`git diff package.json` порожній).
23. Перший екран не став повільнішим: `HeroSpaceScene` лишається `dynamic`,
    нові секції — серверні.
24. Усі нові інтерактивні елементи доступні з клавіатури, мають `aria-label`
    або видимий текст; sticky CTA не перекриває контент на 1512×900
    (перевірити, що він не накриває блок ціни — це вже відбувається зараз).

---

## 8. Команди перевірки

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run test:trading
npm run test:support-ui

# тон сторінки: заборонені слова
grep -rniE "in review|not configured|degraded|coming soon|make them fail|A dash means" \
  components/ app/ | grep -v node_modules

# скільки разів повторюється "non-refundable"
grep -rn "non-refundable" components/ | wc -l
```

Замір негативних слів на живій сторінці (адаптуй шлях до python, у якому є
`playwright`):

```python
from playwright.sync_api import sync_playwright
import re
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width':1512,'height':900})
    pg.goto('http://localhost:3000/', wait_until='domcontentloaded')
    pg.wait_for_timeout(3000)
    low = pg.inner_text('body').lower()
    print('words', len(re.findall(r"[a-z']+", low)))
    for k, v in {'no':r'\bno\b','not':r'\bnot\b','risk':r'\brisk\b',
                 'breach':r'\bbreach\b','non-refundable':r'non-refundable'}.items():
        print(k, len(re.findall(v, low)))
    b.close()
```

Базові значення (прод, 29.11.2026): `words 915`, `no 12`, `not 7`, `risk 6`,
`breach 3`, `non-refundable 2`.

---

## 9. Формат звіту

Звіт обов'язковий, інакше робота не приймається. Структура:

```
## 1. Що зроблено
Таблиця: пункт (A1…D5) → файл:рядок → що змінилось → P0/P1/P2

## 2. Замір тону до/після
words / no / not / risk / breach / non-refundable — таблицею

## 3. Скріншоти (обов'язково, 1512×900 і 390×844)
- перший екран (десктоп + мобільний)
- матриця тарифів (видно 5 доступних, без COMING SOON)
- HowItWorks
- FinalCta
- футер (без бейджа статусу)

## 4. Що НЕ зроблено і чому
Кожен пункт — з причиною. "Не встиг" — валідна причина, "забув" — ні.

## 5. Рішення, які потрібні від власника
Список питань, які ти НЕ маєш права вирішувати сам:
- Чи вмикати тарифи $50k+ (зараз isAvailable: false)
- Чи змінювати політику повернення / додавати безкоштовний ресет
- Чи міняти H1 з "$25,000" на інший (див. §10)
- Що робити з публічними агрегатами /api/stats (38M / 14 900)
- Чи є реальні профілі в соцмережах

## 6. Перевірки
Вивід tsc / lint / build / тестів — дослівно, останні 5 рядків кожного.
```

---

## 10. Рекомендація, яку треба погодити з власником (не робити самому)

**H1 «Trade up to $25,000» — слабкий для цього ринку.**
У ніші prop-фірм заголовок із розміром капіталу — це пряме порівняння, і
$25,000 програє будь-якому конкуренту з $100k/$200k, навіть якщо в нас кращі
умови. Ми самі ставимо себе в позицію, де ми найменші.

Альтернатива, яка продає нашу реальну перевагу:

```
Keep 80% of what you make.
Paid every 7 days. No deadlines.
```

Підзаголовок: `Evaluations from $1,000 to $25,000. Credentials in minutes.`

Розмір капіталу при цьому не зникає — він переїжджає в плитки й у матрицю, де
йому й місце. Але перше, що читає людина, — це те, чого в конкурентів немає:
швидкість і частка.

**Чому це важливо:** заголовок — це 80% першого враження, і зараз він
запрошує до порівняння, яке ми програємо за визначенням.

Не змінюй H1 без письмового «так» від власника. Винеси це в §5 звіту.

---

## 11. Чого не робити

- Не чіпати `lib/certificates/*`, `components/terminal/*`, `app/api/trading/*`.
- Не змінювати ціни, спліт, правила челенджів, політику ресету.
- Не додавати анімацій, які не несуть сенсу. Сторінка вже на межі.
- Не робити «A/B тест» — трафіку для статистичної значущості немає.
- Не комітити і не пушити. У дереві є чужі зміни
  (`components/dashboard/accounts-view.tsx`, `app/accounts-preview/`,
  `lib/dashboard/account-card-view.ts`, `scripts/account-card-view.test.ts`) —
  вони не твої.
- Не «виправляти» попутно те, чого немає в цьому списку. Якщо побачив іншу
  проблему — запиши в звіт, не прав.
