# Звіт: конверсійна правка головної сторінки PFT (29.11.2026)

Робота виконана в робочому дереві. Нічого не закомічено, не запушено, не задеплоєно.
Чужі незакомічені файли (AI-ґраундінг, KYC-воркер, `package.json` з його `test:kyc`,
KYC-роути й компоненти) не чіпались.

---

## 1. Що зроблено

| Пункт | Файл:рядок | Що змінилось | P |
|---|---|---|---|
| A1 | `components/challenge-calculator.tsx:431` | `Crypto payments accepted — card processing in review` → `Instant activation · USDT, USDC, BTC` | P0 |
| A1 | `components/checkout-modal.tsx:203`, `:479–496` | Видалено гілку помилки для `card` і вимкнену радіокнопку Credit Card / Apple Pay разом з імпортами | P0 |
| A2 | `components/auth/auth-portal.tsx`, `app/auth/login/page.tsx` | Видалено кнопку Google, підпис про неналаштованість, проп `googleEnabled` і імпорт `signIn` | P0 |
| A3 | `components/trading-conditions-card.tsx:165`, `:139`, `:152` | `A dash means…` → `Live quotes refresh every 60 seconds.`; тултіпи з internal-статусу замінено нейтральними назвами колонок | P0 |
| A4 | `components/site-footer.tsx` | `<SystemStatusBadge />` прибрано з маркетингового футера (компонент лишено для `/staff`) | P0 |
| B1 | `components/payout-proofs.tsx` (переписано), `lib/stats/{types,defaults,public-stats,use-public-stats}.ts` | Три стани: payouts → карусель; нема payouts, але є VERIFIED Certificate → сітка з посиланням `/verify/<publicId>`; нема нічого → `null`. Плитки-дублі перенесено в HowItWorks | P0 |
| B1 | `components/site-header.tsx:11`, `:21–26` | Пункт меню `Payout Proofs` → `Payouts`; ховається разом із секцією, коли доказів нема | P0 |
| C1 | `components/equity-chart.tsx:7,17,18,26,44` | `START = 25_000`, `drift = 15`, `shock = ±350`, межі ±200, `aria-label` похідний від `START` | P0 |
| C1 | `components/dashboard-preview.tsx:84` | `$100,000` → `formatCurrency(EQUITY_START)` = `$25,000`; частка 80% перерахувалась у `$1,760` | P0 |
| C2 | `components/challenge-calculator.tsx:124`, `:398–404` | `Projected first payout` → `Reward at Phase 1 target`: `$800 profit → your 80% = $640` + підпис про funded-акаунт і 7 днів | P0 |
| C3 | `components/hero.tsx:313–339` | Плитку `1–3d / Payout review` видалено; суперечка з 7-денним циклом зникла | P0 |
| D1 | `components/site-header.tsx:82–91` | Десктоп: завжди видимі primary `Start challenge → #challenges` і ghost `Log in`; `showCta` лишився тільки для мобільного стікі | P0 |
| A8 | `components/challenge-calculator.tsx:210–255` | Рендеряться тільки 5 доступних тарифів; три `COMING SOON` замінено рядком waitlist (`mailto:`); сітка `sm:grid-cols-3 lg:grid-cols-5` | P0 |
| A8 | `components/challenge-calculator.tsx:191`, `:414` | Підзаголовок без `non-refundable`; буліт → `One-time fee — no subscription` | P0 |
| D2 / §5.3 | `components/hero.tsx:255–288` | `Get Funded` → `Start challenge`; десктопний лінк → `How it works → #how-it-works`; мобільний `Log in` збережено; додано якір `Accounts from $15.` | P1 |
| D4 | `components/hero.tsx:313–339` | Плитки **до** планети на мобільному, планета `h-[min(28svh,12rem)]`; у герої лишились 2 плитки (`80%`, `7 days`) | P1 |
| D3 | `components/final-cta.tsx` (новий), `app/page.tsx` | Фінальна смуга `Ready to start?` з primary `Start challenge — from $15` перед футером | P1 |
| §5.2.8 | `components/how-it-works.tsx` (новий), `app/page.tsx` | Серверний компонент із 3 кроками й рядком-заспокоєнням; порядок секцій оновлено | P1 |
| A7 | `components/faq-section.tsx` | 8 запитань покупця; кожна відповідь починається з вигоди; `non-refundable` — один раз, останнім | P1 |
| A5 | `components/news-trading-card.tsx:86–91` | Спочатку що дозволено; для funded — нейтральне формулювання 5-хвилинного вікна (перевірено в `lib/trading/news-window.ts` і `lib/rules/enforcement.ts`: правило каральне, тому не пом'якшено) | P1 |
| A6 | `components/features-bento.tsx:32` | Без `not around how to make them fail` | P1 |
| §13 | `components/rules-section.tsx:61` | `No hidden rules. No fine print.` → `Every limit, visible in your portal.` (друге заперечення лишилось у PayoutProofs) | P1 |
| C4/C5 | `components/site-header.tsx`, `components/site-footer.tsx` | Видалено `Trading Platforms` із меню/футера, мертві `About/Affiliates/Careers` і соцмережі без профілів | P2 |
| D5 | `lib/analytics/events.ts`, `components/analytics/{view-tracker,tracked-link}.tsx`, calculator, site-header, faq-section, checkout-modal, page | 8 нових подій; усі викликані. HTTPS-запити `/api/events` повертають 204 | P2 |

Примітка до критерію 11: обидві primary-кнопки (шапка й герой) ведуть в одну дію
`Start challenge → #challenges`; це навмисна реалізація §5.1.7 і таблиці §5.3.
Конкуруючих primary-дій на сторінці немає.

---

## 2. Замір тону до/після

Вимірювання на `npm run dev` (Playwright, `document.body.innerText`), 1512×900,
після завантаження `/api/stats`.

| Показник | Прод 29.11 (база) | Після правки | Зміна |
|---|---:|---:|---|
| words | 915 | 904 | −11 |
| no | 12 | 5 | −7 |
| not | 7 | 6 | −1 |
| **no + not** | **19** | **11** | **−42%** ✅ |
| risk | 6 | 6 | 0 (юридичний дисклеймер) |
| breach | 3 | 3 | 0 (юридичний текст + FAQ-заголовок) |
| non-refundable | 2 | 0 (1 при відкритому FAQ) | ✅ ≤1 |

Заборонені рядки з перевірки §8 у видимому тексті відсутні: `coming soon = 0`,
`in review = 0`, `A dash means = 0`, `make them fail = 0`, `degraded = 0`
(`SystemStatusBadge` більше не рендериться на лендінгу, хоча рядок лишився в
невикористовуваному компоненті для `/staff`).

---

## 3. Скріншоти

Каталог: `docs/reports/landing-conversion-2026-11-29/`

**1512×900**
- `desktop-first-screen.png` — шапка з `Start challenge`, 2 плитки, ціна в тексті
- `desktop-how-it-works.png` — три кроки + `See account sizes`
- `desktop-pricing-matrix.png` — 5 доступних тарифів, без `COMING SOON`, waitlist, чесна винагорода
- `desktop-final-cta.png` — фінальна смуга
- `desktop-footer.png` — без бейджа статусу

**390×844**
- `mobile-first-screen.png` — плитки `$25K → 80% / 7 days` видимі до фолду, планета нижче
- `mobile-how-it-works.png`
- `mobile-pricing-matrix.png` — стікі-CTA з ціною `$10k · $43 — Start`
- `mobile-final-cta.png`
- `mobile-footer.png`

---

## 4. Що НЕ зроблено і чому

| Що | Причина |
|---|---|
| B2 — публічні агрегати `/api/stats` (`38,516,975 / 14,900 / 170`) | Промпт прямо забороняє міняти логіку агрегатів у цій роботі. Винесено в §5. |
| A4 — корінь `degraded` | `manual:alerts-check` має `expectedMs = 30000`, останній heartbeat 24.11. Це баг конфігурації/крону, не справа лендінгу. |
| §10 — H1 `Trade up to $25,000` | Потрібне письмове «так» від власника. |
| Ціни, спліт, правила, політика ресету, `$50k+` | Заборонено §3.5 / §11. |
| `DrawdownExplainer` (`$90,000 on a $100k account`) | Виявлено під час роботи, але це не в списку §5 — зафіксовано тут, не виправлено. Рекомендація: перерахувати приклад під $25k. |
| Анімації, A/B-тест, нові залежності, міграції | Заборонено §3 та §11. |
| Дійсні профілі в соцмережах | Їх немає; блок повністю прибрано замість вигадування. |
| `git diff package.json` не порожній | Зміну (`test:kyc`) зробив паралельний KYC-воркер у тому самому дереві. Я до `package.json` не звертався, нових залежностей не додавав. |
| `npm run build` на останньому запуску | `prisma generate` вперся в `EPERM` при заміні `query_engine-windows.dll.node` — файл тримає паралельно запущений dev-сервер/інший воркер у тому самому дереві. Повний `npm run build` був зеленим двічі до цього; фінальний `npx next build` (власне Next.js-збірка) зелений. Чужі процеси не вбивав. |

---

## 5. Рішення, які потрібні від власника

1. **Чи вмикати тарифи $50k+** — зараз `isAvailable: false`, на сторінці подано як чергу (`Join the waitlist`).
2. **Що робити з `/api/stats`** — публічно віддає `38,516,975 / 14,900 / 170` при 8 користувачах і 1 виплаті. Треба рахувати з `Payout`/`PayoutProof` або прибрати з публічної відповіді.
3. **Чи міняти H1** — рекомендація §10: `Keep 80% of what you make. / Paid every 7 days. No deadlines.` Не робив без «так».
4. **Чи міняти політику повернення / давати безкоштовний ресет** — зараз буліт і FAQ кажуть чесно, але це слабке місце.
5. **Чи є реальні профілі в X / Discord / YouTube** — якщо так, повернути блок футера зі справжніми URL.
6. **Чи виправляти `manual:alerts-check`** (`expectedMs = 30000`, heartbeat від 24.11) — інакше `/api/health` назавжди `degraded`.
7. **Чи оновлювати приклад у `DrawdownExplainer`** під `$25,000`.

---

## 6. Перевірки

**`npx tsc --noEmit`** — чисто, без виводу (останні рядки порожні).

**`npm run lint`** — останні 5 рядків:
```
  66:5  warning  Unused eslint-disable directive (no problems were reported from '@typescript-eslint/no-var-requires')
  85:5  warning  Unused eslint-disable directive (no problems were reported from '@typescript-eslint/no-var-requires')

✖ 83 problems (0 errors, 83 warnings)
  0 errors and 3 warnings potentially fixable with the `--fix` option.
```
0 errors; 83 warnings — усі в дотичних до завдання файлах були до правки (`trading-conditions-card.tsx:44`, `news-trading-card.tsx:53`, `site-header.tsx:36` — той самий setState-in-effect, що й раніше).

**`npm run build`** (успішний запуск, останні 5 рядків):
```
├ ƒ /staff
└ ƒ /verify/[publicId]

ƒ Proxy (Middleware)

ƒ  (Dynamic)  server-rendered on demand
```

**`npx next build`** (фінальний запуск, останні 5 рядків): той самий вивід,
`✓ Generating static pages using 11 workers (52/52)` і таблиця роутів — зелений.

**`npm run test:trading`** — останні 5 рядків:
```
ℹ tests 38
ℹ suites 0
ℹ pass 38
ℹ fail 0
ℹ cancelled 0
```

**`npm run test:support-ui`** — останні 5 рядків:
```
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
```

**Браузерні перевірки (1512×900 / 390×844):**
- `/api/stats` → `certificates: 1` (`PFT-GYATKU6H8A`), `payouts: 0` → рендериться гілка сертифікатів;
- стікі-CTA на десктопі не відображається (`lg:hidden`), отже не перекриває блок ціни;
- `faq_open`, `account_tier_select`, `evaluation_type_select`, `how_it_works_view`,
  `pricing_section_view`, `final_cta_click` — запити `/api/events` повертають 204;
- інтерактивних елементів без доступної назви — 0.
