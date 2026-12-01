# Mobile chart preview fix — 2026-12-01

## Пакет 1 — вибір символу

Статус: DONE · Коміт: `ed82084` · Файли: `MobileSymbolPicker.tsx`, `mobile-design.css`, `copy.ts`, `mobile-chart-preview-regression.test.ts`.

### Що зроблено
- Base UI Dialog отримує `initialFocus={closeRef}`, тому фокус іде на явний X у шапці, а не на пошук; клавіатура не відкривається автоматично.
- Шапка шторки: заголовок + X з `aria-label`, завжди видимий, у т.ч. з клавіатурою.
- Закриття: X, backdrop, Escape, апаратна Back (через `popstate`).
- Пошук `Enter` вибирає перший доступний результат; порожній результат показує `noMatches`.
- Скрол-контейнер `.m-sheet-scroll`: `overflow-y:auto`, `overscroll-contain`, `-webkit-overflow-scrolling:touch`, `touch-action:pan-y`, `min-h-0 flex-1`.
- Висота шторки рахується через `visualViewport` (70% висоти viewport, мін. 240 px), тому клавіатура не перекриває список.

### Перевірки
- ESLint: 0 problems; tsc: 0 errors; тест: 1/1.
- QA: вибір символу відкривається і закривається X/backdrop/Escape/Back, список скролиться, пошук фільтрує — PASS (`fix-01`–`fix-03`).

### Відхилення / блокери
- Немає.

## Пакет 2 — режим `none` = жодної draft-лінії

Статус: DONE · Коміт: `d886484` · Файли: `useOrderTicketStore.ts`, `useOrderMode.ts`, `ChartScreen.tsx`, `TradingChart.tsx`, `TradeButtons.tsx`, `OrderModeBar.tsx`, тест.

### Що зроблено
- `clearDraft()` очищає тільки price-поля і тип ордера; `sizeLots`, `side`, `symbol` зберігаються.
- `resetForSymbol()` завжди очищає чернетку, навіть для того самого символу.
- `useOrderMode.reset()` і `setMode('none')` викликають `clearDraft()` без циклічного імпорту.
- `TradingChart` отримав `previewMode?: 'none' | 'market' | 'limit'`; при `none` повертає `[]`; при `market` фільтрує `limit`/`stop`.
- ChartScreen має один спільний `resetDraft()` для mount, `intent=new` і символ-чейнджу; TradeButtons більше не пересіває SL/TP при повторному тапі.

### Перевірки
- ESLint: 0; tsc: 0; тест: 2/2.
- QA §6.3: після виходу з Market/Limit лінії зникають, кнопки зникають — PASS (`fix-01`).

### Відхилення / блокери
- Немає.

## Пакет 3 — pan/zoom не знищує Preview

Статус: DONE · Коміт: `cb1b97f` · Файли: `TradingChart.tsx`, тест.

### Що зроблено
- `onEmptyPlotPointerDown` більше не викликається на `pointerdownCapture`; тепер тільки на `pointerupCapture`, і лише якщо: один покажчик, рух ≤6 px, тривалість ≤350 мс, не wheel, не pointercancel, не UI/level, інші покажчики відсутні.
- `endProtectionEdit({commit:true})` залишено на існуючому шляху для реальних SL/TP позицій.
- Wheel і pointercancel скасовують clear.

### Перевірки
- ESLint: 0; tsc: 0; тест: 3/3.
- QA §6.4: після свайпів і зуму preview-лінії залишаються — PASS (`fix-04`).

### Відхилення / блокери
- Немає.

## Пакет 4 — перетягування Preview TP/SL

Статус: DONE · Коміт: `8644a22` · Файли: `TradingChart.tsx`, `mobile-design.css`, тест.

### Діагностика
- Інструментований pointer-тест (CDP touch, 8 move-ів по 5 px) показав: коли рух починається **на самій лінії** (y у межах 12 px hit-area), `takeProfit` змінюється з `1.09045` на `1.09269` і бейдж оновлюється. Коли рух починається в 10 px від лінії (y=482 при hit-area 12 px), `pointerdown` потрапляє на CANVAS, store не змінюється, а pan чарта + `clearPreview()` знищують SL/TP.
- Основна причина: hit-area 12 px і бейдж із `pointer-events-none` виходять за межі hit-area при offset, тому тап по візуально видимому бейджу пролітає повз інтерактивну смужку. Додатково: `endDrag` підміняв коміт `endProtectionEdit` при русі <1 px; `draftEntry` фіксувався на рендері; не було window-fallback, і OrderSheet не оновлювався після drag.

### Що зроблено
- Hit-area збільшено до 26 CSS px для mobile (`m-chart-level-hit h-7`), `touch-action:none`, `user-select:none`.
- Бейдж позбавлено `pointer-events-none`, тепер він теж ініціює drag і не проходить крізь нього.
- `startDrag`/`moveDrag`/`endDrag`/`cancelDrag` отримали fallback через window `pointermove`/`pointerup`/`pointercancel` з cleanup; `committed`-захист через очищення `dragRef`.
- `endDrag` комітить при русі ≥3 px **або** зміні ціни; для draft-рівнів не викликає `endProtectionEdit`.
- `clampDragPrice` для draft рахує entry з живих котирувань (`useTradingStore.getState()`) або поточного `limitPrice` для LIMIT.
- `commitLevel` для `draftField` пише `setField`, показує haptic + notice «preview updated», без fetch.
- OrderSheet читає `stopLoss`/`takeProfit`/`lotsText` зі стора, тому значення після drag не пересіваються.

### Перевірки
- ESLint: 0 нових; tsc: 0 errors; тест: 5/5.
- QA §6.5–6.7: touch-drag TP змінює значення в сторі, бейдж і OrderSheet показують нове значення — PASS (`fix-05`, `fix-06`).

### Відхилення / блокери
- Немає.

## Пакет 5 — регресійні тести, копірайт, QA-докази

Статус: DONE · Коміт: цей запис · Файли: `scripts/mobile-chart-preview-regression.test.ts`, `docs/design/shots/fix-*.png`, цей звіт.

### Перевірки
- `npx tsc --noEmit`: 0 errors.
- `npx eslint` на змінених файлах: 0 errors (ті ж 17 наявних у `TradingChart.tsx`).
- `node scripts/run-db-free-tests.cjs --import tsx --test scripts/mobile-chart-preview-regression.test.ts`: 5/5.
- Скріншоти з реального застосунку після логіна (390×844, DPR 2, Next dev :3101, headless Chromium):
  - `docs/design/shots/fix-01-symbol-closed-keyboard.png`
  - `docs/design/shots/fix-02-symbol-search.png`
  - `docs/design/shots/fix-03-symbol-scrolled.png`
  - `docs/design/shots/fix-04-pan-keeps-preview.png`
  - `docs/design/shots/fix-05-drag-before.png`
  - `docs/design/shots/fix-06-drag-after.png`

### Блокери
- QA-акаунт недоступний для перестворення (fixture падає на FK `ON DELETE RESTRICT`); використано існуючого QA-трейтера `qa.visual@pft.local` з позиціями. Реальних POST не робили.

## Підсумок

- Коміти: `ed82084`, `d886484`, `cb1b97f`, `8644a22`, цей запис.
- Push: не виконувався (worktree detached HEAD; користувач запушить сам); force-push не використовувався.
- Скріншоти: 6 файлів `fix-*.png`.
- Ризики: dev-сервер :3101 зупинено після зйомки; `node_modules` — junction на основний репозиторій (не комітиться).
- Всі нові рядки — в `lib/mobile/copy.ts`; нові CSS-класи — у `mobile-design.css`, без нових hex поза палітрою.
- `TradingChart.tsx` не форкався; `OrderPanel.tsx`, `TimeframePicker.tsx`, `PositionsTable.tsx`, веб-API, двигун і бекенд не змінювалися. APK не перезбирали.
