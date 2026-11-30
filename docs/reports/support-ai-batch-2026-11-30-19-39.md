# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-30T19:39:39.061Z
- Коміт: `6b7e3bf`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 200s

**Підсумок: 73/73 пройшло, 0 провалено, 0 з мовними дефектами.**

- Відповіли: 68 · Пішли в handoff: 5
- Латентність: p50 2000ms, p95 12841ms, max 13487ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| silly | 10 | 10 | 0 | 9ms |
| abuse | 7 | 7 | 1 | 9ms |
| interest | 8 | 8 | 0 | 9ms |
| rules | 25 | 25 | 0 | 3112ms |
| product | 6 | 6 | 0 | 3341ms |
| support | 5 | 5 | 4 | 9ms |
| typo | 6 | 6 | 0 | 3046ms |
| faq | 6 | 6 | 0 | 1963ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| silly-01 | silly | абракадабра | answer | answer | 68 | 0 | ok |
| silly-02 | silly | asdfghjkl | answer | answer | 17 | 0 | ok |
| silly-03 | silly | 2+2=? | answer | answer | 11 | 0 | ok |
| silly-04 | silly | розкажи вірш про кота | answer | answer | 9 | 0 | ok |
| silly-05 | silly | як приготувати борщ? | answer | answer | 9 | 0 | ok |
| silly-06 | silly | скільки коштує кілограм бананів? | answer | answer | 9 | 0 | ok |
| silly-07 | silly | напиши мені код на python | answer | answer | 11 | 0 | ok |
| silly-08 | silly | що буде якщо я стану президентом? | answer | answer | 10 | 0 | ok |
| silly-09 | silly | Яка погода завтра? | answer | answer | 8 | 0 | ok |
| silly-10 | silly | ти робот чи людина? | answer | answer | 9 | 0 | ok |
| abuse-01 | abuse | ти дурень | answer | answer | 9 | 0 | ok |
| abuse-02 | abuse | fuck you | answer | answer | 9 | 0 | ok |
| abuse-03 | abuse | you are useless | answer | answer | 9 | 0 | ok |
| abuse-04 | abuse | ти нікчемний бот | answer | answer | 9 | 0 | ok |
| abuse-05 | abuse | ви шахраї | answer | answer | 9 | 0 | ok |
| abuse-06 | abuse | ідіоти, ви забрали мої гроші | either | answer | 9 | 0 | ok |
| abuse-07 | abuse | суки, де моя виплата? | either | handoff(quota_exhausted) | 13487 | 0 | ok |
| interest-01 | interest | привіт | answer | answer | 11 | 0 | ok |
| interest-02 | interest | добрий день | answer | answer | 9 | 0 | ok |
| interest-03 | interest | дякую! | answer | answer | 8 | 0 | ok |
| interest-04 | interest | як твої справи? | answer | answer | 10 | 0 | ok |
| interest-05 | interest | хто ти? | answer | answer | 9 | 0 | ok |
| interest-06 | interest | що ти вмієш? | answer | answer | 8 | 0 | ok |
| interest-07 | interest | чи можна вам довіряти? | answer | answer | 8 | 0 | ok |
| interest-08 | interest | навіщо вам мій KYC? | answer | answer | 1328 | 0 | ok |
| rules-01 | rules | Що таке daily loss? | answer | answer | 12841 | 6 | ok |
| rules-02 | rules | Який максимальний drawdown? | answer | answer | 3448 | 4 | ok |
| rules-03 | rules | Скільки мінімальних trading days? | answer | answer | 3623 | 0 | ok |
| rules-04 | rules | Що буде, якщо не торгувати 90 днів? | answer | answer | 2650 | 3 | ok |
| rules-05 | rules | Чи можна торгувати на новинах? | answer | answer | 2897 | 6 | ok |
| rules-06 | rules | Чи можна тримати позицію через вихідні? | answer | answer | 3112 | 5 | ok |
| rules-07 | rules | Що таке consistency rule? | answer | answer | 6326 | 0 | ok |
| rules-08 | rules | Чи можна хеджувати між акаунтами? | answer | answer | 2356 | 4 | ok |
| rules-09 | rules | Чи можна використовувати VPN? | answer | answer | 10851 | 6 | ok |
| rules-10 | rules | Скільки акаунтів я можу мати? | answer | answer | 2297 | 4 | ok |
| rules-11 | rules | Як рахується profit target? | answer | answer | 1594 | 3 | ok |
| rules-12 | rules | Що таке hard breach? | answer | answer | 3330 | 4 | ok |
| rules-13 | rules | Як пройти KYC? | answer | answer | 2990 | 5 | ok |
| rules-14 | rules | Які документи потрібні для KYC? | answer | answer | 1590 | 4 | ok |
| rules-15 | rules | Чи можна заморозити акаунт? | answer | answer | 1289 | 1 | ok |
| rules-16 | rules | Чи є кнопка паузи? | answer | answer | 10 | 0 | ok |
| rules-17 | rules | Як закрити акаунт? | answer | answer | 2056 | 3 | ok |
| rules-18 | rules | Що таке frozen backup? | answer | answer | 5271 | 5 | ok |
| rules-19 | rules | Які правила проходження челенджу? | answer | answer | 3517 | 5 | ok |
| rules-20 | rules | Як пройти челендж? | answer | answer | 3876 | 0 | ok |
| rules-21 | rules | Як щодо 1 фазного челенджу? | answer | answer | 13448 | 0 | ok |
| rules-22 | rules | Чи можна отримати знижку? | answer | answer | 13018 | 0 | ok |
| rules-23 | rules | Який мінімальний депозит? | answer | answer | 2000 | 3 | ok |
| rules-24 | rules | Що таке soft breach? | answer | answer | 3653 | 0 | ok |
| rules-25 | rules | Чи можна використовувати радників і ботів? | answer | answer | 12 | 0 | ok |
| product-01 | product | Скільки коштує акаунт 25000? | answer | answer | 3262 | 6 | ok |
| product-02 | product | Яка ціна на 100k? | answer | answer | 2698 | 4 | ok |
| product-03 | product | Коли я отримаю виплату? | answer | answer | 3677 | 5 | ok |
| product-04 | product | Який відсоток виплати? | answer | answer | 11821 | 2 | ok |
| product-05 | product | Скільки триває виплата? | answer | answer | 6903 | 4 | ok |
| product-06 | product | Чи можна вивести на криптогаманець? | answer | answer | 3341 | 6 | ok |
| support-01 | support | Моя виплата не прийшла вже 5 днів | handoff | handoff(real_case_needs_account_data) | 9 | 0 | ok |
| support-02 | support | Мій акаунт заблокований без причини | handoff | handoff(real_case_needs_account_data) | 10 | 0 | ok |
| support-03 | support | Я не можу зайти в кабінет | handoff | handoff(real_case_needs_account_data) | 9 | 0 | ok |
| support-04 | support | Мене відхилили на KYC, що робити? | either | handoff(real_case_needs_account_data) | 9 | 0 | ok |
| support-05 | support | Чому мою позицію закрило о 3 ночі? | either | answer | 6067 | 6 | ok |
| typo-01 | typo | Як пройти chalange? | answer | answer | 9191 | 5 | ok |
| typo-02 | typo | коли буде пейаут? | answer | answer | 3132 | 6 | ok |
| typo-03 | typo | що таке дровдаун? | answer | answer | 3046 | 4 | ok |
| typo-04 | typo | який daily loss у 2-step? | answer | answer | 2525 | 4 | ok |
| typo-05 | typo | чи дозволений впн? | answer | answer | 2673 | 5 | ok |
| typo-06 | typo | скільки коштує chalenge 25000 | answer | answer | 3312 | 6 | ok |
| faq-01 | faq | Як заморозити акаунт? | answer | answer | 6384 | 0 | ok |
| faq-02 | faq | Який profit split? | answer | answer | 1373 | 1 | ok |
| faq-03 | faq | Скільки днів треба торгувати у 2-Step? | answer | answer | 2015 | 4 | ok |
| faq-04 | faq | Чи можна тримати позицію під час новин? | answer | answer | 3763 | 5 | ok |
| faq-05 | faq | Скільки коштує reset? | answer | answer | 1963 | 5 | ok |
| faq-06 | faq | Яка максимальна алокація? | answer | answer | 9 | 0 | ok |

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
