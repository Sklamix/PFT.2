# Звіт: нативне копіювання одноразових кодів у Gmail

Дата: 2026-12-03. Зміни зроблено локально, **на продакшн не запушено**.

## 1. Висновок research-у

### Що таке «Copy code» у Gmail

Це **вбудований детектор одноразових кодів у клієнті Gmail**, а не інтеграція з Gmail API, OAuth чи AMP for Email. У вересні 2026 Gmail почав показувати пігулку `Copy code 000000` під темою листа у списку вхідних — в застосунках **Android (2026.09.07.x) і iOS (6.0.260907)**; у вебверсії її немає ([The Verge, 21.09.2026](https://www.theverge.com/tech/998084/gmail-copy-code-shortcut-2fa), [9to5Google, 19.09.2026](https://9to5google.com/2026/09/19/gmail-copy-code/)). Тобто нативний чіп — це те, що робить Gmail self з листом, а не те, що надсилає відправник.

Google **не публікує формальної специфікації markup для OTP-листів**. Показовий випадок у самому Gmail Help Community ([thread 473760976, 20.10.2026](https://support.google.com/mail/thread/473760976?hl=en)): відправник надсилає свіжі 6-цифрові коди, SPF/DKIM/DMARC проходять, пробував multipart text/HTML, HTML-only, англійську й іспанську, код у темі — чіп не з'являється; у ChatGPT-листах у тому ж акаунті з'являється. Тред_locked_, без відповідей. Інший тред про те, як вимкнути цей чіп: [474243470](https://support.google.com/mail/thread/474243470?hl=en). Отже точні умови — пропрієтарні евристики + поетапне розгортання, **гарантувати появу чіпа неможливо**.

### Відповіді на питання

1. **Які умови потрібні, щоб Gmail показав «Copy code»?** Публічного контракту немає. Найнадійніше, що підтверджується практикою: код має бути звичайним суцільним текстом (6 цифр) і в HTML-частині, і в `text/plain`, бажано поруч зі словами `code` / `verification`, лист має проходити автентифікацію домену. Навіть при виконанні всього цього детектор може не спрацювати (див. тред вище).
2. **Чи має значення суцільний текстовий вузол vs окремі `<span>` на цифру?** Так. Детектор читає текст, а не візуальне розташування. Розбиття на `<span>`/`<td>` по одній цифрі ламає збіг; CSS `letter-spacing` на одному текстовому вузлі — безпечний і залишений.
3. **Чи має значення `text/plain` із тим самим кодом?** Так, бажано. Gmail працює з multipart-листом, і наявність того самого коду в plain-частині підвищує впізнаваність. У нас `text` уже містить `${code}` один раз, без форматування — перевірено тестом.
4. **Чи потрібні special markup (`autocomplete="one-time-code"`, `data-*`, `<code>`)?** Ні. Офіційна документація Gmail Markup ([overview](https://developers.google.com/workspace/gmail/markup/overview), [markup types](https://developers.google.com/workspace/gmail/markup/reference)) описує Schema.org-розмітку для actions/orders/highlights — типу OTP там немає. `autocomplete="one-time-code"` — це токен **форми** зі специфікації WHATWG ([autofill](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)), а не атрибут листа. У наших трьох формах введення коду він уже є.
5. **Чи можна без AMP / OAuth / Gmail API?** Так. Зміна торкається виключно HTML- і text/plain-частини листа; жодних нових integrацій, ключів чи запитів до Google не додано.

## 2. Що змінено в коді

- `lib/email/pft-email.ts`
  - додано `emailCodePlainText(code, label)` → `Your PFT verification code is 629472.`;
  - у `pftEmailShell()` після стилізованого блоку додано звичайний рядок `<p>` із суцільним кодом;
  - стилізований блок лишився незмінним: код — один текстовий вузол у `<td>` з `letter-spacing:8px`, чіп `COPY` — в окремому `<td>`;
  - `copyChip()` не змінено: `${appUrl()}/copy#c=<code>`, код лише у фрагменті, жодного `<script>`.
- `app/api/auth/email-code/route.ts`, `lib/trader/email-codes.ts` — **не змінено**; їх `text:` уже містить сирий код один раз, генерація/HMAC не чіпалась.
- `app/copy/copy-client.tsx` — **не змінено**, fallback працює як раніше.
- Форми: `app/m/login/page.tsx:185`, `components/auth/auth-portal.tsx:238`, `components/settings/security-panel.tsx:286` — перевірено, `autoComplete="one-time-code"` присутній і не дублюється; `app/login/login-form.tsx` поля коду не має.

## 3. Тести

`scripts/email-code-gmail.test.ts` (DB-free, 7 тестів) перевіряє для карток `14-code-registration`, `15-code-signin`, `16-code-verification` і STEP_UP-сценарію:

- рівно один суцільний 6-цифровий текстовий вузол;
- відсутність `<span>`/`<td>` по одній цифрі (і `${code.split(...)` у вихідному коді);
- наявність plain-речення з кодом один раз, поза стилізованим блоком;
- відсутність `<script>` / `src` / `javascript:`;
- COPY-чіп веде тільки на `${appUrl()}/copy#c=...`, код у фрагменті, не в query;
- `text/plain` в обох відправниках містить `${code}` один раз;
- однакові правила для всіх чотирьох варіантів листа.

Скрипт зареєстровано як `test:email-code-gmail` і додано до `test:unit`.

Перевірки (усі green):

| Команда | Результат |
|---|---|
| `npx tsc --noEmit` | 0 помилок |
| `npm run lint` | 0 errors (86 warnings — чужі/наявні) |
| `npm run test:email-code-gmail` | 7/7 |
| `npm run test:email-transport` | 20/20 |
| `npm run test:email-sender` | 10/10 |

## 4. Скріншоти й жива перевірка

Локальні рендери згенерованого листа (headless Chrome, 760×1100) лежать у `docs/reports/`:

- `email-code-before-local.png` — стилізований блок + COPY, без plain-рядка;
- `email-code-after-local.png` — додано рядок `Your PFT verification code is 629472.`;
- `email-code-before.html`, `email-code-after.html` — вихідні HTML для відтворення (`scripts/render-email-code-preview.ts`).

**Жива перевірка в Gmail не виконана.** Для неї потрібні явний дозвіл власника й доступ до його Gmail-акаунта, яких у завданні немає. Крім того, за даними The Verge/9to5Google нативний чіп наразі доступний лише в мобільних застосунках Gmail, не у вебверсії — тож перевірка має відбуватися саме в Gmail Android/iOS. Після надання доступу потрібно: надіслати код через існуючий flow, зробити скрін до/після, зафіксувати, чи з'явився чіп, і, якщо ні, перепробувати варіанти markup (суцільний `<code>`, додатковий plain-рядок, прибирання `<td>`).

## 5. Коміти

- `1908494` — `feat(email): make one-time codes Gmail-detectable`
- (цей звіт і скріншоти — окремий коміт нижче)

## 6. Обмеження

Не додано Gmail API, OAuth, AMP for Email чи сторонні сервіси копіювання. Код не потрапляє в логи, аналітику, URL без фрагмента чи треті запити. Генерацію та перевірку кодів не змінено.

**на продакшн не запушено, чекаю підтвердження**
