# Звіт воркера: клієнтський AI-асистент підтримки (2026-11-29)

Виконано за `docs/support-ai-worker-prompt.md`. Вихідна точка — звіт
`support-ai-batch-2026-11-29-12-48.md` (60/61, єдиний провал `rules-06`).

## 1. Діагностика (§6) перед будь-якою правкою

```
npx tsx scripts/ai-support-batch.ts --only=rules-06 --report      # 3 запуски
```

Усі три запуски дали `handoff(unavailable)`, у логах —
`detail: invalid_json_text`, `contentLength: 691`. Попередній звіт мав інший
режим того самого кейсу: `grounding: ungrounded`, `failures: ["quote_not_found"]`
після 15 с і трьох чернеток.

Сирий текст через `generateWithNvidia(..., { parse: logger })` показав дві
незалежні причини:

```
ATTEMPT 1: {"answer":"Позиції не можна переносити...","details":[6 bullets],
  "citations":[{"section":10, quote:"Усі позиції ... не дозволené."}]}
ATTEMPT 2: ... "citations":[{"section":10, quote:"Усі позиції ..."}]
```

1. Модель писала ключ як `quote":` (без відкриваючої лапки), а в кінці — зайву
   лапку перед `}`. `extractJsonObject` не знаходив збалансованого об'єкта →
   `invalid_json_text` на обох спробах.
2. Успішно розпаршені відповіді містили переказане речення → `quote_not_found`.

Обидва режими — клас §5.7 (переписана цитата), а не послаблений claim-guard
(`claimHits: []` у кожному лозі).

## 2. Фікси (окремі коміти)

| Коміт | Фікс | Симптом → причина → виправлення → тест |
| --- | --- | --- |
| `2c92baf` | `fix(support-ai): cite source lines by ID instead of retyping quotes` | Довгі рядки rulebook модель переказувала й ламала JSON. Додано стабільні ID `[S10-3]` перед кожним рядомком фактів; `parseCitations` зберігає ID-токени, `resolveCitationIds` розкладає їх у точний вихідний рядок **до** незмінного `verifyCitations`. Тест: 82/82 `test:ai-grounding`, `rules-06` — 4/4 живі прогони за 1–3 с. |
| `ba606bd` | `fix(support-ai): only give IDs to quotable source lines` | Повний корпус показав новий режим: ID на коротких bullets (наприклад KYC) розкладалися у рядки коротші за `MIN_QUOTE_CHARS` → `quote_too_short`. Рендер і резолвер тепер пропускають такі рядки й рахують нумерацію однаково. Гейт не змінено. Тест: 83/83 `test:ai-grounding`, п'ять раніше проблемних кейсів — ok. |

**Гейт не послаблено:** `verifyCitations`, `MIN_QUOTE_CHARS`, `MAX_CITATIONS`,
claim-guard і `repairCitations` лишилися незмінними. ID — це механічна підміна
токена на дослівний текст джерела, тому аудит лишається правдивим.

## 3. Повний корпус (§6.5)

| Прогін | Результат | Коментар |
| --- | --- | --- |
| перший після фіксу ID | 51/61 | виявив `quote_too_short` на коротких рядках → другий фікс |
| другий | 56/61 | решта — таймаути/`unavailable`/`resolved=false` |
| фінальний | **58/61** | p50 1481 ms, p95 10264 ms, max 13010 ms |

Фінальний звіт: `docs/reports/support-ai-batch-2026-11-29-13-24.md`.

Фінальні 3 провали:
- `rules-05`, `rules-14` — `timeout` (дві спроби по 8 с вичерпали бюджет);
- `rules-01` — модель повернула `resolved=false` (`not_covered_by_rules`), хоча
  §5 є в фактах.

Усі три проходять при окремому запуску (`--only=`): це недетермінованість
провайдера під навантаженням партії, а не дефект гейту чи роутера. Один мовний
дефект у `rules-21` — модель написала `1-FAZ… CHELENJ` (mixed-script); у
попередньому контрольному прогоні таких дефектів не було.

## 4. Перевірки (§10)

| Команда | Результат |
| --- | --- |
| `npm run test:ai-grounding` | ✅ 83/83 |
| `scripts/ai-support.test.ts` (окремо) | ✅ 51 pass / 0 fail / 10 skipped (DB-гейт) |
| `npm run test:support-ui` | ✅ 15/15 |
| `npm run test:ai-support` | ⚠️ падає в `scripts/lib/mock-module.ts:30` (`ERR_INVALID_ARG_VALUE: options.exports` + `options.namedExports`) — існувало до цієї роботи |
| `npm run test:diagnostics` | ⚠️ та сама помилка module mock |
| `npx eslint lib/ai components/support scripts/ai-*.ts` | ✅ 0 errors; 3 warnings у `components/support/trader-support-view.tsx` (не в файлах цих фіксів) |
| `npx tsc --noEmit` | ✅ для файлів цієї роботи помилок немає; паралельні зміни в `app/auth`, `components/checkout-modal`, `lib/certificates` дають сторонні помилки типу перевірки |

## 5. Свідомо не зроблено

- Не додано Gemini/іншого провайдера, не змінено `components/support/*`.
- Не послаблено гейт цитат, claim-guard і не додано винятків без прикладу.
- Не робилось `git push`/deploy — промпт не містить явної вимоги пушу, а це
  зовнішній ефект.
- Не «виправлялись» недетерміновані таймаути NVIDIA збільшенням бюджету: це
  підвищило б p95 понад клієнтський дедлайн і не стосується двох закритих класів.
