/**
 * The FAQ index: the 100 questions traders ask most often.
 *
 * Two jobs, one table:
 *
 *  1. Routing. `sections` biases retrieval towards the rules that answer the
 *     question, and `intent` tells the model what is actually being asked. This
 *     is what makes "скільки коштує" and "як пройти" land on the right section
 *     instead of on the five sections that share a stopword with the question.
 *
 *  2. A checked fallback. `answer` is used only when the model cannot answer —
 *     provider down, gate rejected the draft, or the model wanted to hand off.
 *     The text is never trusted on its own: `cites` resolves to exact rulebook
 *     lines and the answer goes through the same citation gate and claim guard
 *     as a model answer. If the gate rejects it, the fallback is dropped and the
 *     trader gets the normal handoff. A fallback that cannot be verified must
 *     never be shipped.
 *
 * Matching is deterministic and conservative (`matchFaq`): a wrong match would
 * answer a question the trader did not ask, which is worse than a handoff.
 */
import { normalizeTraderQuery } from './vocabulary'
import { findForbiddenClaims } from './claim-guard'
import { normalizeForMatch, verifyCitations, MIN_QUOTE_CHARS, type Citation, type GroundingSection } from './grounding'
import { getRulebook } from '../rules/rulebook'
import { surfaceSection, pricingGroundingSection } from './pft-knowledge'
import { coachingSection } from './coaching'
import type { ReplyLanguage } from './language'
import type { FaqEntry } from './faq-types'
import { FAQ_ENTRIES } from './faq-data'

export type { FaqEntry } from './faq-types'
export { FAQ_ENTRIES }

/** Below this the match is a guess, and a guess must not answer. */
export const FAQ_MIN_SCORE = 0.72

const FAQ_STOPWORDS = new Set([
  'а', 'але', 'без', 'буде', 'бути', 'в', 'вам', 'вас', 'ви', 'від', 'все', 'це', 'цей', 'ця', 'ці', 'чи', 'чого', 'чому',
  'що', 'щоб', 'як', 'яка', 'яке', 'який', 'які', 'якщо', 'до', 'для', 'де', 'є', 'з', 'за', 'і', 'й', 'їх', 'його',
  'мене', 'мені', 'мій', 'моя', 'моє', 'мої', 'ми', 'на', 'нам', 'нас', 'не', 'ні', 'по', 'під', 'після', 'при', 'про', 'та',
  'так', 'таке', 'такий', 'там', 'те', 'то', 'той', 'тут', 'у', 'хто', 'через', 'я', 'можна', 'можу', 'може', 'треба',
  'потрібно', 'хочу', 'маю', 'скажіть', 'підкажіть', 'будь', 'ласка', 'яким', 'якою', 'яких',
  'что', 'это', 'как', 'какой', 'какая', 'какие', 'если', 'или', 'мне', 'меня', 'мой', 'мы', 'вы', 'они', 'он', 'она',
  'можно', 'нужно', 'хочу', 'есть', 'нет',
  'the', 'a', 'an', 'is', 'are', 'do', 'does', 'can', 'could', 'should', 'would', 'will', 'i', 'my', 'me', 'we', 'you',
  'your', 'it', 'its', 'this', 'that', 'how', 'what', 'when', 'why', 'where', 'who', 'which', 'if', 'or', 'and', 'to',
  'of', 'in', 'on', 'for', 'with', 'about', 'from', 'at', 'by', 'there', 'much', 'many', 'any', 'some', 'please',
  'tell', 'explain', 'get', 'got',
])

/** Content tokens of a message, with typos already corrected. */
export function faqTokens(text: string): string[] {
  return normalizeTraderQuery(text)
    .split(' ')
    // A single digit is meaningful: "2-Step" and "1-Step" differ only by it.
    .filter((token) => (token.length > 1 || /^\d$/.test(token)) && !FAQ_STOPWORDS.has(token))
}

export type FaqMatch = { entry: FaqEntry; score: number }

/**
 * Best entry for a message, or null when nothing matches confidently.
 *
 * The score is the coverage of the closest known phrasing (how much of the
 * known question the trader's words cover), with a small precision term so that
 * a long rambling message does not win on coverage alone.
 */
export function matchFaq(text: string, options: { minScore?: number } = {}): FaqMatch | null {
  const tokens = faqTokens(text)
  if (tokens.length === 0) return null
  // Ukrainian and Russian inflect every word, so "новин" in the question and
  // "новини" in the known phrasing are the same token. A five-letter stem makes
  // them comparable without a morphology dictionary.
  const stems = new Set(tokens.map((token) => token.slice(0, 5)))
  const matches = (token: string) => stems.has(token.slice(0, 5))
  const minScore = options.minScore ?? FAQ_MIN_SCORE

  let best: FaqMatch | null = null
  for (const entry of FAQ_ENTRIES) {
    let score = 0
    for (const ask of entry.asks) {
      const askTokens = faqTokens(ask)
      // A one-token phrasing ("виплата?") matches every payout entry equally.
      // Two tokens is the minimum that carries an intent; bare one-word
      // questions are handled by the `definition` path below.
      if (askTokens.length < 2) continue
      const shared = askTokens.filter((token) => matches(token)).length
      if (shared < 2) continue
      const coverage = shared / askTokens.length
      const precision = shared / tokens.length
      const candidate = coverage * 0.8 + precision * 0.2
      if (candidate > score) score = candidate
    }
    // "drawdown?" is a complete question about drawdown, not a fragment.
    if (entry.definition && entry.keys && tokens.length <= 2 && tokens.every((token) => entry.keys!.includes(token))) {
      score = Math.max(score, 0.9)
    }
    if (score > (best?.score ?? 0)) best = { entry, score }
  }

  if (!best || best.score < minScore) {
    // "Яка ціна на 100k?" names a size no phrasing table can list for every
    // amount, so a price word plus an account size identifies the pricing entry.
    const priced = FAQ_ENTRIES.find((entry) => entry.pricing)
    if (priced && PRICE_WORD.test(text) && extractAccountSize(text) !== null) {
      return { entry: priced, score: 0.8 }
    }
  }
  if (!best || best.score < minScore) return null
  return best
}

/** Words that ask for a price rather than for a rule. */
const PRICE_WORD = /(цін|кошт|скільки\s+вийде|price|cost)/iu

/**
 * Exact source line for an anchor, or null when the anchor is stale.
 *
 * A table row such as "| Profit target | **10%** |" is a complete fact but only
 * sixteen characters, and the citation gate refuses a quote that short. The
 * quote is therefore widened upwards, one source line at a time, until it is
 * long enough to be checked. The widened span is still verbatim — the lines are
 * contiguous in the section — so the gate stays as strict as it was.
 */
function resolveAnchor(section: GroundingSection, contains: string): string | null {
  const needle = normalizeForMatch(contains)
  if (needle.length === 0) return null
  const lines = String(section.markdown).split('\n')
  const index = lines.findIndex((line) => normalizeForMatch(stripMarker(line)).includes(needle))
  if (index === -1) return null

  let start = index
  let end = index
  let quote = stripMarker(lines[index]!)
  while (normalizeForMatch(quote).length < MIN_QUOTE_CHARS && start > 0) {
    start -= 1
    quote = `${stripMarker(lines[start]!)}\n${quote}`
  }
  // A fact on the very first line of a section has nothing above it, so the
  // span grows downwards instead.
  while (normalizeForMatch(quote).length < MIN_QUOTE_CHARS && end < lines.length - 1) {
    end += 1
    quote = `${quote}\n${stripMarker(lines[end]!)}`
  }
  return quote.trim()
}

/** A source line without its list marker — the span a citation points at. */
function stripMarker(line: string): string {
  return line.replace(/^[ \t]*(?:\d{1,3}[.)]|[-*+])[ \t]+/, '').trim()
}

const CITATION_CACHE = new Map<string, Citation[]>()

/**
 * The entry's citations as exact rulebook lines. Cached per entry: the rulebook
 * is static for the lifetime of the process, and this runs on every fallback.
 */
export function faqCitations(entry: FaqEntry): Citation[] {
  loadSections()
  const cached = CITATION_CACHE.get(entry.id)
  if (cached) return cached
  const citations: Citation[] = []
  for (const anchor of entry.cites) {
    const section = FAQ_SECTIONS.get(anchor.section)
    if (!section) continue
    const quote = resolveAnchor(section, anchor.contains)
    if (quote) citations.push({ section: anchor.section, quote })
  }
  CITATION_CACHE.set(entry.id, citations)
  return citations
}

/** Rulebook sections by number, filled once from the same source retrieval uses. */
const FAQ_SECTIONS = new Map<number, GroundingSection>()
let sectionsLoaded = false

function loadSections() {
  if (sectionsLoaded) return
  sectionsLoaded = true
  for (const section of getRulebook().sections) {
    FAQ_SECTIONS.set(section.num, { num: section.num, title: section.title, markdown: section.markdown, kind: 'rule' })
  }
  // §0 carries the interface facts ("there is no Freeze button"), which are the
  // only source for the "how do I close / freeze my account" questions, and §-2
  // is the practical playbook behind the "how do I pass" answer.
  for (const synthetic of [surfaceSection(), coachingSection()]) {
    FAQ_SECTIONS.set(synthetic.num, synthetic)
  }
}

/**
 * A verified fallback answer for an entry, or null when the entry cannot be
 * backed by the sections the model was given. Null means "do not answer": the
 * caller falls back to the normal handoff.
 */
export function faqAnswer(
  entry: FaqEntry,
  lang: ReplyLanguage,
  sections: GroundingSection[],
): { answer: string; citations: Citation[] } | null {
  loadSections()
  const text = entry.answer?.[lang === 'es' ? 'en' : lang]
  if (!text) return null
  const citations = faqCitations(entry)
  if (citations.length === 0) return null
  const verdict = verifyCitations(citations, sections)
  if (!verdict.ok) return null
  if (findForbiddenClaims(text, sections).length > 0) return null
  return { answer: text, citations }
}

/**
 * Account size named in a message: "25000", "25 000", "$25,000" and "25k" all
 * mean the same plan. A number below 1,000 is a percentage or a phase number,
 * not an account size.
 */
export function extractAccountSize(message: string): number | null {
  const text = message.toLowerCase()
  for (const match of text.matchAll(/(\d[\d\s.,]*)\s*(k|к)?(?![a-zа-яіїєґ])/gu)) {
    const digits = match[1]!.replace(/[\s.,]/g, '')
    if (digits.length === 0) continue
    const value = Number(digits) * (match[2] ? 1000 : 1)
    if (Number.isFinite(value) && value >= 1_000 && value <= 1_000_000) return value
  }
  return null
}

const PRICE_HEADER = 'Current challenge pricing (loaded from the pricing database at request time).'

/**
 * A price answer composed from the live pricing rows.
 *
 * Price questions were the least stable class in the batch: the model paraphrased
 * the §30 table, the citation gate rejected the paraphrase, and the trader got a
 * handoff for a question the assistant can answer exactly. The rows are already
 * in the request, so the answer is built from them instead of being recalled.
 * Nothing is cached: an empty table returns null and the normal path runs.
 */
export function pricingAnswer(
  rows: { accountSize: number; challengeType: string; dailyLossType: number; price: number }[],
  message: string,
  lang: ReplyLanguage,
): { answer: string; details: string[]; citations: Citation[] } | null {
  if (rows.length === 0) return null
  const size = extractAccountSize(message)
  if (size === null) return null
  const variants = rows
    .filter((row) => row.accountSize === size)
    .sort((a, b) => a.challengeType.localeCompare(b.challengeType) || a.dailyLossType - b.dailyLossType)
  if (variants.length === 0) return null

  const usd = (value: number) => `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  const details = variants.map((variant) =>
    `${variant.challengeType} · daily loss ${variant.dailyLossType}% — ${usd(variant.price)}`,
  )
  const priceList = variants.map((variant) => `${variant.challengeType} ${usd(variant.price)}`).join(', ')

  const COPY: Record<ReplyLanguage, string> = {
    uk: `Акаунт ${usd(size)} має ${variants.length === 1 ? 'один варіант' : `${variants.length} варіанти`}: ${priceList}. Це базові fee, а не фінальна сума на checkout.`,
    ru: `Аккаунт ${usd(size)} имеет ${variants.length === 1 ? 'один вариант' : `${variants.length} варианта`}: ${priceList}. Это базовые fee, а не финальная сумма на checkout.`,
    en: `The ${usd(size)} account has ${variants.length === 1 ? 'one plan' : `${variants.length} plans`}: ${priceList}. These are base fees, not the checkout total.`,
    es: `La cuenta de ${usd(size)} tiene ${variants.length === 1 ? 'un plan' : `${variants.length} planes`}: ${priceList}. Son fees base, no el total en el checkout.`,
  }

  const citations: Citation[] = [{ section: 30, quote: PRICE_HEADER }]
  const verdict = verifyCitations(citations, [pricingGroundingSection(rows)])
  if (!verdict.ok) return null
  return { answer: COPY[lang], details, citations }
}

/** Markdown table of the index, for the worker prompt and the run report. */
export function faqTable(): string {
  const rows = ['| # | id | category | question (uk) | sections |', '|---:|---|---|---|---|']
  FAQ_ENTRIES.forEach((entry, index) => {
    const sections = entry.sections.length > 0 ? entry.sections.map((num) => `§${num}`).join(', ') : '§30 (pricing)'
    rows.push(`| ${index + 1} | \`${entry.id}\` | ${entry.category} | ${entry.asks[0] ?? entry.intent} | ${sections} |`)
  })
  return rows.join('\n')
}
