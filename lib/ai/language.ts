/**
 * Language of the trader, for the canned replies the assistant sends itself.
 *
 * The model already answers in the language of the question (it is told to),
 * so this file is deliberately tiny and dependency-free: it is imported by a
 * client component as well as by the server, so it may not touch Node or the
 * database.
 *
 * Why it exists: `socialReply` used to pick the language with "contains any
 * Cyrillic", so a Russian "Привет" got a Ukrainian answer and a Spanish "hola"
 * got an English one.
 */
import { correctToken } from './vocabulary'

export type ReplyLanguage = 'uk' | 'ru' | 'en' | 'es'

const CYRILLIC = /[\u0400-\u04FF]/
// Tokens here are Ukrainian-only spellings (Russian uses как/кто/ты/что/это),
// so they identify the language without relying on the four special letters.
const UKRAINIAN =
  /[іїєґ]|(?<!\p{L})(мені|мене|що|як|чому|дякую|будь|ласка|виплата|привіт|добрий|доброго|зрозуміло|добре|хто|ти|це|цей|але|ні|розкажи|скажи|допоможи|потрібно|треба|скільки|коли|який|яка|які|справи|жарт|вітаю|можна|хочу|маю|буде|є)(?!\p{L})/iu
const SPANISH =
  /[ñ¿¡]|(?<!\p{L})(hola|buenas|gracias|cuenta|puedo|c[oó]mo|d[oó]nde|cu[aá]nto|quiero|necesito|ayuda|vale|perfecto|entendido)(?!\p{L})/iu

/**
 * Language of the trader's message. Cyrillic without Ukrainian markers is
 * treated as Russian (the second-largest group in the rulebook's audience);
 * unknown scripts fall back to English, which is the product's UI language.
 */
export function detectLanguage(text: string): ReplyLanguage {
  const trimmed = text.trim()
  if (trimmed.length === 0) return 'en'
  if (CYRILLIC.test(trimmed)) return UKRAINIAN.test(trimmed) ? 'uk' : 'ru'
  if (SPANISH.test(trimmed)) return 'es'
  return 'en'
}

/**
 * Conversational messages get a canned reply instead of a support handoff.
 *
 * A phrase list was not enough: "Як твої справи?" and "Що ти вмієш?" are not
 * greetings, but they are not support requests either. They used to reach the
 * model, because retrieval matched the bare token "як" and handed it §1, §4,
 * §5 and §6 — the model then had nothing to apply those rules to and escalated
 * to a human. A human cannot answer "how are you" either, so the escalation was
 * pure noise.
 *
 * The test is a vocabulary, not a pattern: every token of a short message must
 * be a conversational word. "Як пройти челендж?" fails because "пройти" is not
 * in the set, while "привіт, як справи" passes. That makes the check safe to
 * run before retrieval.
 */
const SMALL_TALK_VOCAB = new Set([
  // greetings
  'привіт', 'привет', 'вітаю', 'здравствуйте', 'хай', 'добрий', 'доброго', 'добрый', 'день', 'вечір', 'вечер',
  'ранок', 'hello', 'hi', 'hey', 'hola', 'buenas', 'доброе', 'утро',
  // greetings as traders actually type them: a typo must not turn a hello into
  // "this is outside my scope" (the message would otherwise look off-topic)
  'привт', 'привєт', 'прив', 'превет', 'здраствуйте',
  // thanks and acknowledgements
  'дякую', 'спасибі', 'спасибо', 'thanks', 'thank', 'you', 'gracias', 'ок', 'ok', 'окей', 'okay', 'добре',
  'зрозуміло', 'понятно', 'хорошо', 'vale', 'perfecto', 'entendido', 'got', 'it',
  'дякі', 'дякс', 'спс',
  // small talk about the assistant
  'як', 'ти', 'ви', 'твої', 'твоє', 'твоя', 'справи', 'дела', 'життя', 'нового', 'там', 'у', 'тебе', 'вас',
  'how', 'are', 'is', 'going', 'qué', 'tal', 'cómo', 'estás', 'як справи',
  // identity and capability
  'хто', 'who', 'бот', 'bot', 'людина', 'human', 'що', 'what', 'вмієш', 'можеш', 'робиш', 'можешь', 'умеешь',
  'do', 'can', 'make', 'робити', 'допомагаєш', 'help',
])

/** Long enough to be a sentence, short enough to still be small talk. */
const SMALL_TALK_MAX_TOKENS = 6

const IDENTITY_TOKENS = new Set(['хто', 'who', 'бот', 'bot', 'людина', 'human'])
const CAPABILITY_TOKENS = new Set(['вмієш', 'можеш', 'можешь', 'умеешь', 'робиш', 'can', 'do', 'make', 'what', 'що'])

/**
 * Lowercase, punctuation-free tokens of a message, with product terms spelled
 * canonically.
 *
 * The correction is what makes every router below typo-tolerant: a message with
 * "chalange" or "дровдаун" used to contain no recognizable product term, so
 * `hasPftDomainTerms` said "not a PFT question" and the trader got the canned
 * "це поза моєю компетенцією" reply instead of an answer. See vocabulary.ts.
 */
function normalizeMessage(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((token) => (token.length > 0 ? correctToken(token) ?? token : token))
    .join(' ')
}

/** True only when the whole message is conversational and carries no request. */
export function isSmallTalk(message: string): boolean {
  const normalized = normalizeMessage(message)
  if (normalized.length === 0) return false
  const tokens = normalized.split(' ')
  if (tokens.length > SMALL_TALK_MAX_TOKENS) return false
  return tokens.every((token) => SMALL_TALK_VOCAB.has(token))
}

const SOCIAL_REPLIES: Record<ReplyLanguage, { greeting: string; identity: string; capability: string }> = {
  uk: {
    greeting: 'Вітаю! Я асистент підтримки PFT. Запитайте про правила челенджу, виплати, KYC або ціни — відповім за офіційними правилами.',
    identity: 'Я асистент підтримки PFT: відповідаю на питання про правила платформи, челенджі, виплати, KYC і ціни. Змінювати акаунти чи виплати я не можу — для цього є живий агент.',
    capability: 'Я можу пояснити правила челенджу й Funded-акаунта, ліміти drawdown і daily loss, умови виплат, вимоги KYC і поточні ціни. Запитайте будь-що з цього.',
  },
  ru: {
    greeting: 'Здравствуйте! Я ассистент поддержки PFT. Спросите о правилах челленджа, выплатах, KYC или ценах — отвечу по официальным правилам.',
    identity: 'Я ассистент поддержки PFT: отвечаю на вопросы о правилах платформы, челленджах, выплатах, KYC и ценах. Менять аккаунты или выплаты я не могу — для этого есть живой агент.',
    capability: 'Я могу объяснить правила челленджа и Funded-аккаунта, лимиты drawdown и daily loss, условия выплат, требования KYC и актуальные цены. Спросите что-нибудь из этого.',
  },
  en: {
    greeting: 'Hello! I am the PFT support assistant. Ask me about challenge rules, payouts, KYC or pricing — I answer from the official rules.',
    identity: 'I am the PFT support assistant: I answer questions about platform rules, challenges, payouts, KYC and pricing. I cannot change accounts or payouts — a human agent handles that.',
    capability: 'I can explain challenge and Funded account rules, drawdown and daily-loss limits, payout conditions, KYC requirements and current pricing. Ask me about any of those.',
  },
  es: {
    greeting: '¡Hola! Soy el asistente de soporte de PFT. Pregúntame por las reglas del challenge, los pagos, el KYC o los precios — respondo según las reglas oficiales.',
    identity: 'Soy el asistente de soporte de PFT: respondo sobre las reglas de la plataforma, los challenges, los pagos, el KYC y los precios. No puedo modificar cuentas ni pagos — para eso hay un agente humano.',
    capability: 'Puedo explicar las reglas del challenge y de la cuenta Funded, los límites de drawdown y daily loss, las condiciones de pago, los requisitos de KYC y los precios actuales. Pregúntame por cualquiera de ellos.',
  },
}

/**
 * A message that is *only* a greeting, thanks, small talk, or a question about
 * the assistant itself. Returns null for anything that carries a real request.
 */
export function socialReply(message: string): string | null {
  if (!isSmallTalk(message)) return null
  const tokens = normalizeMessage(message).split(' ')
  const lang = detectLanguage(message)
  const copy = SOCIAL_REPLIES[lang]
  if (tokens.some((token) => IDENTITY_TOKENS.has(token))) return copy.identity
  if (tokens.some((token) => CAPABILITY_TOKENS.has(token))) return copy.capability
  return copy.greeting
}

/**
 * Words that tie a message to the product. Used only when retrieval finds no
 * rulebook section: a message with no domain term is off-topic ("what's the
 * weather?"), and opening a support ticket for it wastes an agent's time.
 */
const DOMAIN_TERMS = [
  'pft', 'prop', 'акаунт', 'аккаунт', 'рахунок', 'счет', 'account', 'виплат', 'выплат', 'payout', 'withdraw',
  'kyc', 'верифікац', 'верификац', 'документ', 'челендж', 'челлендж', 'challenge', 'drawdown', 'просадк',
  'депозит', 'deposit', 'торг', 'трейд', 'trade', 'ордер', 'order', 'позиц', 'position', 'бонус', 'bonus',
  'знижк', 'скидк', 'промокод', 'promo', 'тариф', 'цін', 'цен', 'pric', 'правил', 'rule', 'breach', 'поруш',
  'наруш', 'funded', 'reset', 'ресет', 'спред', 'spread', 'своп', 'swap', 'марж', 'margin', 'баланс', 'balance',
  'ліміт', 'лимит', 'limit', 'апеляц', 'апелляц', 'тікет', 'тикет', 'ticket', 'підтримк', 'поддержк', 'support',
  'скасуван', 'отмен', 'повернен', 'возврат', 'refund', 'кошти', 'средств', 'funds', 'гаманець', 'кошел',
  'крипт', 'crypto', 'usdt', 'btc', 'картк', 'карт', 'card',
  // English rulebook vocabulary — without it "what is daily loss?" reads as off-topic
  'daily', 'loss', 'profit', 'target', 'news', 'trading', 'trader', 'equity', 'consistency', 'leverage',
  'commission', 'hedging', 'addon', 'add-on', 'vpn', 'vps', 'pricing', 'plan', 'evaluation', 'inactivity',
  'frozen', 'freeze', 'backup', 'замороз', 'фріз', 'резервн', 'бекап',
  // account access — without these "Я не можу зайти в кабінет" read as off-topic
  'кабінет', 'логін', 'login', 'пароль', 'password', 'доступ', 'зайти', 'вхід', '2fa', 'пошта', 'email',
]

/** Long messages describe a situation; they are never dismissed as off-topic. */
const OFF_TOPIC_MAX_TOKENS = 12

/** True when the message mentions anything from the product's world. */
export function hasPftDomainTerms(message: string): boolean {
  const normalized = normalizeMessage(message)
  if (normalized.length === 0) return false
  return DOMAIN_TERMS.some((term) => normalized.includes(term))
}

/**
 * A short message with no product vocabulary at all. Such a message is not a
 * support request — retrieval still matches it on stopwords like "як", which is
 * why the check runs before retrieval rather than after it.
 */
export function isOffTopic(message: string): boolean {
  const normalized = normalizeMessage(message)
  if (normalized.length === 0) return false
  if (normalized.split(' ').length > OFF_TOPIC_MAX_TOKENS) return false
  return !hasPftDomainTerms(message)
}

/**
 * Insults and profanity. These are answered by the model with a calm, short
 * reply (the prompt handles provocation explicitly), so they must not be
 * short-circuited as off-topic: "це поза моєю компетенцією" is the wrong tone
 * for someone who is angry.
 */
const ABUSE_TERMS = [
  'fuck', 'shit', 'bitch', 'asshole', 'idiot', 'moron', 'retard', 'dumb', 'stupid', 'useless',
  'дурн', 'дурень', 'ідіот', 'идиот', 'дебил', 'дебіл', 'кретин', 'нікчем', 'никчем', 'мудак',
  'сука', 'блят', 'хуй', 'пизд', 'єбан', 'ебан', 'нахуй', 'заткн', 'тупий', 'тупой',
  'шахра', 'scam', 'fraud', 'мошен',
]

export function isAbusive(message: string): boolean {
  const normalized = normalizeMessage(message)
  if (normalized.length === 0) return false
  return ABUSE_TERMS.some((term) => normalized.includes(term))
}

/** Polite refusal for an off-topic question: no ticket, no invented answer. */
export function offTopicReply(lang: ReplyLanguage): string {  const COPY: Record<ReplyLanguage, string> = {
    uk: 'Це поза моєю компетенцією — я відповідаю лише на питання про PFT: правила челенджу, виплати, KYC, ціни й акаунти. Запитайте будь-що з цього, і я відповім за офіційними правилами.',
    ru: 'Это вне моей компетенции — я отвечаю только на вопросы о PFT: правила челленджа, выплаты, KYC, цены и аккаунты. Спросите что-нибудь из этого, и я отвечу по официальным правилам.',
    en: 'That is outside what I cover — I only answer PFT questions: challenge rules, payouts, KYC, pricing and accounts. Ask me about any of those and I will answer from the official rules.',
    es: 'Eso queda fuera de lo que cubro — solo respondo preguntas sobre PFT: reglas del challenge, pagos, KYC, precios y cuentas. Pregúntame por cualquiera de ellos y responderé según las reglas oficiales.',
  }
  return COPY[lang]
}

/** Headings of the structured answer: the content is the model's, the labels are ours. */
export function answerLabels(lang: ReplyLanguage): { steps: string; details: string } {
  const LABELS: Record<ReplyLanguage, { steps: string; details: string }> = {
    uk: { steps: 'Кроки', details: 'Деталі' },
    ru: { steps: 'Шаги', details: 'Детали' },
    en: { steps: 'Steps', details: 'Details' },
    es: { steps: 'Pasos', details: 'Detalles' },
  }
  return LABELS[lang]
}

/** Reasons that mean "the assistant itself is down", not "the rules do not cover this". */
const TECHNICAL_REASONS = new Set([
  'ai_unavailable',
  'unavailable',
  'timeout',
  'missing_key',
  'quota_exhausted',
  'rate_limited',
])

export type HandoffCopy = { title: string; question: string; yes: string; no: string }

type HandoffKind = 'confirm' | 'no_rules' | 'technical'

const HANDOFF_COPY: Record<ReplyLanguage, Record<HandoffKind, HandoffCopy>> = {
  uk: {
    confirm: {
      title: 'Я не зміг підтвердити цю відповідь за офіційними правилами.',
      question: 'Передати запит живому агенту підтримки?',
      yes: 'Так, передати агенту',
      no: 'Ні',
    },
    no_rules: {
      title: 'У офіційних правилах немає відповіді на це питання.',
      question: 'Передати запит живому агенту підтримки?',
      yes: 'Так, передати агенту',
      no: 'Ні',
    },
    technical: {
      title: 'Асистент зараз недоступний.',
      question: 'Передати запит живому агенту підтримки?',
      yes: 'Так, передати агенту',
      no: 'Ні',
    },
  },
  ru: {
    confirm: {
      title: 'Я не смог подтвердить этот ответ по официальным правилам.',
      question: 'Передать запрос живому агенту поддержки?',
      yes: 'Да, передать агенту',
      no: 'Нет',
    },
    no_rules: {
      title: 'В официальных правилах нет ответа на этот вопрос.',
      question: 'Передать запрос живому агенту поддержки?',
      yes: 'Да, передать агенту',
      no: 'Нет',
    },
    technical: {
      title: 'Ассистент сейчас недоступен.',
      question: 'Передать запрос живому агенту поддержки?',
      yes: 'Да, передать агенту',
      no: 'Нет',
    },
  },
  en: {
    confirm: {
      title: "I couldn't confirm this answer against the official rules.",
      question: 'Pass this request to a human support agent?',
      yes: 'Yes, pass to agent',
      no: 'No',
    },
    no_rules: {
      title: 'The official rules do not cover this question.',
      question: 'Pass this request to a human support agent?',
      yes: 'Yes, pass to agent',
      no: 'No',
    },
    technical: {
      title: 'The assistant is unavailable right now.',
      question: 'Pass this request to a human support agent?',
      yes: 'Yes, pass to agent',
      no: 'No',
    },
  },
  es: {
    confirm: {
      title: 'No pude confirmar esta respuesta con las reglas oficiales.',
      question: '¿Pasar esta consulta a un agente humano?',
      yes: 'Sí, pasar al agente',
      no: 'No',
    },
    no_rules: {
      title: 'Las reglas oficiales no cubren esta consulta.',
      question: '¿Pasar esta consulta a un agente humano?',
      yes: 'Sí, pasar al agente',
      no: 'No',
    },
    technical: {
      title: 'El asistente no está disponible en este momento.',
      question: '¿Pasar esta consulta a un agente humano?',
      yes: 'Sí, pasar al agente',
      no: 'No',
    },
  },
}

/**
 * Text of the handoff card. The card used to say "I could not answer this from
 * the official rules" for four different causes — including a provider outage —
 * which told the trader nothing and read as if the assistant had no knowledge.
 */
export function handoffCopy(lang: ReplyLanguage, reason: string | null | undefined): HandoffCopy {
  const kind: HandoffKind =
    reason && TECHNICAL_REASONS.has(reason)
      ? 'technical'
      : reason === 'no_matching_rules'
        ? 'no_rules'
        : 'confirm'
  return HANDOFF_COPY[lang][kind]
}

/**
 * Reply to pure abuse — profanity with no product question behind it.
 *
 * The model used to handle this, and the grounding gate then rejected the reply
 * because a calm "I'm here to help" carries no citations: `no_citations` turned
 * an insult into a support ticket. Abuse is not a factual claim, so it has no
 * citation to give — the answer is canned and the gate is never involved.
 *
 * Abuse that hides a real problem ("суки, де моя виплата?") is not routed here:
 * it carries product vocabulary and goes through the normal path.
 */
export function calmReply(lang: ReplyLanguage): string {
  const COPY: Record<ReplyLanguage, string> = {
    uk: 'Я на звʼязку. Якщо є питання про PFT — правила челенджу, виплати, KYC або ціни — напишіть, і я відповім за офіційними правилами.',
    ru: 'Я на связи. Если есть вопрос по PFT — правила челленджа, выплаты, KYC или цены — напишите, и я отвечу по официальным правилам.',
    en: 'I am here. If you have a PFT question — challenge rules, payouts, KYC or pricing — send it and I will answer from the official rules.',
    es: 'Estoy aquí. Si tienes una pregunta sobre PFT — reglas del challenge, pagos, KYC o precios — escríbela y responderé según las reglas oficiales.',
  }
  return COPY[lang]
}

/**
 * A first-person report of something that already went wrong: "my payout has
 * not arrived", "my account is blocked", "I cannot log in". No rule can say what
 * happened to this particular account, so these must reach a human.
 *
 * The model was told this in the prompt and still answered with the general
 * rule, which is the worst possible reply for someone waiting for money. The
 * router is deliberately narrow — a first-person marker AND a concrete failure
 * — so "я не можу зрозуміти, як рахується drawdown" stays a rules question.
 */
const FIRST_PERSON = /(?<!\p{L})(я|мій|моя|моє|мої|мене|мені|мой|моя|мое|my|me|i)(?!\p{L})/iu
const CASE_FAILURE =
  /(не\s+прийшл|не\s+надійшл|не\s+отримав|не\s+отримала|не\s+получ|не\s+приход|заблокован|заблокирован|відхилил|отклонил|не\s+можу\s+(?:зайти|увійти|войти)|зникл|списал|закрил\p{L}*\s+без|can(?:not|'t)\s+log\s*in|locked\s+out|hasn'?t\s+arrived|didn'?t\s+receive)/iu

export function isPersonalCase(message: string): boolean {
  return FIRST_PERSON.test(message) && CASE_FAILURE.test(message)
}

/** Ticket category for a personal case, so the confirmation does not lose it. */
export function personalCaseCategory(message: string): 'PAYOUT' | 'KYC' | 'ACCOUNT' | 'GENERAL' {
  const text = message.toLowerCase()
  if (/(виплат|выплат|payout|withdraw|кошт|средств|грош)/.test(text)) return 'PAYOUT'
  if (/(kyc|верифікац|верификац|документ|паспорт)/.test(text)) return 'KYC'
  if (/(кабінет|кабинет|логін|логин|пароль|вхід|вход|акаунт|аккаунт|account|доступ)/.test(text)) return 'ACCOUNT'
  return 'GENERAL'
}
