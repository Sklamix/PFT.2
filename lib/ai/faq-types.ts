import type { SupportCategory } from '@prisma/client'

/**
 * One of the 100 questions traders actually ask.
 *
 * The index is not a table of canned replies: `cites` points at the rulebook
 * lines that answer the question, so the entry routes retrieval and can also
 * produce a checked answer when the model is unavailable. `answer` is therefore
 * a *fallback*, not the normal path — the model writes the reply in its own
 * words, and this text is only used when the model would otherwise hand off.
 */
export type FaqEntry = {
  /** Stable slug, also used in logs so a failure names the question. */
  id: string
  category: SupportCategory
  /** What the trader is really asking. Given to the model as an intent hint. */
  intent: string
  /** How the question is phrased. Used for matching, and as the worker's table. */
  asks: string[]
  /** Canonical tokens that make a bare one-word question this entry. */
  keys?: string[]
  /** True for "what is X" entries: a bare term then means "explain X". */
  definition?: boolean
  /** Rulebook sections that hold the answer; retrieval is biased towards them. */
  sections: number[]
  /**
   * True for a question answered by the live pricing table. The answer is
   * composed from the rows at request time and must never be frozen in prose.
   */
  pricing?: boolean
  /**
   * Anchors into the rulebook: the source line must contain this text. Resolved
   * to the exact line at load time, so a quote can never drift from the source.
   */
  cites: { section: number; contains: string }[]
  /**
   * Fallback answer per language, used only when the model cannot answer.
   * Omitted for entries whose answer is not a rule — prices come from the
   * pricing table at request time and must never be cached in prose.
   */
  answer?: { uk: string; ru: string; en: string }
}
