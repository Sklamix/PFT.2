/**
 * Grounding for the support assistant.
 *
 * The model answers only with statements backed by verbatim quotes from the
 * generated rulebook (see lib/rules/rulebook.ts and packages 0/1/3). This file
 * provides the two core mechanisms:
 *
 *  - `selectSections` — deterministic retrieval from the rulebook by keyword
 *    matching. No embeddings, no fuzziness: a small alias table and exact
 *    substring checks.
 *  - `verifyCitations` — mechanical citation validation. A fabricated sentence
 *    cannot survive this check because it must appear verbatim in the rulebook.
 */
import { getRulebook } from '../rules/rulebook'
import { normalizeTraderQuery } from './vocabulary'

export type GroundingSection = {
  num: number
  title: string
  markdown: string
  kind: 'rule' | 'surface' | 'pricing'
}

export type Citation = { section: number; quote: string }

export type CitationFailure =
  | 'no_citations'
  | 'too_many_citations'
  | 'unknown_section'
  | 'quote_too_short'
  | 'quote_not_found'

export type CitationVerdict = { ok: true } | { ok: false; failures: CitationFailure[] }

export const MIN_QUOTE_CHARS = 20
/**
 * A structured answer ("what to do" + "details") legitimately cites one rule
 * per step. The cap only exists to stop a model from citing the whole rulebook,
 * so it is generous: at 3 the gate rejected every correct multi-step plan with
 * `too_many_citations` and the trader saw a handoff card instead of the answer.
 */
export const MAX_CITATIONS = 8
export const MAX_SECTIONS = 5
export const MAX_SECTION_CHARS = 12_000

const TOKEN_REGEX = /[^\p{L}\p{N}]+/gu

/**
 * Normalization for quoting. Deterministic: strip markdown decoration, collapse
 * whitespace to single spaces, trim, lowercase. Used on the question, the
 * quotes and the rulebook text.
 */
export function normalizeForMatch(text: string): string {
  return String(text)
    .replace(/\r\n/g, '\n')
    .replace(/\*\*|__|\*|`/g, '')
    .replace(TOKEN_REGEX, ' ')
    .trim()
    .toLowerCase()
}

/** Sections are integers; a model may still write "§18.3", "30" or 18.3. */
const MAX_SECTION_NUMBER = 999

/**
 * Normalizes the `section` field of a citation. The NVIDIA provider has no
 * response schema, so it returns `"§18.3"` or `"30"` as strings while Gemini
 * returns numbers; without this every string citation was silently dropped,
 * `verifyCitations([])` returned `no_citations` and a correct answer became a
 * handoff. Truncating to the section number keeps the check strict: the quote
 * must still be verbatim in that section.
 */
export function coerceSectionNumber(value: unknown): number | null {
  let raw: number
  if (typeof value === 'number') {
    raw = value
  } else if (typeof value === 'string') {
    const cleaned = value.trim().replace(/^[§#]\s*/, '')
    if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null
    raw = Number(cleaned)
  } else {
    return null
  }
  if (!Number.isFinite(raw) || raw < 0 || raw > MAX_SECTION_NUMBER) return null
  return Math.trunc(raw)
}

/**
 * List markers ("1. ", "- ") are formatting, not content. Models quote across
 * two neighbouring bullets ("Вік — 18+. Одна підтверджена особа…") and the raw
 * markdown numbering sat between the two halves, so a factually verbatim quote
 * failed with `quote_not_found`. Stripping the markers cannot admit invented
 * text: the quoted words still have to appear contiguously in the section.
 */
const LIST_MARKER = /^[ \t]*(?:\d{1,3}[.)]|[-*+])[ \t]+/gm

export function normalizeSectionForQuote(markdown: string): string {
  return normalizeForMatch(String(markdown).replace(LIST_MARKER, ''))
}

const TOKENS_OF_A_QUESTION = /[^\p{L}\p{N}]+/u

/**
 * Function words. Every one of them appears in nearly every section, so a match
 * on them adds noise instead of signal: "що таке drawdown?" scored §1, §9, §4,
 * §5 and §6 equally on "що"/"таке" and pushed the section that actually defines
 * drawdown out of the five that fit. Dropping them makes the ranking depend on
 * the words that carry the question.
 */
const QUESTION_STOPWORDS = new Set([
  'а', 'але', 'без', 'був', 'буде', 'було', 'бути', 'в', 'вам', 'вас', 'ви', 'від', 'він', 'вона', 'вони', 'все', 'це', 'цей',
  'ця', 'ці', 'чи', 'чого', 'чому', 'що', 'щоб', 'як', 'яка', 'яке', 'який', 'які', 'якщо', 'якшо', 'до', 'для', 'де', 'є',
  'з', 'за', 'і', 'й', 'їх', 'її', 'їм', 'його', 'коли', 'кого', 'крім', 'крізь', 'мене', 'мені', 'мій', 'моя', 'моє', 'мої',
  'ми', 'на', 'над', 'нам', 'нас', 'не', 'ні', 'ніж', 'о', 'об', 'от', 'по', 'під', 'після', 'по', 'при', 'про', 'та', 'так',
  'таке', 'такий', 'там', 'те', 'теж', 'то', 'той', 'тому', 'тут', 'у', 'усе', 'хто', 'це', 'через', 'я', 'мене',
  'можна', 'можу', 'може', 'треба', 'потрібно', 'хочу', 'маю', 'скажіть', 'підкажіть', 'розкажіть', 'будь', 'ласка',
  'скільки', 'яким', 'якою', 'яких',
  // Russian
  'что', 'это', 'как', 'какой', 'какая', 'какие', 'если', 'или', 'для', 'при', 'про', 'без', 'мне', 'меня', 'мой',
  'моя', 'мои', 'мы', 'вы', 'они', 'он', 'она', 'там', 'тут', 'тоже', 'тогда', 'можно', 'нужно', 'хочу', 'есть', 'нет',
  // English
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'am', 'do', 'does', 'did', 'can', 'could', 'should',
  'would', 'will', 'i', 'my', 'me', 'we', 'you', 'your', 'it', 'its', 'this', 'that', 'these', 'those', 'how', 'what',
  'when', 'why', 'where', 'who', 'which', 'if', 'or', 'and', 'to', 'of', 'in', 'on', 'for', 'with', 'about', 'from',
  'at', 'by', 'there', 'much', 'many', 'any', 'some', 'please', 'tell', 'explain',
])

function tokenize(text: string): string[] {
  const tokens = text
    .split(TOKENS_OF_A_QUESTION)
    .filter((token) => token.length > 0 && !QUESTION_STOPWORDS.has(token))
  const unique: string[] = []
  for (const token of tokens) {
    if (!unique.includes(token)) unique.push(token)
  }
  return unique.slice(0, 40)
}

function sectionTokens(section: GroundingSection): string[] {
  return section.title.toLowerCase().split(TOKENS_OF_A_QUESTION).filter(Boolean)
}

/**
 * Alias table: sections + alternative terms used in questions (Ukrainian, Russian and English spellings).
 *
 * Terms are stems, not full words: a trader writes "виплати", "знижку" or
 * "челендж", and an exact form ("виплата") never matched them.
 */
const ALIASES: { sections: number[]; terms: string[] }[] = [
  { sections: [1], terms: ['терміни', 'визначення', 'термін', 'що таке', 'абревіатури'] },
  { sections: [2], terms: ['учасник', 'учасників', 'особа', 'дозволено', 'заборонено', ' KYC-профіль'] },
  { sections: [3], terms: ['pricing', 'ціни', 'ціна', 'варіант', 'plans', 'депозит', 'знижк', 'discount', 'промокод', 'promo', 'акці', 'купон'] },
  { sections: [4], terms: ['проходження', 'passing', 'нові ордери', 'close-only', 'челендж', 'challenge', 'евал', 'evaluation', 'оцінк', 'випробуван'] },
  { sections: [5], terms: ['daily loss', 'денний ліміт', 'higher of balance or equity', 'floating'] },
  { sections: [6], terms: ['drawdown', 'загальний збиток', 'high-water mark'] },
  { sections: [7], terms: ['trading day', 'торговий день', 'deadline', 'проходження оцінки'] },
  { sections: [8], terms: ['заблокувати', 'блокувати', 'закрити акаунт', 'закрити', 'terminat', 'пауз'] },
  { sections: [8, 18], terms: ['заблокувати акаунт', 'блокування акаунта', 'terminate account', 'block account'] },
  { sections: [9], terms: ['news', 'новин', 'blackout', 'economic'] },
  { sections: [10], terms: ['overnight', 'вихідні', 'weekend', 'holding', 'rollover'] },
  { sections: [11], terms: ['consistency', 'найкращий день', 'payout cycle', 'best trading day'] },
  { sections: [12], terms: ['спреди', 'спред', 'комісія', 'swaps', 'leverage', 'spreads'] },
  { sections: [13], terms: ['маркет-ордери', 'market-ордери', 'slippage', 'stop-loss', 'ордерів'] },
  { sections: [14], terms: ['заборонено', 'hedging', 'cross-account', 'overlap', 'відкривати'] },
  { sections: [15], terms: ['vpn', 'vps', 'країни', 'device'] },
  { sections: [16], terms: ['акаунтів', 'allocation', 'alokatsia', 'ліміту алокації'] },
  // "вивести на криптогаманець" named the topic but matched no alias, so the
  // question died with `no_matching_rules` before the model was called.
  { sections: [17], terms: ['payout', 'виплат', 'виведення', 'вивест', 'withdraw', 'split', 'pending payout', 'гаманець', 'криптогаман', 'usdt', 'bank wire'] },
  { sections: [18], terms: ['reset', 'ресет', 'add-on', 'frozen', 'фріз', 'static drawdown', 'fee', 'refund', 'повернен', 'скасуван'] },
  { sections: [19], terms: ['hard breach', 'soft breach', 'cross-account', 'cross account', 'cross-account hedging'] },
  { sections: [20], terms: ['payout review', 'review', 'перевірка', 'попередження'] },
  { sections: [21], terms: ['kyc', 'документи', 'selfie', 'jurisdictions'] },
  { sections: [22], terms: ['manifest', 'platform', 'stale', 'negative balance', 'додаток', 'застосун'] },
  { sections: [23], terms: ['commercial', 'rules version', 'spreads changes'] },
  { sections: [24], terms: ['дисклеймер', 'terms & conditions', 'rewards'] },
  { sections: [29], terms: ['версія', 'чінність', 'rules version'] },
]

/**
 * A term matches when it appears as a substring of the normalized question, or
 * (for single-word terms) when the term and a question token contain each other.
 */
function aliasTermMatches(term: string, questionTokens: string[], normalizedQuestion: string): boolean {
  if (term.length < 4) return false
  if (normalizedQuestion.includes(term)) return true
  return questionTokens.some((token) => token.length >= 4 && (term.includes(token) || token.includes(term)))
}

/**
 * Retrieves up to `maxSections` rulebook sections for a question.
 *
 * Strict scoring: +3 title-token prefix match, +3 alias match, +1 token in the
 * section markdown. Returns [] when nothing matches (a valid "no facts" answer).
 */
export function selectSections(
  question: string,
  options: { maxSections?: number; maxChars?: number; preferSections?: number[] } = {},
): GroundingSection[] {
  const maxSections = options.maxSections ?? MAX_SECTIONS
  const maxChars = options.maxChars ?? MAX_SECTION_CHARS
  /**
   * The FAQ index knows which section answers a recognised question even when
   * the wording is vague ("скільки коштує" carries no rulebook keyword). Such
   * sections are boosted, not substituted: every other match still competes for
   * the remaining slots, so the boost cannot hide a relevant rule.
   */
  const preferred = new Set(options.preferSections ?? [])

  // The query is spell-corrected first: "chalange" and "дровдаун" must reach the
  // same section as "challenge" and "drawdown", otherwise a typo silently turns
  // an answerable question into "nothing matches".
  const normalized = normalizeForMatch(normalizeTraderQuery(question))
  const tokens = tokenize(normalized)

  const sections = getRulebook().sections.map((section) => ({
    num: section.num,
    title: section.title,
    markdown: section.markdown,
    kind: 'rule' as const,
  }))

  const scored = sections.map((section) => {
    const titlePrefixes = new Set(sectionTokens(section).map((token) => token.slice(0, 4)))
    const normalizedMarkdown = normalizeForMatch(section.markdown)
    let score = preferred.has(section.num) ? 100 : 0
    for (const token of tokens) {
      if (titlePrefixes.has(token.slice(0, 4))) score += 3
      if (ALIASES.some((alias) => alias.sections.includes(section.num) && alias.terms.some((term) => aliasTermMatches(term, tokens, normalized)))) score += 3
      if (normalizedMarkdown.includes(token)) score += 1
    }
    return { section, score }
  })

  const selected = scored
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.section.num - b.section.num)
    .map(({ section }) => section)

  if (selected.length === 0) return []

  // Synthetic "Terms" section, added only when there is room.
  const termsSection = sections.find((section) => section.num === 1)
  if (termsSection && selected.length < maxSections && !selected.some((section) => section.num === 1)) {
    selected.push(termsSection)
  }

  const truncated = selected.slice(0, maxSections)

  const totalChars = truncated.reduce((sum, section) => sum + section.markdown.length, 0)
  if (totalChars > maxChars) {
    // Trim sections from the end; never cut a section in half.
    const fitted: GroundingSection[] = []
    let used = 0
    for (const section of truncated) {
      if (used + section.markdown.length > maxChars) break
      fitted.push(section)
      used += section.markdown.length
    }
    return fitted
  }

  return truncated
}

function verdictWith(failures: CitationFailure[]): CitationVerdict {
  return failures.length === 0 ? { ok: true } : { ok: false, failures }
}

/**
 * Adds rulebook sections by number to a retrieval result.
 *
 * The FAQ index knows which section answers a recognised question, but a
 * boosted section can still lose a slot to a higher-scoring one. If the
 * fallback then cites a section the request never contained, the citation gate
 * rejects a correct answer with `unknown_section` and the trader gets a handoff
 * for a question the rules do answer.
 */
export function includeSections(base: GroundingSection[], extra: number[]): GroundingSection[] {
  if (extra.length === 0) return base
  const wanted = new Set(extra)
  const result = [...base]
  for (const section of getRulebook().sections) {
    if (!wanted.has(section.num)) continue
    if (result.some((existing) => existing.num === section.num)) continue
    result.push({ num: section.num, title: section.title, markdown: section.markdown, kind: 'rule' })
  }
  return result
}

/**
 * Re-points a citation to the section that actually contains its quote.
 *
 * Models routinely quote a real sentence and attach the wrong section number
 * (a §-2 playbook line cited as §4, a §17 line cited as §18). The sentence is
 * grounded; only the label is wrong. Rewriting the label keeps the strict
 * per-section check in `verifyCitations` untouched and makes the audit trail
 * correct, instead of throwing away a fully grounded answer.
 *
 * A quote that appears in no section is left as-is, so the gate still rejects it.
 */
export function repairCitations(citations: Citation[], sections: GroundingSection[]): Citation[] {
  const normalized = new Map(sections.map((section) => [section.num, normalizeSectionForQuote(section.markdown)]))
  return citations.map((citation) => {
    const quote = normalizeForMatch(citation.quote)
    if (quote.length === 0) return citation
    if (normalized.get(citation.section)?.includes(quote)) return citation
    const owner = sections.find((section) => normalized.get(section.num)?.includes(quote))
    if (owner) return { section: owner.num, quote: citation.quote }

    // Not verbatim anywhere: try a near-verbatim sentence before giving up.
    const snapped = snapToSourceSentence(quote, sections, citation.section)
    return snapped ?? citation
  })
}

const QUOTE_TOKEN = /[^\p{L}\p{N}]+/u

function quoteTokens(text: string): string[] {
  return text.split(QUOTE_TOKEN).filter((token) => token.length > 0)
}

/** A sentence as it appears in the section, without its list marker. */
function sourceSentences(markdown: string): string[] {
  return String(markdown)
    .split(/(?<=[.!?…;:])\s+|\n+/)
    .map((sentence) => sentence.replace(/^[ \t]*(?:\d{1,3}[.)]|[-*+])[ \t]+/, '').trim())
    .filter((sentence) => sentence.length > 0)
}

/**
 * Finds the source sentence a quote is a near-copy of.
 *
 * A model that "fixes" the grammar of a quotation ("досягнута" -> "досягнуто")
 * is quoting correctly but not verbatim, and the strict gate then throws away a
 * correct answer. A candidate is accepted only when it has the same number of
 * words and exactly one word differs, that word contains no digit, and the two
 * words share a stem — so "90 днів" -> "30 днів" is refused, and so is any edit
 * that changes the meaning ("можете" -> "не можете").
 */
function snapToSourceSentence(quote: string, sections: GroundingSection[], preferred: number): Citation | null {
  const quoteParts = quoteTokens(quote)
  if (quoteParts.length < 3) return null

  const ordered = [...sections].sort((a, b) => Number(b.num === preferred) - Number(a.num === preferred))
  for (const section of ordered) {
    for (const sentence of sourceSentences(section.markdown)) {
      const parts = quoteTokens(normalizeForMatch(sentence))
      if (parts.length !== quoteParts.length) continue
      let differing = 0
      let acceptable = true
      for (let index = 0; index < parts.length; index += 1) {
        const source = parts[index]!
        const claimed = quoteParts[index]!
        if (source === claimed) continue
        differing += 1
        if (differing > 1 || !isMorphologicalVariant(source, claimed)) {
          acceptable = false
          break
        }
      }
      if (acceptable && differing === 1) return { section: section.num, quote: sentence }
    }
  }
  return null
}

/** Two spellings of the same word share a long stem and carry no digits. */
function isMorphologicalVariant(left: string, right: string): boolean {
  if (left.length < 4 || right.length < 4) return false
  if (/\d/.test(left) || /\d/.test(right)) return false
  let shared = 0
  while (shared < left.length && shared < right.length && left[shared] === right[shared]) shared += 1
  return shared >= 4
}

/** Mechanical citation validation — the grounding gate. See spec package 1. */
export function verifyCitations(citations: unknown, sections: GroundingSection[]): CitationVerdict {
  if (!Array.isArray(citations)) return verdictWith(['no_citations'])
  if (citations.length === 0) return verdictWith(['no_citations'])
  if (citations.length > MAX_CITATIONS) return verdictWith(['too_many_citations'])

  const failures: CitationFailure[] = []
  const sectionNums = new Set(sections.map((section) => section.num))
  const normalizedMarkdown = new Map(sections.map((section) => [section.num, normalizeSectionForQuote(section.markdown)]))

  for (const citation of citations) {
    if (typeof citation !== 'object' || citation === null || Array.isArray(citation)) {
      failures.push('unknown_section')
      continue
    }
    const record = citation as Record<string, unknown>
    if (typeof record.section !== 'number' || typeof record.quote !== 'string') {
      failures.push('unknown_section')
      continue
    }
    if (!sectionNums.has(record.section)) {
      failures.push('unknown_section')
      continue
    }
    const quote = normalizeForMatch(record.quote)
    if (quote.length < MIN_QUOTE_CHARS) {
      failures.push('quote_too_short')
      continue
    }
    const markdown = normalizedMarkdown.get(record.section) ?? ''
    if (!markdown.includes(quote)) failures.push('quote_not_found')
  }

  return verdictWith(failures)
}

/**
 * Stable ID of a quotable line: S10-3 is the third non-empty line of §10.
 * IDs come from the section number and line order, so the same rulebook version
 * always yields the same IDs across requests and redrafts.
 */
export function sentenceId(section: number, lineIndex: number): string {
  return `S${section}-${lineIndex + 1}`
}

/** A short citation token (S10-3) that stands for an exact source line. */
export function isCitationId(value: string): boolean {
  return /^S\d+-\d+$/i.test(value.trim())
}

/** A line without its list marker — the exact span a citation resolves to. */
function quotableLine(line: string): string {
  return line.replace(/^[ \t]*(?:\d{1,3}[.)]|[-*+])[ \t]+/, '').trim()
}

/**
 * Only lines long enough to pass the citation gate get an ID. Numbering skips
 * the short ones in both the renderer and the resolver, so a printed ID always
 * expands to a quote the gate can accept.
 */
function hasCitationId(line: string): boolean {
  return normalizeForMatch(quotableLine(line)).length >= MIN_QUOTE_CHARS
}

/**
 * Renders sections with a short ID in front of every quotable line. The line
 * itself stays unchanged after the ID, so the facts in the prompt remain
 * verbatim and the citation can be a short token instead of a retyped sentence.
 */
export function formatSectionsForPrompt(sections: GroundingSection[]): string {
  return sections
    .map((section) => {
      let lineIndex = 0
      const lines = String(section.markdown)
        .split('\n')
        .map((line) => {
          if (!hasCitationId(line)) return line
          const id = sentenceId(section.num, lineIndex)
          lineIndex += 1
          return `[${id}] ${line}`
        })
      return `§${section.num} — ${section.title}\n${lines.join('\n')}`
    })
    .join('\n\n')
}

/**
 * Expands an ID citation into the exact source line. This is a mechanical
 * lookup, not a relaxation of the gate: the resolved quote is the source text,
 * and an unknown ID is left untouched so `verifyCitations` rejects it.
 */
export function resolveCitationIds(citations: Citation[], sections: GroundingSection[]): Citation[] {
  const byId = new Map<string, Citation>()
  for (const section of sections) {
    let lineIndex = 0
    for (const line of String(section.markdown).split('\n')) {
      if (!hasCitationId(line)) continue
      byId.set(sentenceId(section.num, lineIndex).toLowerCase(), { section: section.num, quote: quotableLine(line) })
      lineIndex += 1
    }
  }
  return citations.map((citation) => {
    const raw = typeof citation.quote === 'string' ? citation.quote.trim().toLowerCase() : ''
    return byId.get(raw) ?? citation
  })
}
