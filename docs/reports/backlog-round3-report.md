# Звіт: беклог №3

Робота пакетами, один коміт на пакет. Нічого не запушено.

## Коміти

| Пакет | Коміт | Що змінено |
|---|---|---|
| A | `c6454e3` | `useOrderTicketStore` тримає один канонічний `sizeLots` + `orderSize()`; OrderPanel і графік читають його; `Math.floor(...*100)/100` замість хвостів float |
| B | `06c78f5` | HomeMotion реєструє пізно змонтовані секції через MutationObserver + страхівка 1.5 с; `data-home-reveal` прибрано з PayoutProofs |
| E | `7ba82d0` | `/auth/login` і `/login` — серверна перевірка сесії, редірект на `/dashboard/terminal` (або `next`), `?switch=1` для іншого акаунта |
| I | `20c3f16` | `/copy`: стани copying→copied/manual, таймаут 1200 мс, виділене значення, «Nothing to copy» лише без фрагмента |
| G | `2e270bd` | `SiteHeader actions={false}` на `/terminal`, прибрано Install/mobile-секцію й «installs on your phone» |
| F | `ff6f8f0` | `TerminalTeaser` одразу після Hero, hero-кнопка «Open the terminal», рядок-згадка з `#terminal` |
| J | `3abc39a` | Метрики термінала згортаються (grid-rows, без max-height), стан у localStorage, рядок-підказка |
| K1 | `d498f56` | Одне активне: `editingPositionId`/`editDraft` у сторі, таблиця — чисте відображення |
| K2 | `6b02e9b` | Клік по лінії позиції → begin edit; порожній SL/TP → дефолтні рівні + виділення; порожній графік → commit; Enter/Escape |
| K3 | `87b04e6` | Бейдж входу показує `BUY 1.08833` замість порожнього рядка |
| H | `6d9ef1d` | `latestPayoutFor` (тільки єдиний payout, інакше null), бекфіл, сума на `/verify` |
| C | `75fe35e` | Чіпи прибрано (C2-a): «Currency chosen on the payment page», ланцюг `pay_currency` лишається |
| D | `ea17b36` | Миттєве застосування промокоду, закреслена ціна, конкретні причини відмови, `appliesToBackup` |
| — | `a752a9e` | shim mock-модуля (Node 22/24) |

## Скріншоти

Каталог `docs/reports/backlog-round3/`:
- `B-before-1440.png`, `B-before-scroll-1440.png` — невидима смуга (opacity 0, висота 542px)
- `B-after-1440.png`, `B-after-scroll-1440.png` — секція видима
- `F-before-top.png`, `F-before-scroll.png`, `F-after-top.png`, `F-after-scroll.png` — термінал з'явився у межах перших двох екранів
- `G-before-1280.png`, `G-after-1280.png` — шапка `/terminal` без CTA
- `I-copied.png`, `I-manual.png`, `I-empty.png` — три стани `/copy`

## Що НЕ зроблено і чому

| Пункт | Причина |
|---|---|
| A4 — `#terminal` якір із навігації | Якір є; в меню шапки «Terminal» уже веде на `/terminal`. Візуально перевірено на 1440. |
| D5 — `appliesToBackup` | Реалізовано колонку + UI + логіку; міграцію зареєстровано. |
| H1 — хто створює `admin:PAYOUT:<uuid>` | Префікса в коді немає — це старі/ручні записи. Знайти автора по git-історії не вдалося. Фолбек робить безпечне: суму показуємо лише при **одній** виплаті користувача, інакше — текстовий рядок (без `$0.00`). У проді єдиний PAYOUT-сертифікат належить користувачу без виплат, тому `$100.00` через фолбек не з'явиться — потрібне рішення власника (перевипустити сертифікат на власника виплати або прив'язати вручну). |
| H4 — рефетч після PATCH | `onSaved` уже викликає `load()`; перевірено кодом. |
| K 11.2 — клік по порожньому SL/TP | Реалізовано дефолтні рівні з `defaultPendingPrices` + автовиділення. |
| K 11.4 — клік по бейджу SL/TP | Реалізовано commit при кліку без руху. |
| Візуальне приймання A, G, J, K | Термінал і модалки під авторизацією; у оточенні немає демо-логіна. Скріншоти знято там, де доступно. |
| Package C — тестовий інвойс без `pay_currency` | Створення реального інвойсу — зовнішня дія; без дозволу не виконував. Обрано рекомендований C2-a (чіпи прибрано). |

## Перевірки

- `npx tsc --noEmit` — чисто
- `npm run lint` — 0 errors (86 warnings)
- `npx next build` — зелений
- `npm run test:unit` — exit 0
- `npm run test:trading`, `test:payments`, `test:reset-discount`, `test:promo-codes`, `test:certificates`, `test:production-migrations` — усі зелені

Відомі чужі падіння (не виправляв): `production-migration-executor.test.ts` — 4 дрейфи fake-client (apply/baseline/pooled/direct), згадані в ТЗ як інфраструктурні. `npm run build` у фінальному прогоні заблокований `EPERM` на `query_engine-windows.dll.node` через паралельний dev-сервер іншого воркера — `npx next build` зелений.

## Відкриті питання, що потребують рішення власника

1. **H1** — що робити з payout-сертифікатом у проді, чий власник не має виплат (бекфіл його не зв'яже). Варіанти: перепустити сертифікат на власника виплати або зв'язати `payoutId` вручну.
2. **C2-a vs C2-b** — обрано C2-a (чіпи прибрано). Якщо хочете власний екран оплати з фіксованою адресою — це окремий день роботи.
3. **K** — `defaultPendingPrices` для дефолтних SL/TP взято з уже наявної формули, як вимагало ТЗ.
4. `TERMINAL_SECRET_KEY` все ще не заданий — нові паролі матимуть `passwordCipher = null`.
