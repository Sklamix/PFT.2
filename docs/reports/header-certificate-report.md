# Звіт: сертифікати в новій вкладці + CTA у хедері

Дата: 2026-12-04. Зміни зроблено локально.

## 1. Сертифікати відкриваються в новій вкладці

У `components/payout-proofs.tsx` усі три публічні `/verify/…` ланки отримали `target="_blank"` і `rel="noopener noreferrer"`:

1. текстова ланка `Verify` у картці виплати (`proof_verify_click` збережено);
2. `Verify certificate` у картці сертифіката (`proof_verify_click` збережено);
3. декоративне посилання навколо зображення (`tabIndex={-1}`, `aria-hidden="true"` не змінено, `aria-label` не додано).

Перші дві ланки отримали `aria-label="Verify certificate (opens in a new tab)"`. Аудит показав, що інших публічних `/verify/`-ланок на головній/лендінгу немає (`app/page.tsx`, `components/hero.tsx`, `components/site-header.tsx`, `components/site-footer.tsx`) — внутрішні ланки дашборду не чіпав.

## 2. Десктопний CTA з'являється тільки після зникнення герой-кнопки

У `components/site-header.tsx`:

- додано стан `heroCtaVisible`; наявний `IntersectionObserver` на `[data-hero-cta]` тепер оновлює і його, і `showStickyCta` — **другий observer не створювався**;
- мобільна логіка не змінена: `window.scrollY > 120 && !ctaVisible`, плаваюча кнопка `$10k · $43 — Start` лишилась без змін;
- десктопна кнопка лишається в DOM, але керується `heroCtaVisible`: `pointer-events-none translate-y-1 opacity-0` / `translate-y-0 opacity-100`, `aria-hidden`, `tabIndex={-1}`, `transition-all duration-300 motion-reduce:transition-none`;
- додано `trackEvent('sticky_cta_click')` (герой-кнопка й далі використовує `hero_cta_click`).

Візуальна перевірка: на верху видно тільки кнопку в герої; після скролу, коли `[data-hero-cta]` виходить за межі екрана, хедер-кнопка плавно з'являється; при скролі назад зникає.

## 3. Тести

Новий DB-free тест `scripts/header-certificate.test.ts` (4 тести) перевіряє:

- `target="_blank"` + `rel="noopener noreferrer"` на всіх трьох `/verify/`-ланках і відсутність таких ланок в інших файлах лендінгу;
- збереження `proof_verify_click`, `tabIndex={-1}`/`aria-hidden` на декоративній ланці й нових `aria-label` на текстових;
- наявність `data-hero-cta`, **`рівно одного** `new IntersectionObserver` у хедері, спостереження за `[data-hero-cta]`;
- дзеркалювання `heroCtaVisible` десктопною кнопкою, незмінну мобільну логіку, `motion-reduce:transition-none`.

Скрипт `test:header-certificate` додано в `package.json` і до `test:unit`.

| Команда | Результат |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npx eslint components/payout-proofs.tsx components/site-header.tsx scripts/header-certificate.test.ts` | 0 errors (1 warning `react-hooks/set-state-in-effect` — такий самий підхід уже є в проєкті) |
| `npm run test:header-certificate` | 4/4 |
| `npm run lint` | 1 error у **чужому** `scripts/build-apk-web.cjs` (`no-useless-assignment`, рядок 163); наші файли чисті |
| `npm run test:unit` | ланцюг зупинився на **чужому** `scripts/prisma-proxy-195.test.ts` (2 падіння: `mock.module` з одночасними `exports`/`namedExports` та `$transaction` у фейку); наш тест перед цим не виконується, але окремо проходить |

## 4. Скріншоти

Каталог `docs/reports/`, 1440×900 і 390×844:

- `header-cert-before-desktop-top.png`, `header-cert-after-desktop-top.png` — подвійний CTA зник на верху;
- `header-cert-before-desktop-scrolled.png`, `header-cert-after-desktop-scrolled.png` — хедер-кнопка з'являється після скролу;
- `header-cert-before-mobile-top.png`, `header-cert-after-mobile-top.png`, `header-cert-before-mobile-scrolled.png`, `header-cert-after-mobile-scrolled.png` — мобільна поведінка не змінилась;
- `header-cert-verify-new-tab.png` — сторінка `/verify/PFT-AX2BKMAFRL` у новій вкладці (знято з публічного прода, бо локальна БД не має сертифікатів).

## 5. Коміти

- `375d2a4` — `fix(proofs): open certificates in a new tab`
- наступний коміт — `fix(header): reveal challenge CTA only after the hero CTA leaves the viewport`

## 6. Обмеження

Маршрут `/verify/<id>`, генерація сертифікатів і аналітика не змінені. Нових залежностей немає. Uncommitted зміни інших агентів у `components/site-header.tsx` (проп `terminal`) не увійшли до першого коміту — до другого коміту увійшли тільки наші хуки.

**на продакшн не запушено, чекаю підтвердження**
