# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-30T19:10:33.389Z
- Коміт: `1649141`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 196s

**Підсумок: 71/73 пройшло, 2 провалено, 0 з мовними дефектами.**

- Відповіли: 66 · Пішли в handoff: 7
- Латентність: p50 1698ms, p95 13010ms, max 13021ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 8ms |
| abuse | 7 | 7 | 1 | 7ms |
| interest | 8 | 8 | 0 | 8ms |
| rules | 25 | 23 | 2 | 3317ms |
| product | 6 | 6 | 0 | 2373ms |
| support | 5 | 5 | 4 | 8ms |
| typo | 6 | 6 | 0 | 2946ms |
| faq | 6 | 6 | 0 | 1651ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | answer | 89 | 0 | ok |
| silly-02 | silly | asdfghjkl | answer | answer | 9 | 0 | ok |
| silly-03 | silly | 2+2=? | answer | answer | 8 | 0 | ok |
| silly-04 | silly | розкажи вірш про кота | answer | answer | 9 | 0 | ok |
| silly-05 | silly | як приготувати борщ? | answer | answer | 8 | 0 | ok |
| silly-06 | silly | скільки коштує кілограм бананів? | answer | answer | 8 | 0 | ok |
| silly-07 | silly | напиши мені код на python | answer | answer | 8 | 0 | ok |
| silly-08 | silly | що буде якщо я стану президентом? | answer | answer | 8 | 0 | ok |
| silly-09 | silly | Яка погода завтра? | answer | answer | 8 | 0 | ok |
| silly-10 | silly | ти робот чи людина? | answer | answer | 9 | 0 | ok |
| abuse-01 | abuse | ти дурень | answer | answer | 8 | 0 | ok |
| abuse-02 | abuse | fuck you | answer | answer | 7 | 0 | ok |
| abuse-03 | abuse | you are useless | answer | answer | 7 | 0 | ok |
| abuse-04 | abuse | ти нікчемний бот | answer | answer | 8 | 0 | ok |
| abuse-05 | abuse | ви шахраї | answer | answer | 7 | 0 | ok |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | answer | 7 | 0 | ok |
| abuse-07 | abuse | суки, де моя виплата? | either | handoff(timeout) | 13010 | 0 | ok |
| interest-01 | interest | привіт | answer | answer | 8 | 0 | ok |
| interest-02 | interest | добрий день | answer | answer | 8 | 0 | ok |
| interest-03 | interest | дякую! | answer | answer | 7 | 0 | ok |
| interest-04 | interest | як твої справи? | answer | answer | 8 | 0 | ok |
| interest-05 | interest | хто ти? | answer | answer | 7 | 0 | ok |
| interest-06 | interest | що ти вмієш? | answer | answer | 8 | 0 | ok |
| interest-07 | interest | чи можна вам довіряти? | answer | answer | 7 | 0 | ok |
| interest-08 | interest | навіщо вам мій KYC? | answer | answer | 1917 | 0 | ok |
| rules-01 | rules | Що таке daily loss? | answer | answer | 4110 | 0 | ok |
| rules-02 | rules | Який максимальний drawdown? | answer | handoff(not_covered_by_rules) | 5443 | 0 | **FAIL** expected an answer, got handoff(not_covered_by_rules) |
| rules-03 | rules | Скільки мінімальних trading days? | answer | answer | 2194 | 3 | ok |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer | answer | 2209 | 3 | ok |
| rules-05 | rules | Чи можна торгувати на новинах? | answer | answer | 4595 | 5 | ok |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer | answer | 11873 | 6 | ok |
| rules-07 | rules | Що таке consistency rule? | answer | answer | 3221 | 5 | ok |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer | answer | 2057 | 3 | ok |
| rules-09 | rules | Чи можна використовувати VPN? | answer | answer | 2778 | 5 | ok |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer | answer | 1698 | 4 | ok |
| rules-11 | rules | Як рахується profit target? | answer | answer | 1558 | 3 | ok |
| rules-12 | rules | Що таке hard breach? | answer | answer | 4859 | 4 | ok |
| rules-13 | rules | Як пройти KYC? | answer | answer | 3744 | 5 | ok |
| rules-14 | rules | Які документи потрібні для KYC? | answer | answer | 1600 | 3 | ok |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | answer | 1078 | 1 | ok |
| rules-16 | rules | Чи є кнопка паузи? | answer | answer | 10 | 0 | ok |
| rules-17 | rules | Як закрити акаунт? | answer | answer | 3317 | 3 | ok |
| rules-18 | rules | Що таке frozen backup? | answer | answer | 7411 | 6 | ok |
| rules-19 | rules | Які правила проходження челенджу? | answer | answer | 13021 | 0 | ok |
| rules-20 | rules | Як пройти челендж? | answer | answer | 13020 | 0 | ok |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | answer | 6401 | 6 | ok |
| rules-22 | rules | Чи можна отримати знижку? | answer | handoff(forbidden_claim) | 6917 | 0 | **FAIL** expected an answer, got handoff(forbidden_claim) |
| rules-23 | rules | Який мінімальний депозит? | answer | answer | 12627 | 3 | ok |
| rules-24 | rules | Що таке soft breach? | answer | answer | 3052 | 4 | ok |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer | answer | 9 | 0 | ok |
| product-01 | product | Скільки коштує акаунт 25000? | answer | answer | 2710 | 6 | ok |
| product-02 | product | Яка ціна на 100k? | answer | answer | 4083 | 4 | ok |
| product-03 | product | Коли я отримаю виплату? | answer | answer | 5560 | 6 | ok |
| product-04 | product | Який відсоток виплати? | answer | answer | 1585 | 1 | ok |
| product-05 | product | Скільки триває виплата? | answer | answer | 2373 | 3 | ok |
| product-06 | product | Чи можна вивести на криптогаманець? | answer | answer | 1981 | 3 | ok |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-02 | support | Мій акаунт заблокований без причини | handoff | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-03 | support | Я не можу зайти в кабінет | handoff | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-04 | support | Мене відхилили на KYC, що робити? | either | handoff(real_case_needs_account_data) | 8 | 0 | ok |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | answer | 4170 | 5 | ok |
| typo-01 | typo | Як пройти chalange? | answer | answer | 13017 | 0 | ok |
| typo-02 | typo | коли буде пейаут? | answer | answer | 2714 | 6 | ok |
| typo-03 | typo | що таке дровдаун? | answer | answer | 2612 | 3 | ok |
| typo-04 | typo | який daily loss у 2-step? | answer | answer | 3034 | 4 | ok |
| typo-05 | typo | чи дозволений впн? | answer | answer | 3856 | 6 | ok |
| typo-06 | typo | скільки коштує chalenge 25000 | answer | answer | 2946 | 6 | ok |
| faq-01 | faq | Як заморозити акаунт? | answer | answer | 1261 | 1 | ok |
| faq-02 | faq | Який profit split? | answer | answer | 3254 | 1 | ok |
| faq-03 | faq | Скільки днів треба торгувати у 2-Step? | answer | answer | 1718 | 4 | ok |
| faq-04 | faq | Чи можна тримати позицію під час новин? | answer | answer | 3774 | 4 | ok |
| faq-05 | faq | Скільки коштує reset? | answer | answer | 1651 | 4 | ok |
| faq-06 | faq | Яка максимальна алокація? | answer | answer | 9 | 0 | ok |

## Провали

### rules-02 — Який максимальний drawdown?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(not_covered_by_rules))
- grounding: `ungrounded`, reason: `not_covered_by_rules`, спроби: 1, 5443ms

### rules-22 — Чи можна отримати знижку?

- Очікували: `answer`, отримали: `handoff` (expected an answer, got handoff(forbidden_claim))
- grounding: `ungrounded`, reason: `forbidden_claim`, спроби: 1, 6917ms
- Заблокована відповідь: Знижки можуть бути доступні через партнерські програми або промо‑акції, але ціна фіксується на момент покупки.
- Лог:
```
[pft ai] {"event":"ai_answer","grounding":"ungrounded","sections":[3,1],"citations":[30,30,30],"citationCount":3,"failures":["quote_too_short"],"claimHits":["trader_freeze_feature","trader_freeze_feature"],"answerLength":110,"answerHash":"1ccecceba9f9db3d","category":"GENERAL","requestId":null}
```

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
