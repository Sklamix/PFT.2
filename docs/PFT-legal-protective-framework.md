# PFT — захисний каркас договору: як це зроблено у FTMO, Topstep і The5ers

**Дата:** 1 грудня 2026
**Призначення:** дослідження + готові формулювання для counsel. Не юридична консультація.
**Джерела:** FTMO General T&C (PDF з cdn.ftmo.com), Topstep Terms of Use (оновлено 4 листопада 2026), The5ers T&C (оновлено 28 жовтня 2026).

---

## 0. Головне, перш ніж читати далі

Зробити «щоб ніхто нічого не зміг» — неможливо, і спроба це зробити робить становище гіршим. Реально досяжні чотири речі, і всі топ-фірми купують саме їх:

1. **Більшість претензій не виникає** — бо продукт з першого абзацу описаний як симуляція без гарантій результату.
2. **Ті, що виникають, розвалюються на порозі** — бо є обов'язок повідомити про збій, обов'язок мінімізувати наслідки і виключний засіб захисту.
3. **Ті, що виживають, економічно безглузді** — стеля відповідальності дорівнює сплаченому fee. Позиватися за $500, маючи стелю $500 і арбітраж у Делавері, ніхто не буде.
4. **Масштабування немає** — клас-екшн заборонено, тому одна невдоволена людина не перетворюється на 400.

І принципове розділення, яке варто тримати в голові: «зависло і я втратив можливість закрити угоду» — це **сервісний дефект**, і тут договір працює дуже добре. «Ви не віддали мені зароблені $8 000» — це **гроші клієнта**, і тут договір майже не працює: жодна стеля відповідальності не врятує від позову про привласнене, і це нормально. Топ-фірми захищаються виключно на першому фронті.

---

## 1. Що фактично роблять FTMO, Topstep, The5ers

| Механізм | FTMO (Чехія, EU-клієнти) | Topstep (США, Делавер) | The5ers (Ізраїль/UK) |
|---|---|---|---|
| Стеля відповідальності | сума fee за цим замовленням (§10.3) | більше з (1 міс. платежів) або **$100** (§12) | більше з (1 міс. платежів) або **$100** (§17.2) |
| «As is» | так, §10.1 | так, §11 | так + **«WITH ALL FAULTS»**, §16.2 |
| Немає гарантії безперебійності | так, §10.2.2 | так, §11 + §8 | так, §16.2 |
| Виключний засіб | відмова від договору або знижка (§14.2) | **припинити користування** (§12) | не виділено |
| Обов'язок повідомити про збій | **так, §14.1** | ні | ні |
| Комплейн-процедура з дедлайном | **30 календарних днів** (§14.3) | немає | немає |
| Наслідки чарджбеку | право припинити сервіс (§14.3) | інденміті (§26(d)) | **термінація + конфіскація** (§10.1.4) |
| Форум | суди Чехії, чеське право (§18) | **JAMS-арбітраж, Вілмінгтон + class waiver** (§22) | суди Тель-Авіва (§20) |
| Відмова від журі | — | так (§25) | — |
| Строк на претензію | немає (30 днів — лише на відповідь на скаргу) | немає | немає |
| Право відмови 14 днів (EU) | є, але **згасає з першою угодою** (§12.1) | — | 5 днів повний рефанд, далі лише кредит (§8) |

Два висновки з таблиці. По-перше, ніхто не намагається відповісти «ми не винні ніколи» — усі визнають відповідальність, але **обмежують її сумою fee**. По-друге, єдиний, хто системно закрив тему «зависло», — FTMO, і зробив це одним пунктом §14.1, а не десятьма дисклеймерами.

---

## 2. Сім механізмів за зростанням реальної ефективності

**1) Кваліфікація продукту.** «Усе симульоване, реальний капітал не виділяється, ми не брокер, депозитів не приймаємо». Це вбиває головну теорію позову — «ви втратили мої гроші на ринку». У PFT це вже є (terms §1), і це найцінніший абзац на сайті.

**2) AS-IS і відсутність гарантії безперебійності.** Прямо: сервіс надається «як є», без гарантії безперервної роботи, без гарантії виправлення дефектів. Формула Topstep §11 — еталон: no warranty that the service will be «uninterrupted or error-free, that defects will be corrected».

**3) Стеля = fee.** Не «ми не винні», а «наша сукупна відповідальність не перевищує суми, яку ти за нас заплатив». Це проходить у більшості правопорядків, бо це комерційно розумне обмеження, а не повне звільнення.

**4) Виключний засіб.** Topstep §12: якщо тобі щось не подобається — твій єдиний засіб це припинити користуватися сервісом. Звучить грубо, але саме це відсікає позови «я недоотримав».

**5) Обов'язок повідомити + обов'язок мінімізувати — найсильніший пункт у всій індустрії.** FTMO §14.1: якщо ти помітив технічну проблему, зобов'язаний негайно повідомити; **якщо після цього продовжив відкривати нові угоди, не дочекавшись відповіді, — відповідаєш за їх результат, навіть якщо на них вплинув той самий збій**. Це перетворює «у мене зависло і я втратив» на «ти знав про збій і продовжив торгувати — це твоє рішення». Один абзац закриває 80% майбутніх претензій про даунтайм.

**6) Комплейн-процедура з дедлайном.** FTMO §14.3: скарга — тільки письмово на пошту, відповідь протягом 30 днів, підтвердження в письмовій формі. Це дає тобі (а) контрольований канал замість публічного скандалу, (б) процесуальний аргумент «він не скористався процедурою», (в) для EU — обов'язкове посилання на ADR-орган і платформу ODR.

**7) Chargeback-наслідки.** FTMO §14.3 і The5ers §10.1.4: необґрунтована скарга щодо fee або спір через банк → право припинити сервіс і відмовити в майбутньому. Це не заборона чарджбеку (забороняти не можна), а наслідок.

**8) Форум.** Два робочі варіанти: арбітраж + class waiver (Topstep: JAMS, Вілмінгтон, витрати діляться, але програвший платить витрати переможця) або ексклюзивна підсудність судів своєї країни (FTMO, The5ers). Арбітраж сильніший проти дрібних позовів, але в EU для споживачів він часто недійсний — там працює лише ADR.

---

## 3. Де PFT стоїть зараз

| Механізм | Стан | Де |
|---|---|---|
| Симуляція, не брокер, не депозит | є | `terms` §1 |
| Обмеження непрямих збитків + стеля = fee | є, але без «sole remedy» | `terms` §8 |
| Немає гарантії безперебійності | **немає** | — |
| Технічні збої: обов'язок репорту, мінімізація | **немає** | — |
| Комплейн-процедура і дедлайн відповіді | **немає** | — |
| Інденміті | **немає** | — |
| Chargeback-наслідки | є, але м'яко: «can result in» | `refund-policy` §6 |
| Форум і право | заглушка «юрисдикція, де інкорпорована» | `terms` §10 |
| Строк на претензію | **немає** | — |

Тобто діра рівно там, де ти й сказав: про «зависло» в договорі не написано нічого, крім загального «ми не відповідаємо за недоступність платформи» в §8. Цього мало — немає процедури, немає обов'язку повідомити, немає наслідків.

---

## 4. Готовий текст (EN) — шість секцій, яких бракує

Вставити в `app/legal/terms/page.tsx`. Нумерація умовна, під поточну структуру.

### 4.1. Service availability

> **8. Service availability**
>
> The platform is provided on an "as is" and "as available" basis. We do not warrant that the platform, the terminal, the price feed or any related service will be uninterrupted, timely, error-free, or free of defects, or that any defect will be corrected. Access may be suspended, restricted or interrupted for maintenance, upgrades, capacity limits, failures of third-party infrastructure (including hosting, market-data and payment providers), or causes beyond our reasonable control.
>
> You acknowledge that simulated trading depends on software, networks and third-party data, and that interruptions, delays and inaccurate prices can occur. You are responsible for assessing whether the platform is functioning correctly before you open, modify or close a position, and for keeping your own records of your activity.

### 4.2. Technical issues, reporting and mitigation (ядро захисту)

> **9. Technical issues and your duty to report them**
>
> If you experience a technical issue, defect, delay or pricing error, you must report it to us promptly at support@professionalfundedtrader.com, identifying your account, the instrument, and the date and time of the issue. We will acknowledge the report and investigate it.
>
> You must take reasonable steps to limit your exposure while an issue is unresolved, including refraining from opening new positions or increasing exposure on the affected account.
>
> **If you continue trading, or open new positions, after observing an issue and before we have confirmed that it is resolved, you accept full responsibility for the outcome of those trades, including any loss, missed target, drawdown breach or rule violation caused by the issue.** We are not liable for consequences that a reasonable trader could have avoided by not trading on a platform they knew or suspected to be malfunctioning.
>
> Where a technical issue on our side prevents a purchase from being fulfilled, we will repair the purchase or refund it in full. That is the extent of our obligation in respect of a technical failure.

### 4.3. Complaints

> **10. Complaints**
>
> If you are dissatisfied with any aspect of the service, you must first contact us at support@professionalfundedtrader.com and give us the opportunity to resolve it. We will confirm receipt in writing and aim to respond within 30 calendar days.
>
> A complaint does not suspend your obligations under these terms, and does not entitle you to withhold payment, to continue trading on an affected account, or to open a payment dispute before we have responded.
>
> If you are a consumer resident in the European Union, you may also refer a dispute to a competent out-of-court dispute resolution body. We will tell you which body is competent for us on request, and we will respond to any request from that body within 20 working days. Using out-of-court dispute resolution does not prevent you from bringing proceedings before a court.

**Увага:** посилання на «European Commission online dispute resolution platform» не використовувати — платформу закрито 21 липня 2025 року (Regulation (EU) 2024/3228 скасував Regulation (EU) 524/2013). Замість неї — конкретний національний ADR-орган. Нова рамка: Directive (EU) 2025/2647 від 16 грудня 2025, чинна з 19 січня 2026, транспозиція до 20 березня 2028, застосування з 20 вересня 2028. Вона розширює ADR на третіх країн, що спрямовують діяльність на ЄС, на цифрові послуги й на переддоговірні спори, та зобов'язує відповідати ADR-органу протягом 20 робочих днів.

### 4.4. Chargebacks and payment disputes

> **11. Chargebacks and payment disputes**
>
> If you dispute a payment with your bank or payment provider (a chargeback, reversal or similar procedure) in respect of a fee that is non-refundable under these terms and the Refund Policy, we may suspend or close your account, cancel any pending payout, and decline to provide services to you in future, in addition to any other remedy available to us.
>
> You agree to reimburse the fees, charges and costs we incur as a result of a chargeback that is resolved against you, including the payment provider's dispute fee.

### 4.5. Indemnity

> **12. Indemnity**
>
> You agree to indemnify and hold us harmless against any loss, liability, cost or expense (including reasonable legal fees) arising from: (a) your breach of these terms or of the Evaluation Rules; (b) your misuse of the platform; (c) any claim by a third party relating to your account, your identity documents or your payment method, including any chargeback; and (d) any statement you publish about us that is untrue or misleading.
>
> We may take over the defence of any such claim at your expense, and you may not settle it without our written consent.

### 4.6. Time limit and dispute resolution

> **15. Time limit for claims**
>
> To the extent permitted by applicable law, any claim arising out of or in connection with these terms or with an evaluation must be brought within **24 months** of the date on which you first knew, or ought reasonably to have known, of the facts giving rise to it.
>
> This clause does not shorten any period that the law applicable to you requires us to allow, and it does not apply to a consumer where the law of the consumer's country of residence does not permit a contractual time limit of this kind.
>
> **17. Governing law, jurisdiction and dispute resolution**
>
> These terms are governed by the laws of **[jurisdiction of incorporation of PFT Ltd]**, and any dispute is subject to the exclusive jurisdiction of the courts of that jurisdiction, subject to the next paragraph.
>
> Nothing in this clause affects your right, as a consumer, to bring proceedings in the courts of the country in which you reside, or to use out-of-court dispute resolution under clause 10. **We do not require you to submit any dispute to arbitration, and no dispute under these terms is subject to mandatory arbitration.**

---

## 5. Чого не робити — бо обернеться проти тебе

**Не писати «ми не відповідаємо ні за що».** У EU така клауза визнається несправедливою і вилітає цілком, а тлумачиться потім contra proferentem — тобто проти того, хто її написав. Ти втрачаєш навіть те обмеження, яке суд визнав би.

**Не копіювати заборону на публічні скарги і конфіскацію нарахованого прибутку** (The5ers §10.1: «defamatory, disparaging or harmful statements» = fundamental breach, no refund, forfeiture of accrued profits). Це та сама клауза, яка перетворює спір про $300 на публічний пост із 200 тисячами переглядів і на скаргу регулятору. Юридично вона майже ніколи не спрацьовує, а репутаційно коштує дорого.

**Не змінювати правила заднім числом** для вже куплених акаунтів. У тебе в rulebook уже є «no acquired right» — цього достатньо для майбутніх змін; ретроактивність — це саме те, що робить позов виграшним.

**Не ставити стелю нижче за прямі гроші клієнта.** Стеля = fee працює для сервісних дефектів. Для «не віддали зароблене» вона не працює і не повинна — інакше ти виглядаєш як компанія, яка заздалегідь готувалася не платити.

---

## 6. Рішення, ухвалені 1 грудня 2026

### 6.1. EU-клієнти: так, правила застосовуються

**Рішення: вважаємо EU-ринок цільовим і пишемо під нього.**

Підстави, а не припущення: рушій рахує добовий ліміт від 00:00 Europe/Berlin; rulebook прив'язує новини й сесії до CE(S)T; єдине обмеження за країнами — санкційні юрисдикції, тобто резидент ЄС не блокується нічим; ціни в USD, але це не змінює застосовного споживчого права. Отже будь-який покупець-резидент ЄС уже зараз підпадає під EU consumer law, навіть якщо ти про це не писав.

Що зроблено:
- **14-денне право відмови**, яке згасає з першою симульованою угодою (terms §12, refund-policy §2). Це легальний спосіб зробити fee незворотним: не «ми не повертаємо», а «ти сам попросив почати негайно».
- **ADR-посилання** замість мертвої ODR-платформи (terms §10).
- **Savings clause + severability**: несправедлива умова відсікається точково, решта договору живе (terms §12, останній абзац). Без цього один поганий пункт тягне за собою весь документ.

### 6.2. Суди, не арбітраж

**Рішення: ексклюзивні суди + окреме застереження для споживачів. Арбітражу немає.**

Причина не в юридичній моді, а в аудиторії: CET-рушій, CE(S)T-правила, крипто-виплати, підтримка uk/ru/en — це EU/CIS-first, а не US. Арбітражна клауза проти споживача ЄС регулярно визнається недійсною, а в частині країн — необов'язковою для споживача взагалі. Отримати частково мертвий пункт гірше, ніж не мати його: він показує, що документ скопійований, і дає привід перевіряти решту.

Практично: governing law + ексклюзивні суди для business-користувачів; для споживача — його домашній суд і ADR. Якщо з'явиться US-маркетинг — додається окремий US-аддендум з арбітражем і class waiver, а не зміна глобальної клаузи.

### 6.3. Строк на претензію: 24 місяці

**Рішення: 24 місяці, з двома запобіжниками.**

12 місяців проти споживача ЄС — це саме та умова, яку найлегше визнати несправедливою (вона ускладнює доступ до суду), тобто вона з великою ймовірністю не доживе до розгляду. 24 місяці ближче до статутних строків (у Чехії та Німеччині — 3 роки), тому виглядає як розумне обмеження, а не як спроба відсікти позови.

Запобіжники в тексті: (а) «to the extent permitted by applicable law»; (б) пряме виключення для споживача, якщо його право не дозволяє договірного скорочення. Без них пункт не має сенсу — він і так не застосується.

### 6.4. Що досі не вирішено і чому

**Юрисдикція та ентіті.** У §17 стоїть плейсхолдер `[jurisdiction of incorporation of PFT Ltd]`. Це єдина річ, яку неможливо вивести з коду: ні company number, ні registered office, ні країни реєстрації немає ні в репозиторії, ні в документації — питання відкрите з 27 жовтня (`docs/PFT-launch-qa.md` §4.2, питання 1). Вигадувати юридичний факт не можна: невірно названа юрисдикція гірша за плейсхолдер, бо виглядає як чинна умова.

Поки плейсхолдер стоїть — сторінка лишається Draft + noindex, і це правильно.

---

## 7. Джерела

- FTMO — General Terms and Conditions: `cdn.ftmo.com` (PDF, §10 disclaimer, §12 withdrawal, §14 technical issues/complaints, §17 ADR, §18 governing law).
- Topstep — Terms of Use, оновлено 4 листопада 2026: §8 availability, §11 disclaimer, §12 limitation, §22 arbitration + class waiver, §23 force majeure, §25 jury waiver, §26 indemnification.
- The5ers — Terms and Conditions, оновлено 28 жовтня 2026: §8 refunds, §10 termination, §14 risks, §16 disclaimers, §17 limitation, §19–20 governing law (Tel Aviv courts).
