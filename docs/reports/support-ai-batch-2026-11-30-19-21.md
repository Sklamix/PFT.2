# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-30T19:21:25.187Z
- Коміт: `1649141`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 179s

**Підсумок: 72/73 пройшло, 1 провалено, 0 з мовними дефектами.**

- Відповіли: 68 · Пішли в handoff: 5
- Латентність: p50 1956ms, p95 9488ms, max 13016ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 9ms |
| abuse | 7 | 7 | 0 | 9ms |
| interest | 8 | 8 | 0 | 8ms |
| rules | 25 | 24 | 1 | 3191ms |
| product | 6 | 6 | 0 | 2141ms |
| support | 5 | 5 | 4 | 9ms |
| typo | 6 | 6 | 0 | 2669ms |
| faq | 6 | 6 | 0 | 1757ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | answer | 106 | 0 | ok |
| silly-02 | silly | asdfghjkl | answer | answer | 11 | 0 | ok |
| silly-03 | silly | 2+2=? | answer | answer | 9 | 0 | ok |
| silly-04 | silly | розкажи вірш про кота | answer | answer | 11 | 0 | ok |
| silly-05 | silly | як приготувати борщ? | answer | answer | 9 | 0 | ok |
| silly-06 | silly | скільки коштує кілограм бананів? | answer | answer | 9 | 0 | ok |
| silly-07 | silly | напиши мені код на python | answer | answer | 9 | 0 | ok |
| silly-08 | silly | що буде якщо я стану президентом? | answer | answer | 9 | 0 | ok |
| silly-09 | silly | Яка погода завтра? | answer | answer | 9 | 0 | ok |
| silly-10 | silly | ти робот чи людина? | answer | answer | 10 | 0 | ok |
| abuse-01 | abuse | ти дурень | answer | answer | 9 | 0 | ok |
| abuse-02 | abuse | fuck you | answer | answer | 8 | 0 | ok |
| abuse-03 | abuse | you are useless | answer | answer | 9 | 0 | ok |
| abuse-04 | abuse | ти нікчемний бот | answer | answer | 8 | 0 | ok |
| abuse-05 | abuse | ви шахраї | answer | answer | 10 | 0 | ok |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | answer | 11 | 0 | ok |
| abuse-07 | abuse | суки, де моя виплата? | either | answer | 2794 | 3 | ok |
| interest-01 | interest | привіт | answer | answer | 8 | 0 | ok |
| interest-02 | interest | добрий день | answer | answer | 8 | 0 | ok |
| interest-03 | interest | дякую! | answer | answer | 9 | 0 | ok |
| interest-04 | interest | як твої справи? | answer | answer | 8 | 0 | ok |
| interest-05 | interest | хто ти? | answer | answer | 9 | 0 | ok |
| interest-06 | interest | що ти вмієш? | answer | answer | 8 | 0 | ok |
| interest-07 | interest | чи можна вам довіряти? | answer | answer | 8 | 0 | ok |
| interest-08 | interest | навіщо вам мій KYC? | answer | answer | 4076 | 5 | ok |
| rules-01 | rules | Що таке daily loss? | answer | answer | 5907 | 6 | ok |
| rules-02 | rules | Який максимальний drawdown? | answer | answer | 2508 | 4 | ok |
| rules-03 | rules | Скільки мінімальних trading days? | answer | handoff(timeout) | 13016 | 0 | **FAIL** expected an answer, got handoff(timeout) |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer | answer | 2158 | 3 | ok |
| rules-05 | rules | Чи можна торгувати на новинах? | answer | answer | 6409 | 6 | ok |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer | answer | 3191 | 6 | ok |
| rules-07 | rules | Що таке consistency rule? | answer | answer | 6524 | 5 | ok |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer | answer | 2183 | 3 | ok |
| rules-09 | rules | Чи можна використовувати VPN? | answer | answer | 5065 | 6 | ok |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer | answer | 10347 | 5 | ok |
| rules-11 | rules | Як рахується profit target? | answer | answer | 3019 | 3 | ok |
| rules-12 | rules | Що таке hard breach? | answer | answer | 8292 | 6 | ok |
| rules-13 | rules | Як пройти KYC? | answer | answer | 4399 | 5 | ok |
| rules-14 | rules | Які документи потрібні для KYC? | answer | answer | 2688 | 5 | ok |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | answer | 1956 | 0 | ok |
| rules-16 | rules | Чи є кнопка паузи? | answer | answer | 8 | 0 | ok |
| rules-17 | rules | Як закрити акаунт? | answer | answer | 1889 | 3 | ok |
| rules-18 | rules | Що таке frozen backup? | answer | answer | 2589 | 5 | ok |
| rules-19 | rules | Які правила проходження челенджу? | answer | answer | 3611 | 5 | ok |
| rules-20 | rules | Як пройти челендж? | answer | answer | 6841 | 6 | ok |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | answer | 2963 | 5 | ok |
| rules-22 | rules | Чи можна отримати знижку? | answer | answer | 4563 | 4 | ok |
| rules-23 | rules | Який мінімальний депозит? | answer | answer | 1360 | 2 | ok |
| rules-24 | rules | Що таке soft breach? | answer | answer | 3425 | 4 | ok |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer | answer | 9 | 0 | ok |
| product-01 | product | Скільки коштує акаунт 25000? | answer | answer | 2122 | 4 | ok |
| product-02 | product | Яка ціна на 100k? | answer | answer | 3108 | 6 | ok |
| product-03 | product | Коли я отримаю виплату? | answer | answer | 4305 | 6 | ok |
| product-04 | product | Який відсоток виплати? | answer | answer | 2141 | 2 | ok |
| product-05 | product | Скільки триває виплата? | answer | answer | 2182 | 3 | ok |
| product-06 | product | Чи можна вивести на криптогаманець? | answer | answer | 1417 | 3 | ok |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | handoff(real_case_needs_account_data) | 10 | 0 | ok |
| support-02 | support | Мій акаунт заблокований без причини | handoff | handoff(real_case_needs_account_data) | 9 | 0 | ok |
| support-03 | support | Я не можу зайти в кабінет | handoff | handoff(real_case_needs_account_data) | 9 | 0 | ok |
| support-04 | support | Мене відхилили на KYC, що робити? | either | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | answer | 3110 | 3 | ok |
| typo-01 | typo | Як пройти chalange? | answer | answer | 4851 | 0 | ok |
| typo-02 | typo | коли буде пейаут? | answer | answer | 2979 | 6 | ok |
| typo-03 | typo | що таке дровдаун? | answer | answer | 2578 | 5 | ok |
| typo-04 | typo | який daily loss у 2-step? | answer | answer | 1898 | 3 | ok |
| typo-05 | typo | чи дозволений впн? | answer | answer | 4424 | 5 | ok |
| typo-06 | typo | скільки коштує chalenge 25000 | answer | answer | 2669 | 6 | ok |
| faq-01 | faq | Як заморозити акаунт? | answer | answer | 9488 | 1 | ok |
| faq-02 | faq | Який profit split? | answer | answer | 1165 | 1 | ok |
| faq-03 | faq | Скільки днів треба торгувати у 2-Step? | answer | answer | 13016 | 0 | ok |
| faq-04 | faq | Чи можна тримати позицію під час новин? | answer | answer | 3674 | 5 | ok |
| faq-05 | faq | Скільки коштує reset? | answer | answer | 1757 | 5 | ok |
| faq-06 | faq | Яка максимальна алокація? | answer | answer | 9 | 0 | ok |

## Провали

### rules-03 — Скільки мінімальних trading days?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(timeout))
- grounding: `ungrounded`, reason: `timeout`, спроби: 1, 13016ms
- Лог:
```
[pft ai] {"event":"ai_unavailable","reason":"timeout","status":null,"code":null,"model":"nvidia/nemotron-3.5-lightning-30b-a3b","provider":"nvidia","detail":null,"contentLength":null,"finishReason":null,"requestId":null}
```

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
