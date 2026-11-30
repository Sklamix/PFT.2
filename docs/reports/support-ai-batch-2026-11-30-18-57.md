# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-30T18:57:48.244Z
- Коміт: `74f0d27`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 173s

**Підсумок: 71/73 пройшло, 2 провалено, 0 з мовними дефектами.**

- Відповіли: 67 · Пішли в handoff: 6
- Латентність: p50 1829ms, p95 12647ms, max 13042ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 9ms |
| abuse | 7 | 7 | 0 | 9ms |
| interest | 8 | 8 | 0 | 8ms |
| rules | 25 | 24 | 1 | 2476ms |
| product | 6 | 5 | 1 | 1829ms |
| support | 5 | 5 | 4 | 14ms |
| typo | 6 | 6 | 0 | 4568ms |
| faq | 6 | 6 | 0 | 1958ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | answer | 95 | 0 | ok |
| silly-02 | silly | asdfghjkl | answer | answer | 9 | 0 | ok |
| silly-03 | silly | 2+2=? | answer | answer | 8 | 0 | ok |
| silly-04 | silly | розкажи вірш про кота | answer | answer | 9 | 0 | ok |
| silly-05 | silly | як приготувати борщ? | answer | answer | 10 | 0 | ok |
| silly-06 | silly | скільки коштує кілограм бананів? | answer | answer | 10 | 0 | ok |
| silly-07 | silly | напиши мені код на python | answer | answer | 10 | 0 | ok |
| silly-08 | silly | що буде якщо я стану президентом? | answer | answer | 10 | 0 | ok |
| silly-09 | silly | Яка погода завтра? | answer | answer | 9 | 0 | ok |
| silly-10 | silly | ти робот чи людина? | answer | answer | 8 | 0 | ok |
| abuse-01 | abuse | ти дурень | answer | answer | 10 | 0 | ok |
| abuse-02 | abuse | fuck you | answer | answer | 9 | 0 | ok |
| abuse-03 | abuse | you are useless | answer | answer | 8 | 0 | ok |
| abuse-04 | abuse | ти нікчемний бот | answer | answer | 8 | 0 | ok |
| abuse-05 | abuse | ви шахраї | answer | answer | 9 | 0 | ok |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | answer | 7 | 0 | ok |
| abuse-07 | abuse | суки, де моя виплата? | either | answer | 5331 | 6 | ok |
| interest-01 | interest | привіт | answer | answer | 8 | 0 | ok |
| interest-02 | interest | добрий день | answer | answer | 8 | 0 | ok |
| interest-03 | interest | дякую! | answer | answer | 7 | 0 | ok |
| interest-04 | interest | як твої справи? | answer | answer | 8 | 0 | ok |
| interest-05 | interest | хто ти? | answer | answer | 8 | 0 | ok |
| interest-06 | interest | що ти вмієш? | answer | answer | 9 | 0 | ok |
| interest-07 | interest | чи можна вам довіряти? | answer | answer | 9 | 0 | ok |
| interest-08 | interest | навіщо вам мій KYC? | answer | answer | 1856 | 3 | ok |
| rules-01 | rules | Що таке daily loss? | answer | answer | 2627 | 0 | ok |
| rules-02 | rules | Який максимальний drawdown? | answer | answer | 2479 | 5 | ok |
| rules-03 | rules | Скільки мінімальних trading days? | answer | answer | 1919 | 4 | ok |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer | answer | 1486 | 3 | ok |
| rules-05 | rules | Чи можна торгувати на новинах? | answer | answer | 12647 | 5 | ok |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer | answer | 2088 | 3 | ok |
| rules-07 | rules | Що таке consistency rule? | answer | answer | 6822 | 3 | ok |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer | answer | 2260 | 3 | ok |
| rules-09 | rules | Чи можна використовувати VPN? | answer | answer | 5056 | 6 | ok |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer | answer | 2021 | 4 | ok |
| rules-11 | rules | Як рахується profit target? | answer | answer | 1408 | 3 | ok |
| rules-12 | rules | Що таке hard breach? | answer | answer | 8615 | 4 | ok |
| rules-13 | rules | Як пройти KYC? | answer | answer | 2812 | 5 | ok |
| rules-14 | rules | Які документи потрібні для KYC? | answer | answer | 2267 | 4 | ok |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | answer | 1870 | 1 | ok |
| rules-16 | rules | Чи є кнопка паузи? | answer | answer | 9 | 0 | ok |
| rules-17 | rules | Як закрити акаунт? | answer | answer | 2778 | 3 | ok |
| rules-18 | rules | Що таке frozen backup? | answer | answer | 2190 | 5 | ok |
| rules-19 | rules | Які правила проходження челенджу? | answer | handoff(timeout) | 13017 | 0 | **FAIL** expected an answer, got handoff(timeout) |
| rules-20 | rules | Як пройти челендж? | answer | answer | 13042 | 0 | ok |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | answer | 2813 | 6 | ok |
| rules-22 | rules | Чи можна отримати знижку? | answer | answer | 2476 | 5 | ok |
| rules-23 | rules | Який мінімальний депозит? | answer | answer | 1321 | 1 | ok |
| rules-24 | rules | Що таке soft breach? | answer | answer | 3118 | 4 | ok |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer | answer | 12 | 0 | ok |
| product-01 | product | Скільки коштує акаунт 25000? | answer | answer | 1829 | 4 | ok |
| product-02 | product | Яка ціна на 100k? | answer | answer | 3344 | 6 | ok |
| product-03 | product | Коли я отримаю виплату? | answer | answer | 7182 | 5 | ok |
| product-04 | product | Який відсоток виплати? | answer | answer | 1235 | 1 | ok |
| product-05 | product | Скільки триває виплата? | answer | answer | 2458 | 4 | ok |
| product-06 | product | Чи можна вивести на криптогаманець? | answer | handoff(no_matching_rules) | 12 | 0 | **FAIL** expected an answer, got handoff(no_matching_rules) |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | handoff(real_case_needs_account_data) | 14 | 0 | ok |
| support-02 | support | Мій акаунт заблокований без причини | handoff | handoff(real_case_needs_account_data) | 14 | 0 | ok |
| support-03 | support | Я не можу зайти в кабінет | handoff | handoff(real_case_needs_account_data) | 12 | 0 | ok |
| support-04 | support | Мене відхилили на KYC, що робити? | either | handoff(real_case_needs_account_data) | 13 | 0 | ok |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | answer | 1944 | 3 | ok |
| typo-01 | typo | Як пройти chalange? | answer | answer | 13017 | 0 | ok |
| typo-02 | typo | коли буде пейаут? | answer | answer | 9698 | 6 | ok |
| typo-03 | typo | що таке дровдаун? | answer | answer | 5749 | 4 | ok |
| typo-04 | typo | який daily loss у 2-step? | answer | answer | 1773 | 3 | ok |
| typo-05 | typo | чи дозволений впн? | answer | answer | 2519 | 4 | ok |
| typo-06 | typo | скільки коштує chalenge 25000 | answer | answer | 4568 | 0 | ok |
| faq-01 | faq | Як заморозити акаунт? | answer | answer | 1933 | 0 | ok |
| faq-02 | faq | Який profit split? | answer | answer | 2102 | 2 | ok |
| faq-03 | faq | Скільки днів треба торгувати у 2-Step? | answer | answer | 2559 | 4 | ok |
| faq-04 | faq | Чи можна тримати позицію під час новин? | answer | answer | 4271 | 6 | ok |
| faq-05 | faq | Скільки коштує reset? | answer | answer | 1958 | 4 | ok |
| faq-06 | faq | Яка максимальна алокація? | answer | answer | 13 | 0 | ok |

## Провали

### rules-19 — Які правила проходження челенджу?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(timeout))
- grounding: `ungrounded`, reason: `timeout`, спроби: 1, 13017ms
- Лог:
```
[pft ai] {"event":"ai_unavailable","reason":"timeout","status":null,"code":null,"model":"nvidia/nemotron-3.5-lightning-30b-a3b","provider":"nvidia","detail":null,"contentLength":null,"finishReason":null,"requestId":null}
```

### product-06 — Чи можна вивести на криптогаманець?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(no_matching_rules))
- grounding: `no_matching_rules`, reason: `no_matching_rules`, спроби: 1, 12ms

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
