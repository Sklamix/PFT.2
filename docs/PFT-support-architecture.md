# Архітектура підтримки PFT та база знань

Дата: 2026-11-30. Документ описує, **що саме ми будемо реалізовувати**, щоб зробити вікно підтримки як у конкурента, але з нашим безкоштовним ШІ-агентом і збереженням усіх запобіжників.

---

## 1. Цілі та межі

### Цілі

1. Віджет підтримки доступний **на лендінгу (без входу) і в застосунку**.
2. Три основні дії, як у конкурента: **Ask a question**, **FAQs**, **Messages**.
3. Відповіді дає наш ШІ-агент на безкоштовних моделях, але **тільки в межах rulebook**.
4. Будь-який персональний або регульований випадок (KYC, виплата, бріч, пароль) — перехід до людини.
5. Знань очікується стільки, скільки вже перевірено: 100 FAQ + rulebook + живі ціни.

### Межі ( що НЕ робимо )

- Не замінюємо ядро `lib/ai/support-chat.ts` готовою платформою.
- Не даємо агенту виконувати дії з грошима, статусами, KYC чи блокуваннями.
- Не зберігаємо в базі знань персональні дані трейдерів.
- Не копіюємо бренд/аватарів конкурента — тільки UX-патерн.

---

## 2. Загальна архітектура

```mermaid
flowchart TB
    subgraph Client["Клієнт"]
        W["SupportWidget<br/>Launcher + Home / Ask / FAQs / Messages"]
        D["/dashboard/support<br/>наява активна скринька"]
        S["Staff PWA<br/>support-app"]
    end

    subgraph API["Next.js API (наявне + нове)"]
        C1["POST /api/support/ai/chat<br/>20 чатів/год, idempotency"]
        C2["POST /api/support/ai/visitor-chat<br/>гостьовий режим, IP-ліміт"]
        C3["GET /api/support/ai/faqs<br/>пошук по базі знань"]
        C4["POST /api/support/ai/feedback<br/>CSAT"]
        T["/api/support/tickets<br/>+ /api/admin/support/*"]
    end

    subgraph Core["Ядро агента (без змін логіки)"]
        O["support-chat.ts<br/>оркестрація"]
        R["grounding.ts + rulebook.generated.json<br/>дослівні цитати [S10-3]"]
        F["faq.ts / faq-data.ts<br/>100 запитів, deterministic fallback"]
        G["claim-guard.ts<br/>заборона вигаданих тверджень"]
        H["isPersonalCase / handoff<br/>підтвердження людиною"]
    end

    subgraph Providers["Безкоштовні провайдери (новий шар)"]
        P1["Gemini Free<br/>gemini-3.5-flash-lite<br/>основний"]
        P2["Groq Free<br/>qwen/qwen3.8-27b<br/>резервний"]
        P3["NVIDIA NIM<br/>опційний"]
    end

    subgraph Data["Дані"]
        DB[("PostgreSQL / Prisma<br/>SupportTicket, SupportMessage,<br/>AiSupportRequest, FaqArticle,<br/>SupportFeedback, VisitorSession")]
        KB[("База знань<br/>rulebook + FAQ + статті<br/>версія / provenance")]
        PR["loadSupportPricing()<br/>живі ціни, не кешуються"]
    end

    W --> C1 & C2 & C3 & C4
    D --> C1 & T
    C1 & C2 --> O
    C3 --> KB
    C4 --> DB
    O --> F --> R --> G --> H
    O --> P1
    O -. failover .-> P2
    O -. опційно .-> P3
    H --> T --> DB
    T --> S
    KB --> DB
    O --> PR
```

---

## 3. Компоненти та що змінюється

| Компонент | Стан | Що робити |
|---|---|---|
| `lib/ai/support-chat.ts` | ✅ Є | Не чіпати логіку. Додати лише викличний `provider` у відповідь для метрик |
| `lib/ai/provider.ts` | ⚠️ Є | Розширити `AI_PROVIDER=gemini\|groq\|nvidia`; дефолт — Gemini |
| `lib/ai/gemini.ts` | ⚠️ Є | Змінити дефолтну модель на `gemini-3.5-flash-lite` |
| `lib/ai/nvidia.ts` | ✅ Є | Залишити |
| `lib/ai/groq.ts` | 🆕 Новий | OpenAI-сумісний адаптер, budget ~6k символів, JSON-контракт як у Gemini |
| `lib/ai/provider-reliability.ts` | ⚠️ Є | Додати failover на інший провайдер при `quota_exhausted` / `unavailable` |
| `components/support/support-widget.tsx` | 🆕 Новий | Плаваючий віджет: Home / Ask / FAQs / Messages |
| `components/support/faq-browser.tsx` | 🆕 Новий | Пошук і перегляд статей, «Was this helpful?» |
| `app/api/support/ai/faqs/route.ts` | 🆕 Новий | Список/пошук опублікованих статей |
| `app/api/support/ai/visitor-chat/route.ts` | 🆕 Новий | Гостьові питання, без.userId, жорсткий ліміт |
| `app/api/support/ai/feedback/route.ts` | 🆕 Новий | CSAT оцінка |
| `prisma/schema.prisma` | ⚠️ Є | Додати 4 моделі (розділ 5) |
| `/api/admin/support/metrics` | ⚠️ Є | Додати AI-метрики (розділ 9) |

---

## 4. Потік запиту (що відбувається після «Ask a question»)

1. Клієнт надсилає `message`, `history` (6 останніх ходів), `idempotencyKey`.
2. API перевіряє сесію/гостьовий ліміт, розмір тіла, ключ ідемпотентності.
3. `handleSupportChatOnce()` виконує детерміновані кроки **до** виклику моделі:
   - живі ціни (`loadSupportPricing`),
   - пошук по 100 FAQ,
   - маршрути `socialReply`, `isPersonalCase`, `isAbusive`, `isOffTopic`,
   - вибір розділів rulebook (до 5 секцій, 12k символів).
4. Виклик основного провайдера (Gemini Free). При `429`/timeout/unavailable — **новий** failover до Groq Free з урізаним контекстом.
5. Механічні ворота: перевірка цитат (≥20 символів, дослівно) і `findForbiddenClaims()`. При провалі — до 3 перегенерацій.
6. Якщо відповідь відбулася — повертаємо `answer + citations + provider`; пишемо `SupportMessage(senderType: AI, metadata: {sources, provider, model, latencyMs})`.
7. Якщо ні — повертаємо `handoffReason`; агент показує картку підтвердження; після згоди створюється/перевикористовується тікет `Support chat:` із `SupportBrief`.
8. Клієнт може оцінити відповідь (`SupportFeedback`). Оцінка не впливає на модель напряму — це дані для аналізу.

**Інваріант:** жоден крок не має права змінювати рахунок, статус тікета чи дані KYC, окрім створення тікета за явної згоди.

---

## 5. Модель даних (доповнення до Prisma)

```prisma
/// Публічна стаття бази знань для вкладки FAQs та Help Center.
model FaqArticle {
  id           String   @id @default(cuid())
  slug         String   @unique
  category     SupportCategory
  title        String
  summary      String
  body         String                       // Markdown
  locale       String   @default("uk")      // uk | ru | en | es
  status       String   @default("DRAFT")   // DRAFT | PUBLISHED | ARCHIVED
  version      Int      @default(1)
  /// Посилання на рядки rulebook: джерело не може "заблукати".
  cites        Json?                        // [{section, contains}]
  faqId        String?                      // зв'язок із lib/ai/faq-data.ts (id)
  effectiveFrom DateTime?
  reviewedAt   DateTime?
  publishedAt  DateTime?
  createdById  String?
  updatedById  String?
  views        Int      @default(0)
  helpful      Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  revisions    KnowledgeRevision[]
  @@index([status, category])
  @@index([locale, status])
}

/// Аудит змін бази знань: хто і коли змінив відповідь.
model KnowledgeRevision {
  id         String   @id @default(cuid())
  articleId  String
  article    FaqArticle @relation(fields: [articleId], references: [id], onDelete: Cascade)
  version    Int
  snapshot   Json                           // повний body + cites на момент публікації
  authorId   String?
  reason     String?
  createdAt  DateTime @default(now())

  @@unique([articleId, version])
}

/// CSAT/оцінка відповіді агента або статті.
model SupportFeedback {
  id         String   @id @default(cuid())
  rating     Int                            // 1..5
  comment    String?
  ticketId   String?
  messageId  String?
  articleId  String?
  userId     String?
  visitorHash String?                       // для гостьового режиму
  createdAt  DateTime @default(now())

  @@index([createdAt])
  @@index([articleId])
}

/// Гостьовий режим: лімітуємо за хешем сесії, без PII.
model SupportVisitorSession {
  id           String   @id @default(cuid())
  tokenHash    String   @unique             // sha256(sessionToken)
  locale       String   @default("uk")
  landingPage  String?
  messageCount Int      @default(0)
  createdAt    DateTime @default(now())
  expiresAt    DateTime

  @@index([expiresAt])
}
```

Існуючі поля лишаємо: `SupportMessage.metadata` уже зарезервований під AI-відповіді — тепер туди пишемо `{ sources, citations, provider, model, confidence, latencyMs, faqId }`.

---

## 6. База знань: структура та правила

### 6.1 Джерела істини (пріоритет)

1. `docs/PFT-rulebook-v1.md` → `lib/rules/rulebook.generated.json` — правила викликів, breach, payout, KYC.
2. `loadSupportPricing()` — ціни лише в реальному часі, **ніколи не кешуються в тексті**.
3. `lib/ai/faq-data.ts` — 100 перевірених інтентів із посиланнями на rulebook.
4. `FaqArticle` — публічні формулювання тих самих фактів для вкладки FAQs.

### 6.2 Таксономія (співпадає з `SupportCategory`)

| Категорія | Запитів у FAQ | Типові теми | Для віджета |
|---|---:|---|---|
| RULES | 28 | правила, breach, drawdown, staging |chip «Правила» |
| CHALLENGE | 23 | етапи, розміри, продовження | «Виклики» |
| PAYOUT | 21 | виплати, методи, терміни | «Виплати» |
| ACCOUNT | 12 | доступ, пароль, налаштування | «Акаунт» |
| KYC | 7 | верифікація, документи, Didit | «Верифікація» |
| GENERAL | 6 | загальні питання | «Загальне» |
| TECHNICAL | 3 | термінал, вхід, помилки | «Технічне» |
| **Разом** | **100** | | |

### 6.3 Схема однієї статті

```ts
type KnowledgeEntry = {
  id: string             // стабільний slug
  category: SupportCategory
  intent: string         // про що насправді питають
  asks: string[]         // варіанти формулювань для пошуку
  keys?: string[]        // ключові слова для однослівних запитів
  sections: number[]     // розділи rulebook, куди дивитися
  cites: { section: number; contains: string }[] // дослівний якір
  answer?: { uk: string; ru: string; en: string }
  title: string          // для UI FAQs
  summary: string        // короткий опис у списку
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  version: number
  effectiveFrom?: Date
  reviewedAt?: Date
}
```

### 6.4 Правила контенту (жорсткі)

- Стаття не може стверджувати правило, якого немає в rulebook. Кожне твердження має `cites`.
- Ціни й акції не пишемо в статтях — тільки посилання на живий source.
- Відповідь про персональний випадок завжди закінчується переходом до людини.
- Зміна rulebook інвалідує всі статті, які посилаються на змінений розділ: генеруються нові `KnowledgeRevision` і потрібне повторне рев'ю.
- Мови: uk/ru/en (.es — окрема черга); переклад не може додавати нові факти.
- Життєвий цикл: `DRAFT → review (ops) → PUBLISHED → перегляд через 90 днів → ARCHIVED`.

---

## 7. Специфікація віджета ( parity з конкурентом )

### Візуал

- Плаваюча кнопка внизу справа на лендінгу й у застосунку; на мобільному — повноекранний лист.
- Темно-синій header (`#0B1F4B`-подібний), рядок аватарів команди, кнопка закриття.
- Привітання локалізоване: «Hi there 👋 How can we help?» / «Вітаємо 👋 Чим допомогти?».
- Бренд PFT, не копіюємо аватари й логотип конкурента.

### Екрани

| Tab | Вміст | Джерело даних |
|---|---|---|
| **Home** | Поле «Ask a question» + 4–6 популярних запитань + плитки «FAQs» і «Messages» | `faq-data.ts`, `/api/support/ai/faqs` |
| **Ask** | Діалог: бульбашки трейдера/бота, індикатор набору, розгортувані «Sources [S10-3]», кнопка «Talk to a human» | `/api/support/ai/chat` |
| **FAQs** | Пошук, чіпи 7 категорій, стаття, «Was this helpful?» | `/api/support/ai/faqs`, `/api/support/ai/feedback` |
| **Messages** | Список тікетів користувача зі статусом, перехід до тікета | `/api/support/tickets` |

### Поведінка

- Гость на лендінгу може поставити питання; перед створенням тікета — прохання залишити email/увійти.
- Повторне натискання «Send» блокується; `idempotencyKey` перевикористовується при невизначеній помилці (уже є в `support-assistant.tsx`).
- При відмові моделі — не «мимрити»: показуємо фактичну причину й картку підтвердження handoff.
- Keyboard/focus trap, `aria-live` для відповідей, 1000 символів на повідомлення.

---

## 8. Нові API-контракти

### `GET /api/support/ai/faqs?category=PAYOUT&q=...&locale=uk`
```json
{ "items": [{ "id": "payout-timing", "title": "...", "summary": "...", "category": "PAYOUT", "cites": [...] }], "total": 21 }
```

### `POST /api/support/ai/visitor-chat`
```json
{ "message": "...", "locale": "uk", "sessionToken": "...", "idempotencyKey": "..." }
```
Відповідь — як у `/api/support/ai/chat`, але `handoff` вимагає email; без нього повертається `handoffUrl` на логін. Ліміт: 10 повідомлень/год на сесію + 60/год на IP.

### `POST /api/support/ai/feedback`
```json
{ "rating": 5, "messageId": "...", "articleId": "...", "comment": "..." }
```

---

## 9. Метрики та спостережливість

| Метрика | Для чого |
|---|---|
| `ai_answer_rate`, `ai_handoff_rate` | Якість агента |
| `ai_gate_failure_rate` (citations / forbidden claims) | Чи не почав модель вигадувати |
| `provider_429_total`, `provider_failover_total` | Чи вистачає безкоштовних квот |
| `ai_p95_latency_ms` | Чи вкладаємося в 20 с клієнта |
| `faq_hit_rate`, `faq_helpful_rate` | Що треба додати в базу знань |
| `csat_avg` | Загальна оцінка |

Тривоги: відкриття circuit breaker, `429` понад 5% запитів, падіння answer rate на 10 п.п. за день.

---

## 10. План впровадження

| Фаза | Що робити | Критерій готовності |
|---|---|---|
| **0. Термінова (до 01.12.2026)** | `GEMINI_MODEL=gemini-3.5-flash-lite`; перевірити квоти в AI Studio | Тести `test:ai-grounding`, `test:ai-support` проходять |
| **1. Безкоштовні провайдери (2–3 дні)** | Groq адаптер, cross-provider failover, окремий context budget | При симуляції 429 від Gemini відповідь приходить від Groq; жодного forbidden claim |
| **2. Віджет (1–2 тижні)** | Launcher, Home/Ask/FAQs/Messages, гостьовий режим, DB-міграції | Віджет працює на лендінгу й у кабінеті; тікет створюється тільки після згоди |
| **3. База знань (2–3 тижні)** | `FaqArticle`, `KnowledgeRevision`, редактор в адмінці, Help Center, CSAT | 100 FAQ перенесені, версії аудируються, стаття з зміненим rulebook позначена як прострочена |
| **4. Опційно** | ChatterMate/Dify для WhatsApp/Telegram або візуального редактора | Лише якщо з'явилася вимога омніканалу |

---

## 11. Ризики

| Ризик | Мітигація |
|---|---|
| Безкоштовні квоти закінчуються | Два провайдери + детермінований FAQ fallback + handoff |
| Нова модель інакше пише цитати | Механічна перевірка цитат і 3 перегенерації вже є; прогнати тести |
| Groq 8K TPM не вміщує контекст | Окремий бюджет ~6k символів і коротший вивід |
| Утекли персональні дані в публічний API | `isPersonalCase()` → handoff; заборона вкладень у гостьовому режимі; перевірити ToS |
| Хтось «покращить» агента, прибравши ворота | Контрактні тести в `test:ai-grounding` як обов'язковий CI-гейт |
| Спроба зробити з віджета повноцінний Support Desk | Залишити `/dashboard/support` як єдиний інбокс; віджет — лише вхід |

---

## 12. Приймання (Definition of Done)

- [ ] Віджет видно на лендінгу без авторизації та в кабінеті.
- [ ] Користувач може поставити питання, переглянути FAQs і свої Messages.
- [ ] Відповідь містить посилання на rulebook або прийде з виправданою відмовою.
- [ ] Agent не вигадує функції й не обіцяє виплат.
- [ ] Перехід до людини відбувається тільки після підтвердження.
- [ ] Усі дії аудируються; метрики доступні в адмінці.
- [ ] Основний і резервний провайдери — безкоштовні, з відомими лімітами.
