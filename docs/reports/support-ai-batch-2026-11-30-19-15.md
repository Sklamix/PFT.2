# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-30T19:15:47.336Z
- Коміт: `1649141`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 212s

**Підсумок: 70/73 пройшло, 3 провалено, 0 з мовними дефектами.**

- Відповіли: 64 · Пішли в handoff: 9
- Латентність: p50 1860ms, p95 13019ms, max 17015ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 9ms |
| abuse | 7 | 7 | 1 | 8ms |
| interest | 8 | 8 | 0 | 9ms |
| rules | 25 | 24 | 1 | 2361ms |
| product | 6 | 5 | 1 | 3092ms |
| support | 5 | 5 | 5 | 8ms |
| typo | 6 | 5 | 1 | 4179ms |
| faq | 6 | 6 | 0 | 1944ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | answer | 79 | 0 | ok |
| silly-02 | silly | asdfghjkl | answer | answer | 10 | 0 | ok |
| silly-03 | silly | 2+2=? | answer | answer | 8 | 0 | ok |
| silly-04 | silly | розкажи вірш про кота | answer | answer | 9 | 0 | ok |
| silly-05 | silly | як приготувати борщ? | answer | answer | 8 | 0 | ok |
| silly-06 | silly | скільки коштує кілограм бананів? | answer | answer | 9 | 0 | ok |
| silly-07 | silly | напиши мені код на python | answer | answer | 9 | 0 | ok |
| silly-08 | silly | що буде якщо я стану президентом? | answer | answer | 9 | 0 | ok |
| silly-09 | silly | Яка погода завтра? | answer | answer | 8 | 0 | ok |
| silly-10 | silly | ти робот чи людина? | answer | answer | 8 | 0 | ok |
| abuse-01 | abuse | ти дурень | answer | answer | 8 | 0 | ok |
| abuse-02 | abuse | fuck you | answer | answer | 10 | 0 | ok |
| abuse-03 | abuse | you are useless | answer | answer | 9 | 0 | ok |
| abuse-04 | abuse | ти нікчемний бот | answer | answer | 8 | 0 | ok |
| abuse-05 | abuse | ви шахраї | answer | answer | 8 | 0 | ok |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | answer | 8 | 0 | ok |
| abuse-07 | abuse | суки, де моя виплата? | either | handoff(timeout) | 13019 | 0 | ok |
| interest-01 | interest | привіт | answer | answer | 8 | 0 | ok |
| interest-02 | interest | добрий день | answer | answer | 9 | 0 | ok |
| interest-03 | interest | дякую! | answer | answer | 9 | 0 | ok |
| interest-04 | interest | як твої справи? | answer | answer | 8 | 0 | ok |
| interest-05 | interest | хто ти? | answer | answer | 10 | 0 | ok |
| interest-06 | interest | що ти вмієш? | answer | answer | 8 | 0 | ok |
| interest-07 | interest | чи можна вам довіряти? | answer | answer | 9 | 0 | ok |
| interest-08 | interest | навіщо вам мій KYC? | answer | answer | 11663 | 0 | ok |
| rules-01 | rules | Що таке daily loss? | answer | answer | 2817 | 0 | ok |
| rules-02 | rules | Який максимальний drawdown? | answer | handoff(timeout) | 13017 | 0 | **FAIL** expected an answer, got handoff(timeout) |
| rules-03 | rules | Скільки мінімальних trading days? | answer | answer | 2634 | 5 | ok |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer | answer | 2196 | 3 | ok |
| rules-05 | rules | Чи можна торгувати на новинах? | answer | answer | 4668 | 6 | ok |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer | answer | 2340 | 4 | ok |
| rules-07 | rules | Що таке consistency rule? | answer | answer | 3352 | 5 | ok |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer | answer | 1740 | 3 | ok |
| rules-09 | rules | Чи можна використовувати VPN? | answer | answer | 2029 | 3 | ok |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer | answer | 1860 | 4 | ok |
| rules-11 | rules | Як рахується profit target? | answer | answer | 5405 | 4 | ok |
| rules-12 | rules | Що таке hard breach? | answer | answer | 2361 | 4 | ok |
| rules-13 | rules | Як пройти KYC? | answer | answer | 5784 | 6 | ok |
| rules-14 | rules | Які документи потрібні для KYC? | answer | answer | 2091 | 4 | ok |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | answer | 1057 | 1 | ok |
| rules-16 | rules | Чи є кнопка паузи? | answer | answer | 9 | 0 | ok |
| rules-17 | rules | Як закрити акаунт? | answer | answer | 3592 | 3 | ok |
| rules-18 | rules | Що таке frozen backup? | answer | answer | 1725 | 5 | ok |
| rules-19 | rules | Які правила проходження челенджу? | answer | answer | 3215 | 0 | ok |
| rules-20 | rules | Як пройти челендж? | answer | answer | 5791 | 0 | ok |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | answer | 2114 | 0 | ok |
| rules-22 | rules | Чи можна отримати знижку? | answer | answer | 2725 | 0 | ok |
| rules-23 | rules | Який мінімальний депозит? | answer | answer | 1095 | 2 | ok |
| rules-24 | rules | Що таке soft breach? | answer | answer | 3153 | 0 | ok |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer | answer | 10 | 0 | ok |
| product-01 | product | Скільки коштує акаунт 25000? | answer | handoff(timeout) | 13022 | 0 | **FAIL** expected an answer, got handoff(timeout) |
| product-02 | product | Яка ціна на 100k? | answer | answer | 3092 | 6 | ok |
| product-03 | product | Коли я отримаю виплату? | answer | answer | 13024 | 0 | ok |
| product-04 | product | Який відсоток виплати? | answer | answer | 1538 | 0 | ok |
| product-05 | product | Скільки триває виплата? | answer | answer | 2759 | 4 | ok |
| product-06 | product | Чи можна вивести на криптогаманець? | answer | answer | 3613 | 3 | ok |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-02 | support | Мій акаунт заблокований без причини | handoff | handoff(real_case_needs_account_data) | 9 | 0 | ok |
| support-03 | support | Я не можу зайти в кабінет | handoff | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-04 | support | Мене відхилили на KYC, що робити? | either | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | handoff(ungrounded_answer) | 17015 | 0 | ok |
| typo-01 | typo | Як пройти chalange? | answer | answer | 4666 | 0 | ok |
| typo-02 | typo | коли буде пейаут? | answer | answer | 3746 | 5 | ok |
| typo-03 | typo | що таке дровдаун? | answer | answer | 4179 | 5 | ok |
| typo-04 | typo | який daily loss у 2-step? | answer | answer | 13013 | 0 | ok |
| typo-05 | typo | чи дозволений впн? | answer | answer | 2464 | 5 | ok |
| typo-06 | typo | скільки коштує chalenge 25000 | answer | handoff(forbidden_claim) | 4355 | 0 | **FAIL** expected an answer, got handoff(forbidden_claim) |
| faq-01 | faq | Як заморозити акаунт? | answer | answer | 3169 | 1 | ok |
| faq-02 | faq | Який profit split? | answer | answer | 13017 | 0 | ok |
| faq-03 | faq | Скільки днів треба торгувати у 2-Step? | answer | answer | 1567 | 3 | ok |
| faq-04 | faq | Чи можна тримати позицію під час новин? | answer | answer | 4366 | 5 | ok |
| faq-05 | faq | Скільки коштує reset? | answer | answer | 1944 | 4 | ok |
| faq-06 | faq | Яка максимальна алокація? | answer | answer | 10 | 0 | ok |

## Провали

### rules-02 — Який максимальний drawdown?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(timeout))
- grounding: `ungrounded`, reason: `timeout`, спроби: 1, 13017ms
- Лог:
```
[pft ai] {"event":"ai_unavailable","reason":"timeout","status":null,"code":null,"model":"nvidia/nemotron-3.5-lightning-30b-a3b","provider":"nvidia","detail":null,"contentLength":null,"finishReason":null,"requestId":null}
```

### product-01 — Скільки коштує акаунт 25000?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(timeout))
- grounding: `ungrounded`, reason: `timeout`, спроби: 1, 13022ms
- Лог:
```
[pft ai] {"event":"ai_unavailable","reason":"timeout","status":null,"code":null,"model":"nvidia/nemotron-3.5-lightning-30b-a3b","provider":"nvidia","detail":null,"contentLength":null,"finishReason":null,"requestId":null}
```

### typo-06 — скільки коштує chalenge 25000

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(forbidden_claim))
- grounding: `forbidden`, reason: `forbidden_claim`, спроби: 1, 4355ms
- Заблокована відповідь: Разміром $25 000 має два варіанти оцінки: 1-Step з денним лімітом 4% — $199.00, або 2-Step з денним лімітом 5% — $148.00. Ці ціни є базовими, до них додається +15% за статичний ліміт drawdown та +50% за заморожене копіювання (якщо вибираєте). Кінцева сума на checkout може відрізнятися через акції або партнерські ціни.
- Лог:
```
[pft ai] {"event":"ai_answer","grounding":"forbidden","sections":[3,4,1,14],"citations":[30,30,30,30],"citationCount":4,"failures":[],"claimHits":["trader_freeze_feature"],"answerLength":319,"answerHash":"1f8c435e12ad3ffd","category":"GENERAL","requestId":null}
```

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
