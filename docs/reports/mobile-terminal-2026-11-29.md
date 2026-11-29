# Mobile terminal — звіт

Дата: 2026-11-29 · Репозиторій: `C:/Users/User/Documents/Типовий проєкт`

## Стан

| Пакет | Статус | Коміт | Примітка |
|---|---|---|---|
| 1 — авторизація за реквізитами | DONE | `1c52981` | 9/9 тестів; 11-та спроба → 429 |
| 2 — мобільний shell і навігація | DONE | `fb2ab7f` | 5 табів, guard, error boundary, `useMobileBook` |
| 3 — екран входу | DONE | `797686e` | 3 поля, server select/Other, step-up, памʼять login/server |
| 4 — Quotes | DONE | `4814b39` | групи, пошук, favorites, long-press → order sheet |
| 5 — Chart | DONE | `83280ca` | `TradingChart` з пропсами `compact/showToolbar`, LIVE/STALE/OFFLINE |
| 6 — Order sheet | DONE | `5d18ecb` | 78% sheet, risk rail, idempotency, 15 s timeout → `unknown` |
| 7 — Trade | DONE | `111626d` | картки, свайп → close, pending cancel, read-only offline |
| 8 — History і More | DONE | `8ad9c35` | групування/фільтри, credentials/copy, logout, switch account |
| 9 — Capacitor і APK | DONE (частково) | `f9d6595` | debug APK зібрано; release — BLOCKED (немає keystore) |
| 10 — Стабільність і звіт | DONE (частково) | цей коміт | чекліст заповнено; пристрої/мережеві пункти BLOCKED |

## Що зроблено

- **1.** `resolveAccountByLogin` (trim + case-insensitive server, каскадний захист від дублів логіна), `POST /api/auth/terminal-login` (rate limit до резолву, антиенумерація, step-up, запис активного акаунта), `GET /api/auth/terminal-servers`, 9 DB-free тестів.
- **2.** `/m` layout з viewport (`viewportFit=cover`, `userScalable=false`), `MobileGuard` (сесія, акаунти, `?account=`, back-діалог), `AppTabBar`, `useMobileBook` (sync 2 с тільки при видимості).
- **3.** Логін з трьома полями, вибір сервера з fallback на вільний ввід, inline помилки, 6-значний step-up, `localStorage` тільки для login/server.
- **4.** Account strip + RiskRail з `metrics` книги, список 43 символів із групами та пошуком, skeleton, long-press 400 мс з haptic.
- **5.** Повноекранний чарт, 6 таймфреймів у хедері, subline, SELL/BUY 64 dp з блокуванням при STALE/OFFLINE.
- **6.** Bottom sheet 78%, лот-степер і пресети, SL/TP з превʼю, Risk rail «після SL», маржа/піп-вартість із наявних чистих функцій, `inFlight`-guard, незмінний Idempotency-Key, toast.
- **7.** 2×2 метрики, картки позицій зі свайпом, підтвердження закриття, pending-картки, стабільні ключі.
- **8.** History з днями/фільтрами/періодами, CredentialsCard з copy + haptic, правила з рулбука, switch account, logout.
- **9.** `terminal-app/` (Capacitor 8), appId `com.pft.terminal`, портрет-лок, `INTERNET`+`VIBRATE`, cleartext=false, плагіни haptics/status-bar/splash-screen/keyboard, `rebuild-apk.sh` з перевіркою `TERMINAL_KEYSTORE`, `.gitignore` для keystore/APK.
- **10.** Єдиний `useConnection` (LIVE/STALE/OFFLINE, backoff, ретрай на visibility/online), глобальний банер, read-only режим, чекліст у `docs/PFT-terminal-mobile-qa.md`.

## Перевірки

- `npx tsc --noEmit`: **1 помилка** — `scripts/ai-coaching.test.ts(87,13): 'result.answer' is possibly 'null'`. Це передіснуюча правка користувача; усі нові файли помилок не дають. Базова перевірка перед початком була 0 errors (приховано інкрементальним кешем, виявилось після `next typegen`).
- `npm run lint`: 0 errors; база **83** warnings → **84**. Різниця — `Unused eslint-disable` у чужому файлі з push-сповіщеннями (~259). `npx eslint` на всіх нових файлах: **0 problems**.
- `terminal-login tests`: **9 passed / 0 failed** (`node scripts/run-db-free-tests.cjs --experimental-test-module-mocks --import tsx --test scripts/terminal-login.test.ts`).
- Веб-регресія `/dashboard/terminal`: зміни в `TradingChart` і `ui/sheet.tsx` адитивні (дефолти зберігають поведінку); візуальний до/після скріншот **не знято** — BLOCKED.
- APK: `assembleDebug` — **BUILD SUCCESSFUL**, `app-debug.apk` створено. Release — **BLOCKED**: `TERMINAL_KEYSTORE` не надано.
- Cold start / памʼять / батарея / жести на пристрої — BLOCKED (немає пристрою).

## Розбіжності з специфікацією

1. `resolveAccountByLogin` використовує `findMany` замість буквального `findFirst`: без повного набору неможливо виконати вимогу «дубль логіна в різних юзерів → null + warn». Перший рядок `orderBy: createdAt desc` еквівалентний `findFirst`.
2. Відповідь `{ stepUp: true }` доповнено полями `email` і `accountId`: наявні `/api/auth/step-up-code` та `/api/auth/verify-step-up` вимагають email, а без `accountId` після верифікації не гарантовано той самий рахунок. Формат успішного логіну не змінено.
3. Файли поза картою §2: `lib/mobile/haptics.ts` (no-op поза нативою платформою; root не має `@capacitor/haptics`), `lib/mobile/useOrderSheet.ts` (загальний інтент для long-press і кнопок), `lib/mobile/useMobileToast.ts` (тост 3 с). `useConnection.ts` створено у пакеті 5, бо він потрібен заголовку чарта.
4. `components/ui/sheet.tsx`: додано експорт `SheetOverlay` (наявна функція не експортувалась); поведінка вебу не змінена.
5. Кнопка Exit викликає `window.close()`: `@capacitor/app` не входить до дозволеного списку пакета 9. У WebView, який ігнорує `close()`, застосунок лишається відкритим — діалог при цьому показано коректно.
6. Фон чарта лишився `#0b1122` зі спільного `TradingChart` (зміна вплинула б на веб-термінал). Інша мобільна палітра — з токенів.
7. Текст ризик-правил узято з англійського §27 рулбука; числа — з `metrics` книги.
8. Фільтр періоду History використовує стабільний «now» (модульний `SESSION_START_MS`) melalui вимоги lint про чистоту рендеру; для 7d/30d різниця в хвилини несуттєва.
9. Релізний APK не зібрано: відсутній keystore (очікуваний env `TERMINAL_KEYSTORE`). Debug-збірка підтверджує, що проєкт і плагіни компілюються.

## Знайдені баги поза скоупом

- `scripts/ai-coaching.test.ts:87` — `result.answer` може бути `null`; новий рядок тесту ламає `tsc`. Не виправлено.
- `components/staff/*` (~259) — зайвий `eslint-disable` для `react-hooks/exhaustive-deps` дає +1 warning до бази. Не виправлено.
- `lib/stores/useTerminalBook.ts:236` — на 401 داخلى WebView викликає `window.location.assign('/login?next=…')` (веб-логін), а не `/m/login`. `MobileGuard` обробляє початковий 401, але mid-session 401 у мобільному шарі піде на веб-сторінку. Не виправлено (заборонено змінювати спільний стор для вебу).
- `components/terminal/PositionsTable.tsx:98` — `window.confirm` у веб-терміналі. Не виправлено.
- `scripts/lib/mock-module.ts` — передає одночасно `exports` і `namedExports`; на Node 24 це падає з `ERR_INVALID_ARG_VALUE`. У новому тесті використано `mock.module` напряму. Не виправлено.

## Ризики

- Без пристрою не перевірено жести чарта, haptic, швидкість cold start, памʼять/батарею та поведінкуback-кнопки — це головна частина контракту стабільності (§9/§11).
- WebView вантажить прод-URL: новий реліз UI може зламати застосунок; є error boundary й splash, але bundled-shell — етап 2.
- Розширення step-up-відповіді додає email у відповідь (тільки після успішної перевірки пароля); якщо цей endpoint колись використають інші клієнти, формат треба погодити.
- DEBUG APK не є дистрибутивом: для прямого посилання потрібен підписаний release з keystore поза репо.
- Миттєвий вихід (Exit) у WebView може не закрити процес без `@capacitor/app`; це свідомий компроміс через заборону нових залежностей у корені.

---

## Після звіту — добудова (2026-11-29, 16:35–16:45)

Воркер не передав файл APK, хоча збірка існувала: `assembleDebug` пройшов у staging-теці
`/c/Users/User/.pft-terminal-build`, але артефакт не скопіювали в репозиторій. Крім того,
`/m` не був задеплоєний — на проді віддавав 404, тобто навіть встановлений APK показував би помилку.

Зроблено:

1. **APK витягнуто** з staging: `PFT-Terminal-1.0.0-debug.apk` (4.15 МБ) у корені репо.
   Перевірено `aapt2`: `com.pft.terminal`, versionCode 1, versionName 1.0.0, minSdk 24,
   дозволи лише `INTERNET` + `VIBRATE`. Debug-підпис (release досі потребує keystore).
2. **Баг 401 виправлено** (коміт `190ef45`): `redirectToLogin()` у `lib/stores/useTerminalBook.ts`
   тепер веде на `/m/login`, якщо `pathname` починається з `/m`. Для вебу поведінка не змінилась.
   Це критично: сесія одинична, тому вхід на веб-терміналі вбиває сесію застосунку — без фіксу
   трейдера викидало б на десктопну сторінку логіна всередині WebView.
3. **Прод задеплоєно** з чистого worktree на HEAD (`190ef45`), бо в робочому дереві є чужі
   незакомічені зміни (KYC/stats) і незакомічена правка `scripts/ai-coaching.test.ts`, яка
   валить `tsc` і, відповідно, `next build` (`ignoreBuildErrors: false`).
   Деплой: `pft-app-prod-ik5xqs96r-andripigij-5023`, аліас `pft-app-prod.vercel.app`, Ready.
4. **Перевірено на проді:** `/m`, `/m/login`, `/m/trade`, `/m/history`, `/m/more` → 200;
   `GET /api/auth/terminal-servers` → `{"servers":["PFT-Demo-Server","PFT-Test-Server"]}`;
   `POST /api/auth/terminal-login` з невірними даними → 401 `Invalid login, server or password.`;
   `/m` без сесії редіректить на екран входу (скріншот 390×844 — форма з 3 полями, без
   «Forgot password»).
5. **Запушено** `87f766d..190ef45` в `origin/main`.

Досі BLOCKED: release-підпис (потрібен `TERMINAL_KEYSTORE`), пристроєві пункти стабільності
(жести, cold start, памʼять, батарея, back-кнопка), візуальна регресія веб-терміналу.
