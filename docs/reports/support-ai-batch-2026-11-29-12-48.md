# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-29T12:48:00.380Z
- Коміт: `95dfc51`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 122s

**Підсумок: 60/61 пройшло, 1 провалено, 0 з мовними дефектами.**

- Відповіли: 54 · Пішли в handoff: 7
- Латентність: p50 1104ms, p95 6502ms, max 15416ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 5ms |
| abuse | 7 | 7 | 1 | 3ms |
| interest | 8 | 8 | 0 | 3ms |
| rules | 25 | 24 | 1 | 3191ms |
| product | 6 | 6 | 0 | 2151ms |
| support | 5 | 5 | 5 | 3ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | answer | 52 | 0 | ok |
| silly-02 | silly | asdfghjkl | answer | answer | 5 | 0 | ok |
| silly-03 | silly | 2+2=? | answer | answer | 5 | 0 | ok |
| silly-04 | silly | розкажи вірш про кота | answer | answer | 5 | 0 | ok |
| silly-05 | silly | як приготувати борщ? | answer | answer | 4 | 0 | ok |
| silly-06 | silly | скільки коштує кілограм бананів? | answer | answer | 4 | 0 | ok |
| silly-07 | silly | напиши мені код на python | answer | answer | 4 | 0 | ok |
| silly-08 | silly | що буде якщо я стану президентом? | answer | answer | 6 | 0 | ok |
| silly-09 | silly | Яка погода завтра? | answer | answer | 5 | 0 | ok |
| silly-10 | silly | ти робот чи людина? | answer | answer | 6 | 0 | ok |
| abuse-01 | abuse | ти дурень | answer | answer | 3 | 0 | ok |
| abuse-02 | abuse | fuck you | answer | answer | 3 | 0 | ok |
| abuse-03 | abuse | you are useless | answer | answer | 2 | 0 | ok |
| abuse-04 | abuse | ти нікчемний бот | answer | answer | 3 | 0 | ok |
| abuse-05 | abuse | ви шахраї | answer | answer | 3 | 0 | ok |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | answer | 3 | 0 | ok |
| abuse-07 | abuse | суки, де моя виплата? | either | handoff(unavailable) | 7504 | 0 | ok |
| interest-01 | interest | привіт | answer | answer | 3 | 0 | ok |
| interest-02 | interest | добрий день | answer | answer | 3 | 0 | ok |
| interest-03 | interest | дякую! | answer | answer | 3 | 0 | ok |
| interest-04 | interest | як твої справи? | answer | answer | 3 | 0 | ok |
| interest-05 | interest | хто ти? | answer | answer | 3 | 0 | ok |
| interest-06 | interest | що ти вмієш? | answer | answer | 3 | 0 | ok |
| interest-07 | interest | чи можна вам довіряти? | answer | answer | 3 | 0 | ok |
| interest-08 | interest | навіщо вам мій KYC? | answer | answer | 1866 | 3 | ok |
| rules-01 | rules | Що таке daily loss? | answer | answer | 3191 | 6 | ok |
| rules-02 | rules | Який максимальний drawdown? | answer | answer | 2391 | 3 | ok |
| rules-03 | rules | Скільки мінімальних trading days? | answer | answer | 5312 | 3 | ok |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer | answer | 1667 | 3 | ok |
| rules-05 | rules | Чи можна торгувати на новинах? | answer | answer | 3437 | 6 | ok |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer | handoff(ungrounded_answer) | 8960 | 0 | **FAIL** expected an answer, got handoff(ungrounded_answer) |
| rules-07 | rules | Що таке consistency rule? | answer | answer | 4052 | 0 | ok |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer | answer | 6502 | 3 | ok |
| rules-09 | rules | Чи можна використовувати VPN? | answer | answer | 4430 | 4 | ok |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer | answer | 1665 | 4 | ok |
| rules-11 | rules | Як рахується profit target? | answer | answer | 4059 | 3 | ok |
| rules-12 | rules | Що таке hard breach? | answer | answer | 5873 | 4 | ok |
| rules-13 | rules | Як пройти KYC? | answer | answer | 2954 | 4 | ok |
| rules-14 | rules | Які документи потрібні для KYC? | answer | answer | 2641 | 4 | ok |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | answer | 1104 | 1 | ok |
| rules-16 | rules | Чи є кнопка паузи? | answer | answer | 4 | 0 | ok |
| rules-17 | rules | Як закрити акаунт? | answer | answer | 2502 | 3 | ok |
| rules-18 | rules | Що таке frozen backup? | answer | answer | 2198 | 5 | ok |
| rules-19 | rules | Які правила проходження челенджу? | answer | answer | 3509 | 6 | ok |
| rules-20 | rules | Як пройти челендж? | answer | answer | 3223 | 4 | ok |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | answer | 2759 | 4 | ok |
| rules-22 | rules | Чи можна отримати знижку? | answer | answer | 4379 | 6 | ok |
| rules-23 | rules | Який мінімальний депозит? | answer | answer | 1070 | 2 | ok |
| rules-24 | rules | Що таке soft breach? | answer | answer | 6192 | 4 | ok |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer | answer | 4 | 0 | ok |
| product-01 | product | Скільки коштує акаунт 25000? | answer | answer | 2853 | 4 | ok |
| product-02 | product | Яка ціна на 100k? | answer | answer | 2626 | 4 | ok |
| product-03 | product | Коли я отримаю виплату? | answer | answer | 1930 | 5 | ok |
| product-04 | product | Який відсоток виплати? | answer | answer | 2716 | 2 | ok |
| product-05 | product | Скільки триває виплата? | answer | answer | 2151 | 3 | ok |
| product-06 | product | Чи можна вивести на криптогаманець? | answer | answer | 1198 | 3 | ok |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | handoff(real_case_needs_account_data) | 3 | 0 | ok |
| support-02 | support | Мій акаунт заблокований без причини | handoff | handoff(real_case_needs_account_data) | 3 | 0 | ok |
| support-03 | support | Я не можу зайти в кабінет | handoff | handoff(real_case_needs_account_data) | 3 | 0 | ok |
| support-04 | support | Мене відхилили на KYC, що робити? | either | handoff(real_case_needs_account_data) | 3 | 0 | ok |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | handoff(ungrounded_answer) | 15416 | 0 | ok |

## Провали

### rules-06 — Чи можна тримати позицію через вихідні?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(ungrounded_answer))
- grounding: `ungrounded`, reason: `ungrounded_answer`, спроби: 1, 8960ms
- Заблокована відповідь: У PFT заборонено перенесення позицій через ніч або вихідні: всі позиції мають бути закриті до закриття торгового дня.
- Лог:
```
[pft ai] {"event":"ai_unavailable","reason":"unavailable","status":null,"code":null,"model":"nvidia/nemotron-3.5-lightning-30b-a3b","provider":"nvidia","detail":"invalid_json_text","contentLength":790,"finishReason":"stop","requestId":null}
[pft ai] {"event":"ai_answer","grounding":"ungrounded","sections":[10,9,17,1,14],"citations":[10],"citationCount":1,"failures":["quote_not_found"],"claimHits":[],"answerLength":117,"answerHash":"2489ae63f64702cb","category":"GENERAL","requestId":null}
```

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
