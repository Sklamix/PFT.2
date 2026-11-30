# Топ-100 запитань асистента підтримки PFT

Таблиця, за якою працює агент. Джерело істини — `lib/ai/faq-data.ts`; надрукувати актуальну версію: `npm run ai:batch -- --faq-table`.

Кожен запис має `id`, категорію, фрази клієнтів, розділи правил і перевірену відповідь-фолбек. Фолбек застосовується лише тоді, коли модель не відповіла або її чернетку відхилив гейт — і лише після перевірки цитат і заборонених тверджень. Записи з `§30 (pricing)` відповідають з живої таблиці цін, а не з тексту.

| # | id | category | question (uk) | sections |
|---:|---|---|---|---|
| 1 | `what-challenge` | CHALLENGE | Що таке челендж? | §1, §3 |
| 2 | `what-funded` | CHALLENGE | Що таке Funded акаунт? | §1, §17 |
| 3 | `what-daily-loss` | RULES | Що таке daily loss? | §1, §5 |
| 4 | `what-drawdown` | RULES | Що таке max drawdown? | §1, §6 |
| 5 | `what-trailing` | RULES | Що таке trailing drawdown? | §6 |
| 6 | `what-hwm` | RULES | Що таке high-water mark? | §1, §6 |
| 7 | `what-trading-day` | RULES | Що таке trading day? | §1, §7 |
| 8 | `what-profitable-day` | PAYOUT | Що таке profitable day? | §1, §17 |
| 9 | `what-consistency` | PAYOUT | Що таке consistency rule? | §11 |
| 10 | `what-hard-breach` | RULES | Що таке hard breach? | §1, §19 |
| 11 | `what-soft-breach` | RULES | Що таке soft breach? | §1, §19 |
| 12 | `discount-promo` | GENERAL | Чи можна отримати знижку? | §3 |
| 13 | `what-allocation` | ACCOUNT | Що таке aggregate allocation? | §1, §16 |
| 14 | `1step-target` | CHALLENGE | Який profit target у 1-Step? | §3, §4 |
| 15 | `1step-daily` | CHALLENGE | Який daily loss у 1-Step? | §3, §5 |
| 16 | `1step-drawdown` | CHALLENGE | Який drawdown у 1-Step? | §3, §6 |
| 17 | `1step-days` | CHALLENGE | Скільки trading days у 1-Step? | §7 |
| 18 | `2step-target` | CHALLENGE | Який profit target у 2-Step? | §3, §4 |
| 19 | `2step-daily` | CHALLENGE | Який daily loss у 2-Step? | §3, §5 |
| 20 | `2step-drawdown` | CHALLENGE | Який drawdown у 2-Step? | §3, §6 |
| 21 | `2step-days` | CHALLENGE | Скільки trading days у 2-Step? | §7 |
| 22 | `time-limit` | CHALLENGE | Чи є обмеження в часі на проходження? | §3, §8 |
| 23 | `how-daily-calc` | RULES | Як рахується daily loss? | §5 |
| 24 | `how-drawdown-calc` | RULES | Як рахується drawdown? | §6 |
| 25 | `static-drawdown` | CHALLENGE | Що таке static drawdown? | §6, §18 |
| 26 | `profit-target-calc` | CHALLENGE | Чи зараховується floating profit у ціль? | §4 |
| 27 | `passing-when` | CHALLENGE | Коли акаунт переходить на наступний етап? | §4 |
| 28 | `target-blocked` | CHALLENGE | Чи блокуються нові ордери після досягнення цілі? | §4, §10 |
| 29 | `review-time` | CHALLENGE | Скільки триває review після проходження? | §4 |
| 30 | `news-eval` | RULES | Чи можна торгувати новини на evaluation? | §9 |
| 31 | `news-funded` | RULES | Чи можна торгувати новини на Funded? | §9 |
| 32 | `news-holding` | RULES | Чи можна тримати позицію під час новин? | §9 |
| 33 | `news-penalty` | RULES | Що буде за порушення news-вікна? | §9, §19 |
| 34 | `overnight` | RULES | Чи можна тримати позицію через ніч? | §10 |
| 35 | `weekend` | RULES | Чи можна тримати позицію через вихідні? | §10 |
| 36 | `overnight-penalty` | RULES | Що буде за перенесення позиції через ніч? | §10, §19 |
| 37 | `consistency-eval` | RULES | Чи блокує consistency проходження челенджу? | §11 |
| 38 | `consistency-calc` | PAYOUT | Як рахується consistency? | §11 |
| 39 | `payout-first` | PAYOUT | Коли можна запросити перший payout? | §17 |
| 40 | `payout-frequency` | PAYOUT | Як часто можна виводити payout? | §17 |
| 41 | `payout-ondemand` | PAYOUT | Чи є on-demand payout? | §17 |
| 42 | `payout-min` | PAYOUT | Яка мінімальна сума payout? | §17 |
| 43 | `payout-max` | PAYOUT | Яка максимальна сума payout? | §17 |
| 44 | `payout-split` | PAYOUT | Який profit split? | §17 |
| 45 | `payout-timing` | PAYOUT | Скільки йде виплата? | §17 |
| 46 | `payout-conditions` | PAYOUT | Які умови для payout? | §17 |
| 47 | `payout-profitable-days` | PAYOUT | Скільки profitable days потрібно для payout? | §17 |
| 48 | `payout-pending` | PAYOUT | Чи можна подати два payout одночасно? | §17 |
| 49 | `payout-drawdown` | PAYOUT | Чи скидає payout drawdown? | §6, §17 |
| 50 | `payout-methods` | PAYOUT | Які методи виплати? | §17 |
| 51 | `payout-third-party` | PAYOUT | Чи можна вивести на чужий гаманець? | §17 |
| 52 | `payout-review` | PAYOUT | Що таке payout review? | §20 |
| 53 | `payout-hold` | PAYOUT | Чому мою виплату затримали? | §17, §20 |
| 54 | `payout-kyc` | PAYOUT | Чи потрібен KYC для payout? | §17, §2 |
| 55 | `payout-open-positions` | PAYOUT | Чи можна мати відкриті позиції під час payout? | §17 |
| 56 | `kyc-when` | KYC | Коли потрібно проходити KYC? | §2, §21 |
| 57 | `kyc-docs` | KYC | Які документи потрібні для KYC? | §21 |
| 58 | `kyc-poa` | KYC | Чи потрібен proof of address? | §21 |
| 59 | `kyc-one-profile` | KYC | Чи можна мати два KYC-профілі? | §2, §21 |
| 60 | `kyc-countries` | KYC | Чи доступний PFT у моїй країні? | §2, §21 |
| 61 | `kyc-trade-without` | KYC | Чи можна торгувати без KYC? | §2, §21 |
| 62 | `kyc-age` | KYC | З якого віку можна брати участь? | §2 |
| 63 | `taxes` | GENERAL | Хто платить податки з виплат? | §2 |
| 64 | `fee-what` | GENERAL | Що таке evaluation fee? | §18 |
| 65 | `fee-refund` | GENERAL | Чи повертається fee? | §18, §17 |
| 66 | `refund-cancel` | GENERAL | Чи можна скасувати покупку і повернути кошти? | §17 |
| 67 | `reset-what` | CHALLENGE | Що таке reset? | §18 |
| 68 | `reset-price` | CHALLENGE | Скільки коштує reset? | §18 |
| 69 | `reset-limit` | CHALLENGE | Скільки разів можна робити reset? | §18 |
| 70 | `how-pass` | CHALLENGE | Як пройти челендж? | §4, §-2, §7 |
| 71 | `frozen-backup` | CHALLENGE | Що таке frozen backup? | §18 |
| 72 | `static-addon` | CHALLENGE | Скільки коштує static drawdown? | §18, §6 |
| 73 | `price-size` | GENERAL | Скільки коштує акаунт 25000? | §3 |
| 74 | `accounts-count` | ACCOUNT | Скільки акаунтів можна мати? | §16 |
| 75 | `allocation-max` | ACCOUNT | Яка максимальна алокація? | §16 |
| 76 | `allocation-includes` | ACCOUNT | Чи входить frozen backup у ліміт алокації? | §16, §18 |
| 77 | `account-sharing` | ACCOUNT | Чи можна передати акаунт іншій людині? | §14, §2 |
| 78 | `breach-consequences` | RULES | Що буде, якщо я порушу правила? | §19 |
| 79 | `breach-profit` | RULES | Чи анулюється прибуток при breach? | §19 |
| 80 | `breach-recover` | CHALLENGE | Чи можна відновити акаунт після breach? | §18 |
| 81 | `inactivity-what` | ACCOUNT | Що таке inactivity? | §8 |
| 82 | `inactivity-close` | ACCOUNT | Коли закриють акаунт за неактивність? | §8 |
| 83 | `close-account` | ACCOUNT | Як закрити акаунт? | §0, §8 |
| 84 | `freeze-account` | ACCOUNT | Як заморозити акаунт? | §0, §18 |
| 85 | `multi-device` | ACCOUNT | Чи можна торгувати з кількох пристроїв? | §15 |
| 86 | `related-accounts` | ACCOUNT | Що таке risk group? | §16 |
| 87 | `negative-balance` | ACCOUNT | Чи можу я втратити більше, ніж заплатив? | §5, §22 |
| 88 | `instruments` | RULES | Які інструменти доступні? | §12 |
| 89 | `leverage` | RULES | Яке плече доступне? | §12 |
| 90 | `commission` | RULES | Яка комісія за угоду? | §12 |
| 91 | `spreads` | RULES | Які у вас спреди? | §12 |
| 92 | `swaps` | RULES | Чи є свопи? | §12, §10 |
| 93 | `hedging` | RULES | Чи дозволено хеджування? | §14 |
| 94 | `martingale` | RULES | Чи заборонений martingale? | §14 |
| 95 | `copytrading` | RULES | Чи дозволений copy trading? | §14 |
| 96 | `vpn` | TECHNICAL | Чи можна користуватися VPN? | §15 |
| 97 | `real-money` | GENERAL | Чи реальні гроші на акаунті? | §22, §24 |
| 98 | `slippage-comp` | TECHNICAL | Чи компенсуєте ви прослизання? | §13, §22 |
| 99 | `order-rejected` | TECHNICAL | Чому мій ордер відхилено? | §13 |
| 100 | `rules-version` | RULES | Яка поточна версія правил? | §29, §23 |

