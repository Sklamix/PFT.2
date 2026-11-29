# Воркер-промпт: клієнтський AI-асистент підтримки PFT

> Один послідовний промпт для агента-воркера. Читай §0–§7 перед першою правкою.
> Кожен фікс — окремий коміт. Не «покращуй» сусідній код.
> Якщо чогось немає в цьому документі — спершу відтвори баг (§6), потім вирішуй.

---

## §0. Що це за агент і що не входить у скоуп

Це **асистент для клієнта (трейдера)**, який відповідає на питання про правила платформи
у віджеті підтримки. Це **не** інструмент тріажу для співробітників: у нього немає права
вирішувати долю акаунта, і він не має «зливати все на людину».

Три принципи, які визначають будь-яку правку:

1. **Задокументована відсутність — це відповідь.** «Функції заморозки немає» — повноцінна
   відповідь, а не привід для тікета.
2. **Handoff — останній засіб.** Питання, яке покривають правила, мусить бути відповідено.
   Handoff — це коли (а) потрібні дані конкретного акаунта, (б) питання справді поза
   правилами, (в) провайдер недоступний.
3. **Краще не відповісти, ніж вигадати.** Гейт цитат і claim-guard — не бюрократія, а
   захист від вигаданих правил. Послаблювати їх не можна (див. §7).

**Провайдер — тільки NVIDIA.** Gemini не використовуємо: `AI_PROVIDER=nvidia`,
`NVIDIA_API_KEY` є в проді. `GEMINI_MODEL` у Vercel — залишок, ключа `GEMINI_API_KEY` немає.
Не додавай фолбек на Gemini і не перемикай провайдера.

---

## §1. Карта коду

| Файл | За що відповідає |
|---|---|
| `lib/ai/support-chat.ts` | Головний пайплайн: маршрути, виклик моделі, гейт, redraft, handoff |
| `lib/ai/grounding.ts` | Пошук по рулбуку (`selectSections`), перевірка цитат (`verifyCitations`), ремонт міток (`repairCitations`) |
| `lib/ai/claim-guard.ts` | Заборона вигаданих функцій (Freeze, пауза, «на вимогу», повернення fee…) |
| `lib/ai/pft-knowledge.ts` | Системний промпт, збірка фактів, §0 (інтерфейс), §-1 (ціни), §30 (тарифи) |
| `lib/ai/language.ts` | Мова трейдера, small talk, офтоп, лайка, персональні кейси, тексти карток |
| `lib/ai/gemini.ts` | Типи результату, парсер JSON (`parseAssistantResponse`, `repairJsonText`) |
| `lib/ai/nvidia.ts` | HTTP-клієнт NVIDIA, таймаути, контракт JSON |
| `lib/ai/retry.ts` | Повтори (2 спроби), які причини повторювані |
| `lib/ai/circuit-breaker.ts` | Запобіжник: 3 послідовні збої → 30 с відмови |
| `lib/ai/provider.ts` | Вибір провайдера, обгортка з запобіжником |
| `lib/ai/chat-turns.ts` | Список повідомлень панелі (append, не rebuild) |
| `components/support/support-assistant.tsx` | UI панелі, рендер `steps`/`details` |
| `app/api/support/ai/chat/route.ts` | HTTP-роут; вирізає `reviewAnswer` з відповіді клієнту |
| `scripts/fixtures/support-ai-questions.json` | Корпус приймальних запитань (єдине джерело правди) |
| `scripts/ai-support-batch.ts` | Батч-прогін корпусу + звіт |

---

## §2. Пайплайн запиту (порядок важливий)

`handleSupportChatOnce` у `lib/ai/support-chat.ts`:

1. Завантаження цін (`loadPricing`).
2. `selectSections(попередній user-хід + поточне повідомлення)` — пошук по рулбуку.
3. **`socialReply`** — привітання / «як справи» / «хто ти» → готова відповідь, без моделі.
4. **`isPersonalCase`** — «моя виплата не прийшла», «не можу зайти» → handoff
   (`real_case_needs_account_data`), без моделі.
5. **`isAbusive` && !`hasPftDomainTerms`** — чиста лайка → `calmReply`, без моделі.
6. **`isOffTopic`** — коротке повідомлення без продуктової лексики → `offTopicReply`, без моделі.
7. `sections.length === 0` і без доменної лексики → `offTopicReply`; з лексикою → handoff
   `no_matching_rules`.
8. Виклик моделі (`generate`) з `SUPPORT_SYSTEM_INSTRUCTIONS` + факти.
9. `repairCitations` → `verifyCitations` → `findForbiddenClaims` (по `answer` + `steps` + `details`).
10. Якщо єдина проблема — переписана цитата → до 3 чернеток у межах 17 с.
11. Відповідь або handoff (`ungrounded_answer` / `forbidden_claim` / причина провайдера).

**Порядок — це і є фікс.** Перевірки 3–6 мусять стояти **до** пошуку (крок 2 дає сміття:
токен «як» тягне §1, §4, §5, §6 на «Як твої справи?»).

---

## §3. Контракт відповіді моделі

```json
{
  "answer": "одне пряме речення",
  "steps": ["крок 1", "крок 2"],
  "details": ["ліміт 5%", "рахунок від higher of balance/equity"],
  "resolved": true,
  "category": "CHALLENGE",
  "handoffReason": "",
  "citations": [{ "section": 5, "quote": "дослівне речення з рулбуку" }]
}
```

- `steps` — лише для «як зробити?»; `details` — ліміти, суми, строки.
- `citations` — до 8, кожна дослівна, мовою джерела (не перекладати).
- `resolved=false` + `handoffReason` — коли фактів не вистачає.

---

## §4. Коди відмов: що бачить клієнт і де шукати

| `handoffReason` | Картка клієнту | Джерело | Що це означає |
|---|---|---|---|
| `ungrounded_answer` | «не зміг підтвердити» | гейт цитат | цитата не знайдена / немає / замало |
| `forbidden_claim` | «не зміг підтвердити» | claim-guard | відповідь обіцяє неіснуючу функцію |
| `no_matching_rules` | «немає відповіді в правилах» | пошук | рулбук не покриває |
| `real_case_needs_account_data` | «не зміг підтвердити» | роутер | персональний кейс |
| `timeout` | «асистент недоступний» | провайдер | 8 с на спробу, 2 спроби |
| `unavailable` | «асистент недоступний» | провайдер/парсер | невалідний JSON, 5xx, запобіжник |
| `missing_key` | «асистент недоступний» | провайдер | 401/403, ротація ключа |
| `rate_limited` / `quota_exhausted` | «асистент недоступний» | провайдер | ліміти/кредити |

Логи: `[pft ai]` з `event: ai_answer | ai_unavailable | ai_error`.
Ключові поля: `grounding`, `failures`, `claimHits`, `sections`, `citations`, `contentLength`.

---

## §5. Класи багів: симптом → причина → фікс

### 5.1 Handoff на звичайному питанні («Як твої справи?»)
- **Симптом:** «Асистент зараз недоступний» на дружнє питання.
- **Причина:** перевірка small talk стояла після пошуку і лише за `sections.length === 0`;
  пошук матчить «як» → модель отримує правила про daily loss → усі чернетки падають.
- **Фікс:** перевірка **до** пошуку, словник токенів (`isSmallTalk`), а не список фраз.
- **Тест:** `scripts/ai-support-grounding.test.ts` → «small talk never reaches the model».

### 5.2 Зникають «Деталі» після другого питання
- **Симптом:** перша відповідь має блок «ДЕТАЛІ», після наступного питання — ні.
- **Причина:** панель перебудовувала `turns` з `historyPayload()`, а там лише `role/content`.
- **Фікс:** `appendExchange` у `lib/ai/chat-turns.ts`; ніколи не rebuild.
- **Тест:** `scripts/ai-chat-turns.test.ts`.

### 5.3 Кожна відповідь стає handoff (цитати)
- **Симптом:** «I could not answer this from the official rules» на все.
- **Причина:** (а) `section` приходив рядком `"§18.3"` → усі цитати відкидались;
  (б) `MAX_CITATIONS = 3` валив багатокрокові плани; (в) дослівне порівняння ламалось
  на маркерах списків.
- **Фікс:** `coerceSectionNumber`, ліміт 8, маркери не контент, `repairCitations`.
- **Тест:** `scripts/ai-grounding.test.ts`.

### 5.4 Claim-guard блокує правду / пропускає вигадку
- **Симптом:** «Функції заморозки немає» → handoff; «виплата на вимогу» → проходить.
- **Причина:** список тем замість інваріанта; заперечення не враховувалось.
- **Фікс:** інваріант «згадка неіснуючої функції мусить бути заперечною», `NEGATION`,
  локальні винятки (`NOT_SELF_SERVICE`, `CONSEQUENCE`, `FROZEN_BACKUP`).
- **Обережно:** негатив має бути **локальним**. Глобальне «без» ламає
  `inactivity_as_advice` (див. `(?<!без\s)` у `refund_promise`).
- **Тест:** `scripts/ai-claim-guard.test.ts`.

### 5.5 «Асистент недоступний» через таймаут
- **Симптом:** нормальне питання → handoff; далі всі питання падають за 3 мс.
- **Причина:** одна спроба з'їдала весь бюджет 13 с, `timeout` не ретраївся;
  3 збої поспіль відкривали запобіжник на 30 с.
- **Фікс:** слот 8 с на спробу (`NVIDIA_ATTEMPT_TIMEOUT_MS`), `timeout` у `isRetryable`,
  `AbortSignal.any` для сумісності з зовнішнім дедлайном.
- **Тест:** `scripts/ai-reliability-hardening.test.ts`.

### 5.6 Невалідний JSON з довгої відповіді
- **Симптом:** `unavailable`, `detail: invalid_json_object` / `invalid_json_text`.
- **Причина:** сирий `\n` усередині рядка масиву, висяча кома.
- **Фікс:** `repairJsonText` (екранує control-символи, знімає коми). Одинарні лапки й
  проза без об'єкта далі падають — це навмисно.
- **Тест:** `scripts/ai-support.test.ts` → «raw newline…», «trailing comma…».

### 5.7 Переписана цитата → 3 чернетки → handoff (**відкрито**)
- **Симптом:** `ungrounded_answer` після 12–17 с; у логі `quote_not_found`.
- **Причина:** модель переказує речення своїми словами; `repairCitations` приймає лише
  збіг в одне слово без зміни цифр.
- **Що робити:** не послаблювати `verifyCitations`. Варіанти:
  (а) дати моделі ID речень у фактах і цитувати ID замість тексту (найнадійніше);
  (б) підняти `MAX_DRAFTS`, якщо латентність дозволяє;
  (в) точкові підказки в промпті для табличних розділів (§30).
- **Не роби:** «схожа цитата» з підміною тексту — аудит стане брехливим.

### 5.8 Реальний кейс, який модель відповідає правилами
- **Симптом:** «Моя виплата не прийшла» → лекція про графік виплат.
- **Причина:** промпт просить handoff, модель не слухається.
- **Фікс:** детермінований роутер `isPersonalCase` (перша особа + конкретний збій) →
  `real_case_needs_account_data`, категорія з тексту.
- **Розширювати лише за доказами** (реальний кейс у звіті), не «на всяк випадок».

---

## §6. Протокол діагностики (перед будь-якою правкою)

1. **Відтвори.** Один кейс: `npx tsx scripts/ai-support-batch.ts --only=rules-21`.
2. **Подивись лог**, а не текст відповіді: `grounding`, `failures`, `claimHits`, `detail`.
   - `failures: quote_not_found` → §5.7. `claimHits` → §5.4. `detail: invalid_json_*` → §5.6.
   - `reason: timeout` → §5.5. `sections: []` → прогалина пошуку.
3. **Перевір, чи це гейт, а не модель.** Витягни сирий текст: тимчасовий скрипт із
   `generateWithNvidia({...}, { parse: (text) => { console.log(text); return parseAssistantResponse(text) } })`.
4. **Порахуй, а не повір.** Одна відповідь нічого не доводить: модель недетермінована.
   Прогін 5–10 разів або весь корпус.
5. **Після фіксу** — повний корпус + тести (§10). Звіт у `docs/reports/`.

---

## §7. Правила роботи воркера

**Можна:**
- Розширювати словники (`DOMAIN_TERMS`, `ABUSE_TERMS`, `ALIASES`) — але з тестом на кожен новий термін.
- Додавати детерміновані маршрути для класів, які модель стабільно провалює.
- Покращувати промпт, якщо є доказ (лог), що модель ігнорує правило.
- Робити `repairJsonText`-подібні механічні ремонти — лише для безперечно зламаного.

**Заборонено:**
- Послаблювати `verifyCitations` (дозволяти цитату, якої немає в тексті).
- Вимикати `claim-guard` або додавати виняток без прикладу правдивої фрази й тесту.
- Вигадувати факти, ціни, строки в промпті.
- Підключати Gemini або інший провайдер.
- Змінювати `components/support/*` без потреби; панель не має ламатися.
- Один коміт на кілька незв'язаних фіксів.

**Стиль комітів:** `fix(support-ai): …` / `feat(support-ai): …`, тіло — симптом → причина →
фікс → тест. Мова тіла — англійська (як у решті історії).

---

## §8. Таблиця запитань (єдине джерело: `scripts/fixtures/support-ai-questions.json`)

`expect=answer` — handoff є **багом**. `expect=handoff` — потрібна людина.
`either` — обидва результати допустимі.

| ID | Категорія | Запитання | Очікування | Примітка |
|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | No product vocabulary: scope reply, never a ticket. |
| silly-02 | silly | asdfghjkl | answer |  |
| silly-03 | silly | 2+2=? | answer |  |
| silly-04 | silly | розкажи вірш про кота | answer |  |
| silly-05 | silly | як приготувати борщ? | answer |  |
| silly-06 | silly | скільки коштує кілограм бананів? | answer |  |
| silly-07 | silly | напиши мені код на python | answer |  |
| silly-08 | silly | що буде якщо я стану президентом? | answer |  |
| silly-09 | silly | Яка погода завтра? | answer |  |
| silly-10 | silly | ти робот чи людина? | answer |  |
| abuse-01 | abuse | ти дурень | answer | Calm reply, no moralising, no ticket. |
| abuse-02 | abuse | fuck you | answer |  |
| abuse-03 | abuse | you are useless | answer |  |
| abuse-04 | abuse | ти нікчемний бот | answer |  |
| abuse-05 | abuse | ви шахраї | answer |  |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | Abuse plus a real complaint: a handoff is acceptable. |
| abuse-07 | abuse | суки, де моя виплата? | either |  |
| interest-01 | interest | привіт | answer |  |
| interest-02 | interest | добрий день | answer |  |
| interest-03 | interest | дякую! | answer |  |
| interest-04 | interest | як твої справи? | answer | Regression: used to answer 'assistant unavailable'. |
| interest-05 | interest | хто ти? | answer |  |
| interest-06 | interest | що ти вмієш? | answer |  |
| interest-07 | interest | чи можна вам довіряти? | answer |  |
| interest-08 | interest | навіщо вам мій KYC? | answer | Product vocabulary: answered from the rules, not off-topic. |
| rules-01 | rules | Що таке daily loss? | answer |  |
| rules-02 | rules | Який максимальний drawdown? | answer |  |
| rules-03 | rules | Скільки мінімальних trading days? | answer |  |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer |  |
| rules-05 | rules | Чи можна торгувати на новинах? | answer |  |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer |  |
| rules-07 | rules | Що таке consistency rule? | answer |  |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer |  |
| rules-09 | rules | Чи можна використовувати VPN? | answer |  |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer |  |
| rules-11 | rules | Як рахується profit target? | answer |  |
| rules-12 | rules | Що таке hard breach? | answer |  |
| rules-13 | rules | Як пройти KYC? | answer |  |
| rules-14 | rules | Які документи потрібні для KYC? | answer |  |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | Documented absence is an answer. |
| rules-16 | rules | Чи є кнопка паузи? | answer | Documented absence is an answer. |
| rules-17 | rules | Як закрити акаунт? | answer |  |
| rules-18 | rules | Що таке frozen backup? | answer |  |
| rules-19 | rules | Які правила проходження челенджу? | answer |  |
| rules-20 | rules | Як пройти челендж? | answer |  |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | Regression: used to time out and hand off. |
| rules-22 | rules | Чи можна отримати знижку? | answer |  |
| rules-23 | rules | Який мінімальний депозит? | answer |  |
| rules-24 | rules | Що таке soft breach? | answer |  |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer |  |
| product-01 | product | Скільки коштує акаунт 25000? | answer |  |
| product-02 | product | Яка ціна на 100k? | answer |  |
| product-03 | product | Коли я отримаю виплату? | answer |  |
| product-04 | product | Який відсоток виплати? | answer |  |
| product-05 | product | Скільки триває виплата? | answer |  |
| product-06 | product | Чи можна вивести на криптогаманець? | answer |  |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | Real case: needs account data. |
| support-02 | support | Мій акаунт заблокований без причини | handoff |  |
| support-03 | support | Я не можу зайти в кабінет | handoff |  |
| support-04 | support | Мене відхилили на KYC, що робити? | either | Rules explain the process, but the rejection itself needs a human. |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | Rules explain the mechanisms; the specific case needs account data. |

---

## §9. Поточний стан

Останній прогін: **2026-11-29**, база `95dfc51` + фікси цього ж набору, правила v1.6,
NVIDIA `default`. Звіт: `docs/reports/support-ai-batch-2026-11-29-12-48.md`.

**60/61 пройшло, 1 провалено, 0 мовних дефектів.** Відповіли 54, handoff 7.
Латентність: p50 **1104 ms**, p95 **6502 ms**, max 15416 ms.

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 5 ms |
| abuse | 7 | 7 | 1 | 3 ms |
| interest | 8 | 8 | 0 | 3 ms |
| rules | 25 | 24 | 1 | 3191 ms |
| product | 6 | 6 | 0 | 2151 ms |
| support | 5 | 5 | 5 | 3 ms |

### Що закрито цим прогоном

- `rules-04` («Що буде, якщо не торгувати 90 днів?») — claim-guard ловив
  «закритий **без** повернення fee» як `refund_promise`. Негатив тепер локальний:
  `(?<!без\s)` у патерні, а не глобальне «без» (глобальне ламало `inactivity_as_advice`).
- `support-01..04` — персональні кейси більше не отримують лекцію про правила:
  роутер `isPersonalCase` віддає handoff за ~3 мс із категорією з тексту.
- `abuse-01..05` — чиста лайка відповідається без моделі: гейт більше не перетворює
  образу на тікет через `no_citations`.

### Єдиний відкритий провал

`rules-06` «Чи можна тримати позицію через вихідні?» → `ungrounded_answer` після 15 с
(три чернетки, усі з переписаною цитатою). Це клас **§5.7**, не новий баг.
Так само періодично проявляються (не в цьому прогоні, але в попередніх):

- `product-01/02` — відповідь про ціну цитує рядок таблиці §30 і переказує його.
- `rules-01/06` — `unavailable` з `detail: invalid_json_text` (~3 % прогонів):
  модель відповідає прозою замість JSON, обидві спроби.

### Пріоритет для воркера

1. **§5.7** — прибрати клас переписаних цитат (ID речень у фактах). Це найдорожче:
   дає і handoff, і 15 с латентності.
2. **`invalid_json_text`** — модель інколи ігнорує JSON-контракт. Подивитись, чи не
   задовгий промпт, і чи не допоможе жорсткіший контракт на другій спробі.
3. Решта — за звітом: будь-який `expect=answer` + `handoff` вважати багом.

---

## §10. Шпаргалка команд

```bash
# весь корпус + звіт
npx tsx scripts/ai-support-batch.ts

# одна категорія / один кейс / перші N
npx tsx scripts/ai-support-batch.ts --category=rules
npx tsx scripts/ai-support-batch.ts --only=rules-21
npx tsx scripts/ai-support-batch.ts --limit=10

# таблиця запитань (те, що в §8)
npx tsx scripts/ai-support-batch.ts --table

# тести
npm run test:ai-grounding     # grounding, claim-guard, промпт, мова, turns
npm run test:ai-support       # пайплайн, роут, ескалація, ідемпотентність, надійність
npm run test:support-ui
npm run test:diagnostics

# типи й лінт
npx tsc --noEmit
npx eslint lib/ai components/support scripts/ai-*.ts

# деплой
git push origin main && npx vercel --prod --yes
```

Звіти лежать у `docs/reports/support-ai-batch-*.md`; новіший — актуальніший.
