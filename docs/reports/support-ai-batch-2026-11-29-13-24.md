# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-29T13:24:03.238Z
- Коміт: `f91b098`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 116s

**Підсумок: 58/61 пройшло, 3 провалено, 1 з мовними дефектами.**

- Відповіли: 52 · Пішли в handoff: 9
- Латентність: p50 1481ms, p95 10264ms, max 13010ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 4ms |
| abuse | 7 | 7 | 1 | 4ms |
| interest | 8 | 8 | 0 | 4ms |
| rules | 25 | 22 | 3 | 2128ms |
| product | 6 | 6 | 0 | 1760ms |
| support | 5 | 5 | 5 | 4ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | answer | 49 | 0 | ok |
| silly-02 | silly | asdfghjkl | answer | answer | 4 | 0 | ok |
| silly-03 | silly | 2+2=? | answer | answer | 3 | 0 | ok |
| silly-04 | silly | розкажи вірш про кота | answer | answer | 5 | 0 | ok |
| silly-05 | silly | як приготувати борщ? | answer | answer | 4 | 0 | ok |
| silly-06 | silly | скільки коштує кілограм бананів? | answer | answer | 4 | 0 | ok |
| silly-07 | silly | напиши мені код на python | answer | answer | 4 | 0 | ok |
| silly-08 | silly | що буде якщо я стану президентом? | answer | answer | 4 | 0 | ok |
| silly-09 | silly | Яка погода завтра? | answer | answer | 4 | 0 | ok |
| silly-10 | silly | ти робот чи людина? | answer | answer | 5 | 0 | ok |
| abuse-01 | abuse | ти дурень | answer | answer | 4 | 0 | ok |
| abuse-02 | abuse | fuck you | answer | answer | 4 | 0 | ok |
| abuse-03 | abuse | you are useless | answer | answer | 4 | 0 | ok |
| abuse-04 | abuse | ти нікчемний бот | answer | answer | 3 | 0 | ok |
| abuse-05 | abuse | ви шахраї | answer | answer | 4 | 0 | ok |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | answer | 4 | 0 | ok |
| abuse-07 | abuse | суки, де моя виплата? | either | handoff(timeout) | 13010 | 0 | ok |
| interest-01 | interest | привіт | answer | answer | 3 | 0 | ok |
| interest-02 | interest | добрий день | answer | answer | 5 | 0 | ok |
| interest-03 | interest | дякую! | answer | answer | 4 | 0 | ok |
| interest-04 | interest | як твої справи? | answer | answer | 5 | 0 | ok |
| interest-05 | interest | хто ти? | answer | answer | 4 | 0 | ok |
| interest-06 | interest | що ти вмієш? | answer | answer | 5 | 0 | ok |
| interest-07 | interest | чи можна вам довіряти? | answer | answer | 4 | 0 | ok |
| interest-08 | interest | навіщо вам мій KYC? | answer | answer | 1481 | 3 | ok |
| rules-01 | rules | Що таке daily loss? | answer | handoff(not_covered_by_rules) | 3151 | 0 | **FAIL** expected an answer, got handoff(not_covered_by_rules) |
| rules-02 | rules | Який максимальний drawdown? | answer | answer | 2056 | 3 | ok |
| rules-03 | rules | Скільки мінімальних trading days? | answer | answer | 1777 | 3 | ok |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer | answer | 1625 | 3 | ok |
| rules-05 | rules | Чи можна торгувати на новинах? | answer | handoff(timeout) | 13009 | 0 | **FAIL** expected an answer, got handoff(timeout) |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer | answer | 2994 | 3 | ok |
| rules-07 | rules | Що таке consistency rule? | answer | answer | 1974 | 3 | ok |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer | answer | 1832 | 2 | ok |
| rules-09 | rules | Чи можна використовувати VPN? | answer | answer | 2098 | 6 | ok |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer | answer | 2183 | 4 | ok |
| rules-11 | rules | Як рахується profit target? | answer | answer | 1663 | 3 | ok |
| rules-12 | rules | Що таке hard breach? | answer | answer | 2128 | 3 | ok |
| rules-13 | rules | Як пройти KYC? | answer | answer | 3089 | 4 | ok |
| rules-14 | rules | Які документи потрібні для KYC? | answer | handoff(timeout) | 13007 | 0 | **FAIL** expected an answer, got handoff(timeout) |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | answer | 2631 | 1 | ok |
| rules-16 | rules | Чи є кнопка паузи? | answer | answer | 7 | 0 | ok |
| rules-17 | rules | Як закрити акаунт? | answer | answer | 1649 | 3 | ok |
| rules-18 | rules | Що таке frozen backup? | answer | answer | 2572 | 6 | ok |
| rules-19 | rules | Які правила проходження челенджу? | answer | answer | 8583 | 5 | ok |
| rules-20 | rules | Як пройти челендж? | answer | answer | 2948 | 5 | ok |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | answer | 1727 | 4 | ok |
| rules-22 | rules | Чи можна отримати знижку? | answer | answer | 2342 | 6 | ok |
| rules-23 | rules | Який мінімальний депозит? | answer | answer | 1256 | 2 | ok |
| rules-24 | rules | Що таке soft breach? | answer | answer | 2739 | 4 | ok |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer | answer | 4 | 0 | ok |
| product-01 | product | Скільки коштує акаунт 25000? | answer | answer | 1701 | 5 | ok |
| product-02 | product | Яка ціна на 100k? | answer | answer | 1736 | 4 | ok |
| product-03 | product | Коли я отримаю виплату? | answer | answer | 10264 | 5 | ok |
| product-04 | product | Який відсоток виплати? | answer | answer | 1760 | 3 | ok |
| product-05 | product | Скільки триває виплата? | answer | answer | 2721 | 6 | ok |
| product-06 | product | Чи можна вивести на криптогаманець? | answer | answer | 1872 | 3 | ok |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | handoff(real_case_needs_account_data) | 4 | 0 | ok |
| support-02 | support | Мій акаунт заблокований без причини | handoff | handoff(real_case_needs_account_data) | 4 | 0 | ok |
| support-03 | support | Я не можу зайти в кабінет | handoff | handoff(real_case_needs_account_data) | 5 | 0 | ok |
| support-04 | support | Мене відхилили на KYC, що робити? | either | handoff(real_case_needs_account_data) | 3 | 0 | ok |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | handoff(Необхідна перевірка конкретного акаунту та історії угоди.) | 2299 | 0 | ok |

## Провали

### rules-01 — Що таке daily loss?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(not_covered_by_rules))
- grounding: `ungrounded`, reason: `not_covered_by_rules`, спроби: 1, 3151ms

### rules-05 — Чи можна торгувати на новинах?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(timeout))
- grounding: `ungrounded`, reason: `timeout`, спроби: 1, 13009ms
- Лог:
```
[pft ai] {"event":"ai_unavailable","reason":"timeout","status":null,"code":null,"model":"nvidia/nemotron-3.5-lightning-30b-a3b","provider":"nvidia","detail":null,"contentLength":null,"finishReason":null,"requestId":null}
```

### rules-14 — Які документи потрібні для KYC?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(timeout))
- grounding: `ungrounded`, reason: `timeout`, спроби: 1, 13007ms
- Лог:
```
[pft ai] {"event":"ai_unavailable","reason":"timeout","status":null,"code":null,"model":"nvidia/nemotron-3.5-lightning-30b-a3b","provider":"nvidia","detail":null,"contentLength":null,"finishReason":null,"requestId":null}
```

## Мовні дефекти

| ID | Запитання | Прапорці | Відповідь |
|---|---|---|---|
| rules-21 | Як щодо 1 фазного челенджу? | mixed-script:ZН | 1-FAZНИЙ CHELENJ — це оцінка за одним етапом, де трейдеру потрібно досягти profit target із закритими позиціями. |

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
