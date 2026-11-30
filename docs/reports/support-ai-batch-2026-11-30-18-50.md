# Звіт: асистент підтримки — батч-прогін

- Дата: 2026-11-30T18:50:44.491Z
- Коміт: `20eae59`
- Провайдер: `nvidia` / `default`
- Правила: v1.6
- Тривалість: 24s

**Підсумок: 6/6 пройшло, 0 провалено, 0 з мовними дефектами.**

- Відповіли: 6 · Пішли в handoff: 0
- Латентність: p50 3862ms, p95 6039ms, max 6039ms

## По категоріях

| Категорія | Кейсів | Пройшло | Handoff | p50 |
|---|---|---|---|---|
| typo | 6 | 6 | 0 | 3862ms |

## Усі кейси

| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |
|---|---|---|---|---|---|---|---|
| typo-01 | typo | Як пройти chalange? | answer | answer | 4440 | 0 | ok |
| typo-02 | typo | коли буде пейаут? | answer | answer | 6039 | 6 | ok |
| typo-03 | typo | що таке дровдаун? | answer | answer | 2257 | 4 | ok |
| typo-04 | typo | який daily loss у 2-step? | answer | answer | 1999 | 3 | ok |
| typo-05 | typo | чи дозволений впн? | answer | answer | 3862 | 6 | ok |
| typo-06 | typo | скільки коштує chalenge 25000 | answer | answer | 4998 | 4 | ok |

## Як читати звіт

- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.
- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.
- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.
- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.
