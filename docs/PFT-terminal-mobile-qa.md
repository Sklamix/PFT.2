# PFT Terminal mobile — ручний QA (етап 1)

Дата: 2026-11-29 · Збірка: `terminal-app/` (debug APK зібрано з ASCII-стейджу), прод-URL `https://pft-app-prod.vercel.app/m`.

> У поточному середовищі немає фізичного Android-пристрою, емулятора з запущеним WebView і доступу до прод-сесії трейдера.
> Пункти, що вимагають пристрою/мережі, позначені `BLOCKED` з причиною. Код матеріалізований; скріншоти/відео додаються при прогоні на пристрої.

## 1. Функціонально (§11 специфікації)

| Пункт | Очікування | Фактично | Скріншот/відео | Статус |
|---|---|---|---|---|
| Вхід за `login + server + password` | 200 + cookie + accountId; невірні дані — один текст 401 | Покрито 9 тестами (`scripts/terminal-login.test.ts`), усі green | — | PASS (API) / BLOCKED (пристрій) |
| Вхід з другим акаунтом того ж трейдера | Відкривається саме той рахунок | `lastActiveAccountId` зберігається при успішному вході та у step-up | — | BLOCKED (потрібен трейдер з 2 акаунтами) |
| Step-up код без виходу з екрана | 6 цифр → `/m` | Екран реалізовано; тест на `{stepUp:true}` green | — | BLOCKED (потрібен ризиковий IP) |
| Quotes: пошук, favorites, перехід, long-press → sheet | Миттєвий пошук, haptic, правильний символ | Реалізовано; 43 символи, групи, sticky search | — | BLOCKED (пристрій) |
| Chart: 6 TF, зум/скрол, лінії позицій, повноекранність | Чарт між хедером і кнопками | `TradingChart` переиспользовано з `compact`; TF M1…D1 | — | BLOCKED (пристрій) |
| Order sheet: SL/TP, валідація, Risk rail | Один ордер на інтент | `Idempotency-Key` на відкриття, `inFlight`-guard, 15 s timeout → `unknown` | — | BLOCKED (потрібен живий ордер) |
| Trade: закриття, скасування, P/L у реальному часі | Стабільні картки, оновлення 2 с | Реалізовано зі стабільними `key`; close/cancel в read-only при OFFLINE | — | BLOCKED (потрібна позиція) |
| History: групування за днями, фільтри | Sticky день + денний P/L | Реалізовано, дані з `history` книги | — | BLOCKED (потрібна історія) |
| More: credentials/copy, правила, logout | Буфер + haptic, вихід без сесії | Реалізовано; правила — цитати з §27 рулбука, числа з книги | — | BLOCKED (пристрій) |

## 2. Стабільність (§11)

| Пункт | Очікування | Фактично | Скріншот/відео | Статус |
|---|---|---|---|---|
| Airplane mode при відкритій позиції | Read-only + банер, без крашу | Банер `Connection lost — retrying`, кнопки ордера/закриття disabled | — | BLOCKED (пристрій/мережа) |
| Вбити застосунок у позиції | Той самий таб і рахунок | Стан таба й скрол у `sessionStorage`; акаунт у cookie + `lastActiveAccountId` | — | BLOCKED (пристрій) |
| 20 швидких тапів по Confirm | Рівно один ордер | `inFlight` ref + незмінний `Idempotency-Key` на інтент | — | BLOCKED (живий ордер) |
| Wi-Fi на 30 с → reconnect | Без перезавантаження сторінки | Backoff 1→2→4→8→15 с, ретрай на `visibilitychange`/`online` | — | BLOCKED (пристрій) |
| Back: sheet → chart → quotes → exit | Діалог на корені | `popstate` → діалог `Exit PFT Terminal?`; sheet закривається | — | BLOCKED (пристрій) |
| 30 хв на Chart: памʼять/батарея | §9.1 | Полінг паузиться при `document.hidden`; вимірювання не проводилось | — | BLOCKED (пристрій) |

## 3. Технічно

| Пункт | Очікування | Фактично | Статус |
|---|---|---|---|
| `npx tsc --noEmit` | 0 помилок | 1 помилка в **`scripts/ai-coaching.test.ts:87`** (не змінювався; `result.answer` може бути null). Усі нові файли типізовані без помилок | BLOCKED (чужий файл) |
| `npm run lint` | 0 нових попереджень | База 83 → 84 (різниця — `Unused eslint-disable` у чужому файлі про push-сповіщення). Scoped lint нових файлів: 0 | PASS (scoped) |
| `scripts/terminal-login.test.ts` | green | 12/12 passed після впровадження торгового пароля | PASS |
| Веб-регресія `/dashboard/terminal` | Ідентичний вигляд/поведінка | `TradingChart` отримав пропси з дефолтами; `sheet.tsx` — доданий експорт. Візуальний diff не знято | BLOCKED (потрібен браузер/прод-дані) |
| Debug APK | Збирається | `assembleDebug` — BUILD SUCCESSFUL, `app-debug.apk` створено | PASS |
| Release APK `PFT-Terminal-1.0.0.apk` | Підписаний, встановлюється | `TERMINAL_KEYSTORE` не надано; релізне збирання не запускалось | BLOCKED (keystore) |
| Холодний старт ≤ 2.5 с | §9.1 | Не вимірювалося без пристрою | BLOCKED |

## 4. Торговий пароль (додаток 2026-11-29)

| Пункт | Очікування | Фактично | Статус |
|---|---|---|---|
| Вхід торговим паролем | 200 + cookie + accountId | Покрито тестом `trading password signs in…` (12/12 terminal-login) | PASS (API) / BLOCKED (пристрій) |
| Вхід старим паролем акаунта | Legacy-акаунт без `TerminalCredential` → 200; акаунт із записом → 401 | Обидва випадки покриті тестами; `missing` → фолбек | PASS (API) |
| Перевипуск → старий пароль не працює | Старий 401, новий 200 | `rotateTerminalCredential` інвалідовує старий (тест rotate); endpoint/UI реалізовані | PASS (логіка) / BLOCKED (curl на проді) |
