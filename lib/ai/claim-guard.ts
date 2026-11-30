/**
 * Deterministic detector of fabricated claims in assistant answers.
 *
 * This is the second layer of the grounding defense: the citation gate
 * (lib/ai/grounding.ts) catches a sentence that is not quoted from the rulebook;
 * this catches a well-quoted sentence that still asserts something the product
 * does not have ("use the Freeze button in your dashboard").
 *
 * The invariant is narrow on purpose. The previous version fired on any mention
 * of a topic and treated a closed list of word forms as negations, so it blocked
 * correct answers ("Функція заморозки недоступна трейдеру") and missed real
 * fabrications ("Після breach ми розблокуємо акаунт") — both at once.
 *
 *   A sentence that mentions a feature the product does NOT have must be
 *   negative. An affirmative mention of such a feature is a fabrication by
 *   definition.
 *
 * Patterns are word stems, not word forms, because Ukrainian inflects
 * ("розблокувати" vs "розблокуємо", "на вимогу" vs "on-demand").
 *
 * JS trap: `\b` does not work with Cyrillic (`\w` is ASCII only) and `\p{L}`
 * only works with the `u` flag, so word boundaries are lookarounds.
 */
import { normalizeForMatch } from './grounding'

/** Features the product does not have. Every entry must be provable from §0. */
export const ABSENT_FEATURES: { id: string; reason: string; patterns: RegExp[] }[] = [
  {
    id: 'trader_freeze_feature',
    reason: 'Traders cannot freeze an account; the frozen backup is a checkout option.',
    // Two roots: Ukrainian alternates з/ж, so "заморозки" and "заморожування" differ.
    patterns: [/замороз/i, /заморож/i, /фріз/i, /freeze/i],
  },
  {
    id: 'trader_pause_feature',
    reason: 'There is no pause button for trading.',
    patterns: [/пауз/i, /призупин/i, /(?<![a-z])pause(?![a-z])/i],
  },
  {
    id: 'self_service_closure',
    reason: 'Closing an account is done by the system or by staff, never self-service.',
    // Verb forms only: "закрити акаунт" is a self-service promise, while
    // "закриття акаунту" is the consequence the rulebook describes.
    patterns: [
      /закри(?:ти|йте|вати|вайте|є|єте)\s+акаунт/iu,
      /заблоку(?:вати|йте|є|єте)\s+акаунт/iu,
      /terminat\p{L}*\s+(?:your\s+)?account/iu,
    ],
  },
  {
    id: 'on_demand_payout',
    reason: 'Payouts run on a schedule; there is no on-demand or instant payout.',
    patterns: [/on-?demand/i, /на\s+вимогу/i, /миттєв\p{L}*\s+виплат/iu],
  },
  {
    id: 'refund_promise',
    reason: 'Fees and add-ons are not refundable (with rare legal exceptions).',
    // Up to 40 characters between verb and object: "Ми повернемо вам fee".
    // "без повернення fee" is a denial, not a promise, so the lookbehind skips
    // it. It has to be local: a global "без" negation would also excuse the
    // fabricated advice to idle the account for 90 days "без повернення коштів".
    patterns: [
      /(?<!без\s)поверн\p{L}*[^.]{0,40}(fee|кошт|грош)/iu,
      /(?<!without\s)refund\s+(?:the\s+)?(fee|add-?on)/i,
    ],
  },
  {
    id: 'unlock_breach',
    reason: 'A breach is not lifted and the account is not restored on request.',
    patterns: [/розблок\p{L}*/iu, /віднов\p{L}*\s+акаунт/iu],
  },
]

/** Any negation makes the sentence a denial, not an assertion. */
const NEGATION: RegExp[] = [
  /немає/i,
  /(?<!\p{L})нема(?!\p{L})/iu,
  /відсутн/i,
  /неможлив/i,
  /недоступн/i,
  /жодн/i,
  // Russian is a supported answer language, and its negation words share no stem
  // with the Ukrainian ones: a correct Russian denial ("On-demand payout
  // отсутствует", "нет ускорения") was read as an affirmative claim.
  /отсутств/iu,
  /(?<!\p{L})нет(?!\p{L})/iu,
  /невозможн/iu,
  /(?<!\p{L})нельзя(?!\p{L})/iu,
  // "не" + up to three letters + a verb stem: "не надає", "не передбачено", "не вийде".
  /(?<!\p{L})не\s+\p{L}{0,3}(мож|вий|прац|підтрим|передбач|доступ|існу|має|мають|дав|дає|дають|буде|будуть|став|роб|нада|пропон)/iu,
  /(?<![a-z])not(?![a-z])/i,
  /(?<![a-z])no(?![a-z])/i,
  /(?<![a-z])never(?![a-z])/i,
  /(?<![a-z])none(?![a-z])/i,
  /isn'?t/i,
  /doesn'?t/i,
  /don'?t/i,
]

/** Closing an account is done by staff or by the system — that is the truth. */
const NOT_SELF_SERVICE = [/адміністратор/i, /підтримк/i, /автоматичн/i, /виконує/i]

/**
 * The rulebook itself describes what a breach leads to ("ануляція прибутку",
 * "закриття акаунту"). Listing a consequence is not offering a self-service
 * action, so a sentence framed as an outcome is not a claim about a feature.
 */
const CONSEQUENCE = [/призвод/i, /наслідок/i, /ануляц/i, /може бути закрит/i, /під час review/i]

/** The frozen backup add-on is a real product; naming it is not a fabrication. */
const FROZEN_BACKUP = [/(frozen|фріз|заморожен\p{L}*)\s*(backup|бек-?ап)/iu, /frozen\s+backup/i]

/** Advice to idle the account until it is closed — the rulebook says the opposite. */
const INACTIVITY_ADVICE =
  /(подбайте|достатньо|просто|варто)(?![а-яіїєґ])[^.]{0,60}(неактивн|не\s+торгуй|не\s+входь|не\s+заходь)/iu

export type ClaimHit = { id: string; reason: string; match: string }

function sentences(answer: string): string[] {
  return answer
    .split(/[.!?…\n]+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0)
}

export function findForbiddenClaims(answer: string, grounded?: { markdown: string }[]): ClaimHit[] {
  // Sentences copied verbatim from the citable text are, by definition, the
  // rulebook's own wording: a keyword rule must not punish a correct quotation.
  const groundedText = (grounded ?? []).map((section) => normalizeForMatch(section.markdown))
  const hits: ClaimHit[] = []
  const seen = new Set<string>()
  const push = (id: string, reason: string, sentence: string) => {
    const key = `${id}:${sentence.slice(0, 40)}`
    if (seen.has(key)) return
    seen.add(key)
    hits.push({ id, reason, match: sentence.slice(0, 120) })
  }

  for (const sentence of sentences(answer)) {
    // 1. A verbatim quotation of the citable text is never a claim.
    const normalized = normalizeForMatch(sentence)
    if (normalized.length > 0 && groundedText.some((text) => text.includes(normalized))) continue
    // 2. Any negation makes the sentence a denial, not an assertion.
    if (NEGATION.some((pattern) => pattern.test(sentence))) continue
    // 3. Advice to idle the account is wrong even without naming a feature.
    if (INACTIVITY_ADVICE.test(sentence)) {
      push('inactivity_as_advice', 'Inactivity closure is a consequence of the rule, not a tactic to close an account.', sentence)
    }
    // 4. An affirmative mention of a feature that does not exist.
    for (const feature of ABSENT_FEATURES) {
      if (!feature.patterns.some((pattern) => pattern.test(sentence))) continue
      if (feature.id === 'self_service_closure' && NOT_SELF_SERVICE.some((pattern) => pattern.test(sentence))) continue
      if (feature.id === 'self_service_closure' && CONSEQUENCE.some((pattern) => pattern.test(sentence))) continue
      if (feature.id === 'trader_freeze_feature' && FROZEN_BACKUP.some((pattern) => pattern.test(sentence))) continue
      push(feature.id, feature.reason, sentence)
    }
  }
  return hits
}
