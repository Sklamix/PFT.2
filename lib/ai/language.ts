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

export type ReplyLanguage = 'uk' | 'ru' | 'en' | 'es'

const CYRILLIC = /[\u0400-\u04FF]/
const UKRAINIAN =
  /[іїєґ]|(?<!\p{L})(мені|мене|що|як|чому|дякую|будь|ласка|виплата|привіт|добрий|доброго|зрозуміло|добре)(?!\p{L})/iu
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
 * A message that is *only* a greeting, thanks or acknowledgement gets a canned
 * reply instead of a support handoff. Deliberately strict — the whole message
 * must be one of these tokens, so "ок, а коли виплата?" is still handled
 * normally.
 *
 * Order matters: "ок" exists in several languages and the first match wins, so
 * Ukrainian is first (largest audience) and English comes before Spanish to
 * keep a bare "ok" English.
 */
const GREETINGS: { lang: ReplyLanguage; pattern: RegExp }[] = [
  { lang: 'uk', pattern: /^(привіт|вітаю|добрий день|доброго дня|добрий вечір|дякую|спасибі|окей|добре|зрозуміло|ок)$/i },
  { lang: 'ru', pattern: /^(привет|здравствуйте|добрый день|добрый вечер|спасибо|понятно|хорошо|ок)$/i },
  { lang: 'en', pattern: /^(hello|hi|hey|thanks|thank you|ok|okay|got it)$/i },
  { lang: 'es', pattern: /^(hola|buenas|gracias|vale|perfecto|entendido)$/i },
]

const SOCIAL_REPLIES: Record<ReplyLanguage, string> = {
  uk: 'Дякую за повідомлення! Опишіть, будь ласка, вашу ситуацію — я допоможу з правилами PFT, виплатами, KYC та акаунтами.',
  ru: 'Спасибо за сообщение! Опишите, пожалуйста, вашу ситуацию — я помогу с правилами PFT, выплатами, KYC и аккаунтами.',
  en: 'Thanks for your message! Please describe your situation — I can help with PFT rules, payouts, KYC and accounts.',
  es: 'Gracias por tu mensaje. Describe tu situación y te ayudaré con las reglas de PFT, los pagos, el KYC y las cuentas.',
}

export function socialReply(message: string): string | null {
  const trimmed = message.trim()
  if (trimmed.length === 0 || trimmed.length > 40) return null
  const match = GREETINGS.find((entry) => entry.pattern.test(trimmed))
  return match ? SOCIAL_REPLIES[match.lang] : null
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

/** Reasons that mean "the assistant itself is down", not "the rules do not cover this". */const TECHNICAL_REASONS = new Set([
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
