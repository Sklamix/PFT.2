# Промпт для воркера: автономний APK PFT Terminal (UI всередині APK)

> Один послідовний промпт. Виконуй пакети **в порядку §5**, коміт на кожен пакет.
> Цей документ **перевизначає D1, D2 частково та §10** у `docs/PFT-terminal-mobile-spec.md`:
> замість WebView, який тягне `/m` із сайту, робимо APK, у якому **весь UI лежить усередині**.
> Бекенд, торгова логіка й сесія лишаються тими самими.

---

## §0. Поточний стан і ціль

Репозиторій: `C:/Users/User/Documents/Типовий проєкт`
База: `origin/main` ( локальна `main` — `ahead 3 / behind 20` із чужим WIP; працюй у чистому worktree).

### Що є зараз

| Компонент | Стан |
|---|---|
| `terminal-app/` | Capacitor 8, `appId: com.pft.terminal`, Android-проєкт, іконка, сплеш, `INTERNET` + `VIBRATE` |
| `terminal-app/capacitor.config.json` | `server.url: https://pft-app-prod.vercel.app/m` → **весь UI завантажується з сайту** |
| `terminal-app/www/index.html` | порожній стартовий файл, реального застосунку там немає |
| `terminal-app/rebuild-apk.sh` | збирає release з keystore через env, копіює APK у корінь |
| UI `/m` | Next.js App Router; майже всі сторінки `'use client'`; `app/m/chart/[symbol]/page.tsx` — серверна обгортка з `params` |
| Сесія | `pft_trader_session`, `httpOnly`, `sameSite: 'lax'`, `secure` у проді (`lib/trader/auth.ts:130`) |
| CORS | у API-роутах **немає** `Access-Control-Allow-Origin` |
| Виклики API з мобільного UI | 13 штук, усі відносні `/api/...` (логін, quotes, order, pending, me, logout тощо) |

### Чому не можна просто «забрати server.url»

Якщо UI запустити з локального origin (`https://localhost`), відносні `/api/*` перестануть
вказувати на прод: виникне CORS, а httpOnly-cookie з `SameSite=Lax` не буде відправлено
у cross-site XHR. Тому **не міняй автентифікацію й не додавай CORS**.

### Цільова архітектура (рекомендована, спочатку довести в пакеті 0)

1. Зібрати статичний експорт мобільного UI в `terminal-app/www` (окремий Next-конфіг).
2. Залишити WebView на origin `https://pft-app-prod.vercel.app` **тільки для запитів `/api`**:
   власний `WebViewClient.shouldInterceptRequest()` віддає HTML/JS/CSS/картинки з APK,
   а `/api/*` і невідомі шляхи йдуть у мережу звичайним шляхом — cookie лишається same-origin.
3. Додати нативні речі, які роблять APK застосунком: автономний старт, офлайн-екран,
   коректну апаратну Back, версійний маніфест асетів, біометричний замок (окремий пакет).
4. Зібрати **підписаний release APK** нової версії `2.0.0` (код версії збільшити),
   перевірити в airplane-mode і на живому логіні.

**Критерій «автономності»:** у мережевому лозі під час старту й навігації **немає**
запитів HTML/JS/CSS до сайту; усі UI-асети приходять із APK. `/api` запити, звісно,
йдуть у мережу — без ринку торгівлі бути не може.

---

## §0.1. Рішення, прийняті замість уточнення

| # | Рішення | Підстава |
|---|---|---|
| 1 | Зберігати origin прода для WebView; UI перехоплюється нативним шаром | єдиний спосіб не ламати httpOnly SameSite=Lax сесію без CORS |
| 2 | Статичний експорт робиться **окремим конфігом**, основний сайт не змінюється | не можна вимикати серверні API прода |
| 3 | Символи для `/m/chart/[symbol]` генеруються через `generateStaticParams()` з `lib/constants/symbols.ts` | список символів статичний |
| 4 | Нові залежності в npm — заборонені; у Java — тільки якщо spike доведе необхідність і власник погодить у звіті | стабільність і розмір APK |
| 5 | Бізнес-логіку торгівлі, ризик, ідемпотентність, валідатори **не чіпати** | це вже верифіковано |
| 6 | Версія APK — `2.0.0` (зміна архітектури), старі `1.0.0` не перезаписувати | plain APK distribution, користувачі мають оновлюватись |
| 7 | Біометрія — окремий пакет, не блокує ядро | необов'язкова для першого релізу |
| 8 | Мова UI — англійська, рядки в `lib/mobile/copy.ts` | чинна конвенція |

---

## §1. Жорсткі правила

1. **Один пакет = один коміт**, формат `feat(apk): <що зроблено>`.
2. База — чистий worktree від `origin/main`. Не ребейз, не force-push, не чіпай чужі WIP
   (`app/legal/**`, `components/challenge-calculator.tsx`, `support-app/**`, `docs/backlog-18-*`).
3. **Не змінюй:** `app/api/**`, `lib/trading/**`, `auth.ts`, `lib/trader/auth.ts`,
   `components/terminal/OrderPanel.tsx`, чинні мобільні екрани й логіку сторів.
   Виняток — адитивні файли для експорту й імпорт `apiFetch`, якщо spike обере fallback.
4. Не додавай CORS-заголовки й не вигадуй новий секрет/токен. Сесія лишається cookie.
5. Не коміти keystore, `*.apk`, `node_modules`, `.env*`.
6. Перед редагуванням — прочитай файл. Для Android-коду дотримуйся API рівня minSdk 24.
7. Кожен пакет: `npx tsc --noEmit` (без нових помилок), `npx eslint` на змінених TS-файлах,
   для Java — `./gradlew assembleDebug` або `assembleRelease`, відповідний smoke-тест.
8. Побачив баг поза скоупом — у звіт, не виправляй.

---

## §2. Карта файлів

**Нові:**

| Файл | Призначення |
|---|---|
| `next.config.apk.ts` | статичний експорт `/m`, без серверних фіч |
| `scripts/build-apk-web.cjs` | збірка експорту в `terminal-app/www` + маніфест |
| `terminal-app/www/asset-manifest.json` | шлях → ім'я файлу + версія + MIME |
| `terminal-app/android/app/src/main/java/com/pft/terminal/AssetInterceptor.java` | `shouldInterceptRequest` для UI-асетів |
| `terminal-app/android/app/src/main/java/com/pft/terminal/OfflineFallback.java` (за потреби) | офлайн-екран |
| `scripts/terminal-autonomous-apk.test.ts` | db-free перевірки конфігу/маніфесту/скрипта |
| `docs/reports/terminal-autonomous-apk-2026-12-02.md` | звіт із доказами |

**Змінювані:**

| Файл | Що саме |
|---|---|
| `app/m/chart/[symbol]/page.tsx` | `generateStaticParams()` + `dynamicParams = false` (адитивно) |
| `app/m/chart/page.tsx`, `app/m/layout.tsx` | перевірити сумісність з експортом, без серверних викликів |
| `terminal-app/capacitor.config.json` | залишити `server.url` прод-оріджин; додати tune для безпеки/клавіатури лише за потребою |
| `terminal-app/android/app/src/main/java/com/pft/terminal/MainActivity.java` | підключити `AssetInterceptor`, Back, offline |
| `terminal-app/rebuild-apk.sh` | збірка UI → копіювання в assets → version bump → release APK |
| `terminal-app/VERSION`, `package.json` | `2.0.0`, скрипт `build:apk-web` |
| `docs/PFT-terminal-mobile-spec.md` | позначити D1/§10 як перевизначені цим документом |

---

## §3. Пакети

### Пакет 0 — Spike: довести перехоплення асетів і same-origin `/api` **(blocker для решти)**

**Що зробити:**

1. У чистому worktree зібрати найпростіший статичний HTML (`terminal-app/www/index.html`
   із рядком-маркером) і підключити `WebViewClient.shouldInterceptRequest()` у `MainActivity.java`.
2. Показати логами/скріншотом:
   - головна сторінка APK віддається з `assets/public`, а не з сайту;
   - `fetch('/api/auth/me')` іде на прод і **несе** cookie `pft_trader_session`;
   - `Set-Cookie` з `/api/auth/terminal-login` потрапляє в cookie store WebView;
   - апаратна Back і `window.history` працюють.
3. Якщо Capacitor 8 не дає замінити `WebViewClient` — у звіті описати альтернативу:
   Capacitor-плагін `PftApi` (нативний HTTP-клієнт із cookie jar) + централізований
   `lib/mobile/api.ts` на 13 точок виклику. **Не починай пакет 1–4, поки не вибереш шлях.**

**Готово, коли:** є письмовий висновок із доказами (логи/скрін) і вибраний шлях.
Цей пакет комітиться разом із мінімальним POC.

---

### Пакет 1 — Статичний експорт мобільного UI

**Вимоги:**

- `next.config.apk.ts`: `output: 'export'`, `images.unoptimized: true`,
  власний `distDir` (наприклад `.next-apk`), відключення серверних фіч, які ламають export.
- `app/m/chart/[symbol]/page.tsx`: `generateStaticParams()` перелічує всі доступні символи
  з `SYMBOL_GROUPS`; `dynamicParams = false`; шлях экспортується як реальний HTML.
- `app/m/chart/page.tsx` (localStorage-редірект) і `app/m/login/page.tsx` мають працювати
  як звичайні клієнтські сторінки після експорту.
- `scripts/build-apk-web.cjs`: запускає `next build` з цим конфігом, копіює результат
  у `terminal-app/www`, генерує `asset-manifest.json` (відносний шлях → файл, MIME, version).
- Жоден API-роут не потрапляє в експорт; жоден серверний код не виконується під час збірки
  (якщо щось таке є — у звіт, не виправляй поза скоупом).

**Готово, коли:** `npm run build:apk-web` проходить, `terminal-app/www` містить
`m/index.html`, `m/login.html`, `m/chart/<symbol>.html`, `_next/static/**`, маніфест.

---

### Пакет 2 — Нативний завантажник APK

**Вимоги:**

- `AssetInterceptor` за маніфестом віддає з APK: документи `/m...`, `/_next/static/**`,
  шрифти/картинки, favicon; для `/api/*` і невідомих шляхів повертає `null` → звичайна мережа.
- Правильні MIME-типи й headers (`Content-Type`, `Cache-Control`), інакше Next-бандл не запуститься.
- Невідомий UI-шлях у офлайн → локальний `offline.html` з текстом
  «Trading data is unavailable. Reconnect to continue.»; кнопка Retry.
- Апаратна Back: `WebView.goBack()` у межах застосунку, вихід — стандартний Android-вихід;
  не подвійний back у Base UI шторках.
- Зовнішні посилання — у системний браузер, не в WebView.
- Під час старту **жодного** UI-запиту до сайту (перевірити logcat/network).
- Cold start ≤ 2.5 s на тестовому пристрої/емуляторі.

**Готово, коли:** з увімкненим airplane mode APK показує локальний логін/чарт-шелон,
а з мережею — ті самі екрани й ті самі `/api` запити, що й до змін.

---

### Пакет 3 — Нативні риси застосунку

- Іконка/сплеш/status bar/haptics — вже є, перевірити після нової збірки.
- Біометричний замок (Capacitor/Android BiometricPrompt): увімкнення в `More`,
  блокування при виході з застосунку, розблокування за відбитком/PIN; **сесію й пароль не зберігаємо**.
- Офлайн-статус не ламає `useConnection`/`MobileGuard`: UI залишається читабельним,
  показується STALE/OFFLINE замість порожнього екрана.

**Готово, коли:** біометрія не блокує відновлення сесії після перезапуску;
скрін `apk-03-biometric.png` і `apk-04-offline.png`.

---

### Пакет 4 — Збірка, версія, доставка

- `terminal-app/VERSION` → `2.0.0`; `build.gradle` → `versionCode 20000` (або за формулою скрипта).
- `rebuild-apk.sh`: перед `cap sync` викликати `npm run build:apk-web`, копіювати
  зібраний `www` у стадію збірки; **прибрати примусовий `CAPACITOR_SERVER_URL` тільки якщо
  spike довів, що origin можна лишити локальним** — інакше залишити прод-оріджин.
- Перевірити badging: `aapt2 dump badging` → package `com.pft.terminal`, versionName `2.0.0`,
  minSdk 24, `INTERNET` + `VIBRATE` (+ `USE_BIOMETRIC` якщо додано).
- Артефакт: `PFT-Terminal-2.0.0.apk` у корені, плюс debug-APK для QA з явним шляхом у звіті.

**Готово, коли:** release APK підписано keystore з env, встановлюється на чистий емулятор,
не падає при першому запуску.

---

### Пакет 5 — Regression tests, QA, звіт

**Тест `scripts/terminal-autonomous-apk.test.ts` (db-free):**

- маніфест містить усі ключові маршрути `/m`, `/m/login`, `/m/chart/<symbol>`;
- `next.config.apk.ts` має `output: 'export'`;
- `generateStaticParams()` присутній у chart-роуті;
- `AssetInterceptor` не перехоплює `/api/` (source-level перевірка);
- `rebuild-apk.sh` викликає збірку вебу й не комітить keystore/APK;
- жодного нового `Access-Control-Allow-Origin` у `app/api/**`.

**QA (обов'язково):**

1. Airplane mode: холодний старт → логін-екран/офлайн-екран, без білого екрана.
2. Мережа увімкнена: логін за `Login + Server + Password`, `/m`, Quotes → Chart → Trade → History → More.
3. Чарт: вибір символу, Market/Limit, drag TP/SL, pan/zoom — уже виправлені регресії не повернулись.
4. Network log: під час UI-навігації **немає** записів HTML/JS/CSS до `pft-app-prod.vercel.app`;
   є лише `/api/...`.
5. Скріншоти `docs/design/shots/apk-01…apk-06.png`, звіт
   `docs/reports/terminal-autonomous-apk-2026-12-02.md` за шаблоном §6.

---

## §4. Що не є цією роботою

- Новий сервер/бекенд, зміна схеми БД, нові секрети, CORS.
- Зміна бізнес-логіки торгівлі, ризику, ідемпотентності.
- Google Play / AAB (прямий APK, як у D7).
- Ландшафт, графічні інструменти (окремі треки).

---

## §5. Порядок пакетів і коміти

| Пакет | Коміт | Примітка |
|---|---|---|
| 0 | `feat(apk): prove offline asset interception with same-origin API` | **blocker**; зупинись, якщо не вийшло |
| 1 | `feat(apk): export mobile UI into terminal-app/www` | |
| 2 | `feat(apk): serve bundled UI from WebView and keep API same-origin` | |
| 3 | `feat(apk): biometric lock and resilient offline states` | |
| 4 | `feat(apk): build signed 2.0.0 release APK` | |
| 5 | `feat(apk): autonomous APK regression tests and QA evidence` | потім `git push origin main` |

Якщо пуш відхилено — не force-push, доповідай.

---

## §6. Шаблон звіту

```md
# Autonomous PFT APK — <дата>

## Пакет 0 — Spike
Статус: DONE/BLOCKED · Коміт: <hash>
- Висновок: <який шлях обрано і чому>
- Докази: <logcat/network/screenshot>
- Якщо fallback: <що саме не спрацювало>

## Пакет 1 … 5
Статус · Коміт · Файли · Що зроблено · Перевірки · Відхилення

## Підсумок
- Артефакт: <шлях до APK, versionCode/versionName, aapt2>
- Мережевий лог: <підтвердження відсутності UI-запитів до сайту>
- Коміти: <список> · Push: <ok/причина>
- Ризики: …
```

---

## §7. Фінальний чеклист

- [ ] APK запускається з увімкненим airplane mode й показує локальний UI/офлайн-екран.
- [ ] У мережевому лозі старту й навігації немає HTML/JS/CSS-запитів до сайту.
- [ ] `/api` йдуть на прод із cookie, логін і торгівля не змінились.
- [ ] Апаратна Back, клавіатура, вибір символу й drag TP/SL не зламані.
- [ ] `aapt2`: `com.pft.terminal`, `2.0.0`, minSdk 24, тільки потрібні permissions.
- [ ] Жодних змін у бізнес-логіці, CORS, keystore чи APK у git.
- [ ] Усі коміти запушено, APK існує за вказаним шляхом.
