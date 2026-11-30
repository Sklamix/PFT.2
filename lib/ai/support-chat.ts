import type { SupportCategory } from '@prisma/client'
import { createHash } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { addTraderMessage, createTicket } from '@/lib/support/service'
import type { SupportBrief } from '@/lib/support/brief'
import { SUPPORT_SYSTEM_INSTRUCTIONS, buildPftKnowledge, citableSections, RULES_SOURCE_VERSION } from './pft-knowledge'
import { coerceSectionNumber, includeSections, repairCitations, resolveCitationIds, selectSections, verifyCitations } from './grounding'
import { findForbiddenClaims } from './claim-guard'
import {
  calmReply,
  detectLanguage,
  hasPftDomainTerms,
  isAbusive,
  isOffTopic,
  isPersonalCase,
  offTopicReply,
  personalCaseCategory,
  socialReply,
} from './language'
import { AiUnavailableError, type AssistantGenerator, type AssistantResult, type ChatTurn } from './gemini'
import { GROQ_SECTION_BUDGET, generateAssistant, needsGroqBudget, resolveProvider } from './provider'
import { MAX_SECTION_CHARS } from './grounding'
import {
  prismaAiSupportIdempotencyStore,
  runIdempotentRequest,
  supportChatFingerprint,
  type IdempotencyStore,
} from './request-idempotency'
import { loadSupportPricing } from './support-pricing'
import { normalizeTraderQuery } from './vocabulary'
import { faqAnswer, matchFaq, pricingAnswer } from './faq'

export type Handoff = { publicId: string; subject: string; reused: boolean }

export type SupportChatResult = {
  answer: string | null
  /** Ordered actions for a "how do I…" answer, in the trader's language. */
  steps?: string[]
  /** Short bullets with limits, amounts, timing or conditions. */
  details?: string[]
  handoff: Handoff | null
  handoffReason: string | null
  /** True when the assistant could not answer and a handoff is available on request. */
  suggestedHandoff: boolean
  /** Category the model picked for an unanswered question, reused on confirmation. */
  suggestedCategory: SupportCategory | null
  /** Verbatim quotes from the rulebook backing the answer; empty when unresolved. */
  citations: { section: number; quote: string }[]
  /** Why the answer was not grounded: grounded | ungrounded | forbidden | no_matching_rules */
  grounding: 'grounded' | 'ungrounded' | 'forbidden' | 'no_matching_rules'
  /** Provider that actually produced the answer, when an AI call was made. */
  provider?: string | null
  /**
   * The rejected answer, kept for the admin audit only. It is stripped from the
   * trader response (app/api/support/ai/chat/route.ts) and is never shown to the
   * trader; without it a blocked answer is unreviewable.
   */
  reviewAnswer?: string | null
}

const GROUNDING_VALUES = ['grounded', 'ungrounded', 'forbidden', 'no_matching_rules'] as const

/** Persisted verdict, so the audit can tell a forbidden answer from an ungrounded one. */
function readGrounding(value: unknown): SupportChatResult['grounding'] | null {
  return typeof value === 'string' && (GROUNDING_VALUES as readonly string[]).includes(value)
    ? (value as SupportChatResult['grounding'])
    : null
}

function readReviewAnswer(record: Record<string, unknown>): string | null {
  return typeof record.reviewAnswer === 'string' ? record.reviewAnswer : null
}

/** Structured answer parts survive the idempotency cache; anything else is dropped. */
function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0).slice(0, 8)
}

/**
 * The provider is optional metadata. Omitting the key entirely for old cache
 * entries keeps a replayed result deep-equal to the original one.
 */
function readProvider(record: Record<string, unknown>): { provider?: string | null } {
  if (typeof record.provider === 'string') return { provider: record.provider }
  if (record.provider === null) return { provider: null }
  return {}
}

export function readSupportChatResult(value: unknown): SupportChatResult | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  if (typeof record.suggestedHandoff !== 'boolean') return null
  const suggestedCategoryRaw = record.suggestedCategory === null
    ? null
    : typeof record.suggestedCategory === 'string' ? record.suggestedCategory : undefined
  if (suggestedCategoryRaw === undefined) return null
  const suggestedCategory: SupportCategory | null =
    suggestedCategoryRaw === null ? null
      : SUPPORT_CATEGORIES.includes(suggestedCategoryRaw as SupportCategory) ? (suggestedCategoryRaw as SupportCategory) : null
  if (suggestedCategoryRaw !== null && suggestedCategory === null) return null
  if (typeof record.answer === 'string') {
    if (record.handoff !== null || record.handoffReason !== null || record.suggestedHandoff || suggestedCategory !== null) return null
    return {
      answer: record.answer,
      steps: readStringList(record.steps),
      details: readStringList(record.details),
      handoff: null,
      handoffReason: null,
      suggestedHandoff: false,
      suggestedCategory: null,
      citations: readCitations(record.citations),
      grounding: readGrounding(record.grounding) ?? 'grounded',
      reviewAnswer: readReviewAnswer(record),
      ...readProvider(record),
    }
  }
  if (record.answer !== null || typeof record.handoffReason !== 'string') return null

  if (record.handoff === null) {
    // A suggested handoff: no ticket exists yet, the trader must confirm first.
    if (!record.suggestedHandoff || suggestedCategory === null) return null
    return {
      answer: null,
      handoff: null,
      handoffReason: record.handoffReason,
      suggestedHandoff: true,
      suggestedCategory,
      citations: [],
      grounding: readGrounding(record.grounding) ?? 'ungrounded',
      reviewAnswer: readReviewAnswer(record),
      ...readProvider(record),
    }
  }

  if (!record.handoff || typeof record.handoff !== 'object' || Array.isArray(record.handoff)) return null
  const handoffValue = record.handoff as Record<string, unknown>
  if (
    typeof handoffValue.publicId !== 'string'
    || typeof handoffValue.subject !== 'string'
    || typeof handoffValue.reused !== 'boolean'
    || record.suggestedHandoff
  ) return null

  return {
    answer: null,
    handoff: {
      publicId: handoffValue.publicId,
      subject: handoffValue.subject,
      reused: handoffValue.reused,
    },
    handoffReason: record.handoffReason,
    suggestedHandoff: false,
    suggestedCategory: null,
    citations: [],
    grounding: readGrounding(record.grounding) ?? 'ungrounded',
    reviewAnswer: readReviewAnswer(record),
    ...readProvider(record),
  }
}

export class HandoffFailedError extends Error {
  constructor() {
    super('Support ticket could not be created')
    this.name = 'HandoffFailedError'
  }
}

/** Citation list validation for the idempotency cache: drop invalid entries, keep valid ones. */
function readCitations(value: unknown): SupportChatResult['citations'] {
  if (!Array.isArray(value)) return []
  const citations: SupportChatResult['citations'] = []
  for (const item of value) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue
    const record = item as Record<string, unknown>
    const section = coerceSectionNumber(record.section)
    if (section === null || typeof record.quote !== 'string' || record.quote.length === 0) continue
    citations.push({ section, quote: record.quote })
  }
  return citations
}

const HANDOFF_SUBJECT_PREFIX = 'Support chat:'
const DEDUPE_WINDOW_MS = 24 * 60 * 60_000
const SUPPORT_CATEGORIES: SupportCategory[] = ['GENERAL', 'CHALLENGE', 'PAYOUT', 'KYC', 'ACCOUNT', 'TECHNICAL', 'RULES']

/** Correlation id from the edge/platform, safe to log. */
function requestCorrelationId(request: Request) {
  const raw = request.headers.get('x-vercel-id') ?? request.headers.get('x-request-id') ?? null
  return raw ? raw.slice(0, 120) : null
}

/**
 * Structured, privacy-safe failure log: reason/status/code/model/request id only.
 * Never includes the API key, provider response bodies, user text or PII.
 */
function logAiFailure(error: unknown, request: Request) {
  const correlationId = requestCorrelationId(request)
  if (error instanceof AiUnavailableError) {
    console.warn(
      '[pft ai]',
      JSON.stringify({
        event: 'ai_unavailable',
        reason: error.reason,
        status: error.status,
        code: error.code,
        model: error.model,
        provider: error.provider,
        detail: error.detail,
        contentLength: error.contentLength,
        finishReason: error.finishReason,
        requestId: correlationId,
      }),
    )
    return
  }
  console.warn(
    '[pft ai]',
    JSON.stringify({
      event: 'ai_error',
      name: error instanceof Error ? error.name : 'unknown',
      requestId: correlationId,
    }),
  )
}

/**
 * Structured, privacy-safe answer log: section numbers, verdict, sizes and a
 * short hash of the answer. Never the answer body or user text.
 */
function logAiAnswer(input: {
  grounding: SupportChatResult['grounding']
  sections: { num: number }[]
  result: AssistantResult
  category: SupportCategory
  request: Request
  /** Why the gate rejected the answer, so an operator can tell a typo from a fabrication. */
  failures?: string[]
  claimHits?: string[]
}) {
  const { grounding, sections, result, category, request, failures, claimHits } = input
  console.info(
    '[pft ai]',
    JSON.stringify({
      event: 'ai_answer',
      grounding,
      sections: sections.map((section) => section.num),
      citations: result.citations.map((citation) => citation.section),
      citationCount: result.citations.length,
      failures: failures ?? [],
      claimHits: claimHits ?? [],
      answerLength: result.answer?.length ?? 0,
      answerHash: createHash('sha256').update(result.answer ?? '').digest('hex').slice(0, 16),
      category,
      requestId: requestCorrelationId(request),
    }),
  )
}

export function handoffSubject(message: string) {
  const cleaned = message.replace(/\s+/g, ' ').trim()
  const subject = `${HANDOFF_SUBJECT_PREFIX} ${cleaned.slice(0, 140)}`.slice(0, 160)
  return subject.length >= 4 ? subject : 'Support chat request'
}

type TraderContext = {
  kycStatus: string
  accounts: { displayId: string; status: string; planSize: number; phase: string }[]
}

async function loadTraderContext(userId: string): Promise<TraderContext | null> {
  try {
    return await prisma.user.findUnique({
      where: { id: userId },
      select: {
        kycStatus: true,
        accounts: {
          select: { displayId: true, status: true, planSize: true, phase: true },
          orderBy: { createdAt: 'desc' },
          take: 3,
        },
      },
    })
  } catch {
    return null
  }
}

function buildBrief(input: {
  source: HandoffSource
  reason: string
  category: SupportCategory
  history: ChatTurn[]
  context: TraderContext | null
}): SupportBrief {
  return {
    source: input.source,
    reason: input.reason,
    category: input.category,
    rulesVersion: RULES_SOURCE_VERSION,
    history: input.history.slice(-4).map((turn) => ({
      role: turn.role,
      content: turn.content.replace(/\s+/g, ' ').slice(0, 400),
    })),
    context: {
      kycStatus: input.context?.kycStatus ?? 'unknown',
      accounts: (input.context?.accounts ?? []).map((account) => ({
        displayId: account.displayId,
        status: account.status,
        planSize: account.planSize,
        phase: account.phase,
      })),
    },
  }
}

async function findRecentHandoffTicket(userId: string) {
  try {
    return await prisma.supportTicket.findFirst({
      where: {
        userId,
        subject: { startsWith: HANDOFF_SUBJECT_PREFIX },
        status: { not: 'CLOSED' },
        updatedAt: { gte: new Date(Date.now() - DEDUPE_WINDOW_MS) },
      },
      orderBy: { updatedAt: 'desc' },
      select: { publicId: true, subject: true },
    })
  } catch {
    return null
  }
}

export type SupportChatDependencies = {
  loadPricing: typeof loadSupportPricing
  loadTraderContext: typeof loadTraderContext
  findRecentHandoffTicket: typeof findRecentHandoffTicket
  addTraderMessage: typeof addTraderMessage
  createTicket: typeof createTicket
  idempotencyStore: IdempotencyStore
}

const DEFAULT_DEPENDENCIES: SupportChatDependencies = {
  loadPricing: loadSupportPricing,
  loadTraderContext,
  findRecentHandoffTicket,
  addTraderMessage,
  createTicket,
  idempotencyStore: prismaAiSupportIdempotencyStore,
}

/**
 * Answers a trader question. When the assistant cannot answer a question
 * confidently, it does NOT open a ticket on its own: it returns
 * `suggestedHandoff` and the trader decides (`forceHandoff: true` confirms the
 * transfer). A confirmed handoff always makes sure a human sees it: the message
 * is appended to the trader's recent assistant handoff ticket, or a new ticket
 * is created. The response never claims a transfer that was not stored.
 */
export type HandoffSource = 'agent' | 'user' | 'system'

/**
 * The client gives up after 20s, so a redraft must not push the answer past
 * this point; the first attempt keeps the provider's own budget.
 */
const ANSWER_DEADLINE_MS = 17_000
const MIN_REDRAFT_MS = 4_000
/** Drafts tried when the only problem is how the model retyped a quotation. */
const MAX_DRAFTS = 3

/** Only a retyped-quote problem is worth a redraft; a real fabrication is not. */
function needsRedraft(evaluation: { verdict: { ok: boolean; failures?: string[] }; claims: unknown[] }): boolean {
  if (evaluation.claims.length > 0) return false
  if (evaluation.verdict.ok) return false
  const failures = evaluation.verdict.failures ?? []
  return failures.length > 0 && failures.every((failure) => failure === 'quote_not_found' || failure === 'quote_too_short')
}

/**
 * Handoff input. `handoffSource` is stored on the ticket's first message so
 * staff can tell an agent-suggested transfer from a user-requested one.
 */
export type HandoffInput = {
  userId: string
  message: string
  history: ChatTurn[]
  forceHandoff: boolean
  idempotencyKey: string
  /** Category proposed by a previous suggestion; used only with forceHandoff. */
  suggestedCategory?: SupportCategory
  /** Why the model could not answer; used only with a confirmed handoff. */
  suggestedReason?: string
  handoffSource?: HandoffSource
  request: Request
  generate?: AssistantGenerator
}

export async function handleSupportChat(input: HandoffInput, overrides: Partial<SupportChatDependencies> = {}): Promise<SupportChatResult> {
  const dependencies = { ...DEFAULT_DEPENDENCIES, ...overrides }
  const operation = () => handleSupportChatOnce(input, dependencies)

  return runIdempotentRequest(
    dependencies.idempotencyStore,
    input.userId,
    input.idempotencyKey,
    supportChatFingerprint({
      message: input.message,
      history: input.history,
      forceHandoff: input.forceHandoff,
      suggestedCategory: input.suggestedCategory ?? null,
      suggestedReason: input.forceHandoff ? (input.suggestedReason ?? null) : null,
      handoffSource: input.handoffSource ?? null,
    }),
    operation,
    readSupportChatResult,
  )
}

async function handleSupportChatOnce(
  input: HandoffInput,
  dependencies: SupportChatDependencies,
): Promise<SupportChatResult> {
  const pricing = await dependencies.loadPricing()
  // Follow-ups ("and what about yesterday?") carry no topic of their own, so the
  // previous user turn joins the retrieval query (spec: 3.3).
  // Spelling is normalised before any router sees the message. Without this a
  // single typo ("chalange", "дровдаун", "пейаут") removed every product term,
  // the message was dismissed as off-topic, and the model never saw it.
  const query = normalizeTraderQuery(input.message)
  const previousUserTurn = normalizeTraderQuery(
    [...input.history].reverse().find((turn) => turn.role === 'user')?.content ?? '',
  )
  // A confirmed handoff must not be second-guessed by the FAQ index.
  const faq = input.forceHandoff ? null : matchFaq(query)
  // The budget is chosen before the model call. When Groq is only the failover,
  // the retrieval still has to be small enough for its 8K TPM limit.
  const provider = resolveProvider()
  const sectionBudget = needsGroqBudget(provider) ? GROQ_SECTION_BUDGET : MAX_SECTION_CHARS
  const sections = includeSections(
    selectSections(`${previousUserTurn}\n${query}`, { preferSections: faq?.entry.sections, maxChars: sectionBudget }),
    // The sections the FAQ answers from must be present, otherwise its own
    // fallback would cite a section this request never carried.
    faq?.entry.sections ?? [],
  )
  // The model must be able to cite everything it is shown: the rulebook hits, the
  // §0 surface block (the only place that says "there is no Freeze button") and the
  // §-1 pricing block. Verifying against the rulebook hits alone rejects the two
  // blocks that answer interface and price questions.
  const citable = citableSections(sections, pricing)
  const knowledge = buildPftKnowledge({
    pricing,
    sections,
    faqHint: faq
      ? `The trader is asking "${faq.entry.asks[0] ?? faq.entry.intent}". Intent: ${faq.entry.intent}. This is one of the most common PFT questions. Answer it directly from the sections above.`
      : undefined,
  })
  const generate = input.generate ?? generateAssistant

  /**
   * A recognised question still gets a checked answer when the model cannot
   * produce one. The text is the FAQ fallback, but it only ships after the same
   * citation gate and claim guard a model draft has to pass.
   */
  const faqFallback = (): SupportChatResult | null => {
    if (!faq) return null
    const lang = detectLanguage(input.message)
    // A price question is answered from the live rows, never from prose.
    const priced = faq.entry.pricing ? pricingAnswer(pricing, input.message, lang) : null
    const resolved = priced ?? faqAnswer(faq.entry, lang, citable)
    if (!resolved) return null
    console.info('[pft ai]', JSON.stringify({
      event: 'ai_faq_fallback',
      id: faq.entry.id,
      score: Number(faq.score.toFixed(2)),
      requestId: requestCorrelationId(input.request),
    }))
    return {
      answer: resolved.answer,
      steps: [],
      details: 'details' in resolved && Array.isArray(resolved.details) ? resolved.details : [],
      handoff: null,
      handoffReason: null,
      suggestedHandoff: false,
      suggestedCategory: null,
      citations: resolved.citations,
      grounding: 'grounded',
      reviewAnswer: null,
    }
  }

  // Conversational messages are answered here, before retrieval and before the
  // model. The check must not depend on `sections.length === 0`: retrieval matches
  // the bare token "як", so "Як твої справи?" used to come back with §1, §4, §5
  // and §6 attached, the model had no rule to apply, and the trader got an
  // "assistant unavailable" handoff for a friendly hello.
  if (!input.forceHandoff) {
    const smallTalk = socialReply(query)
    if (smallTalk) {
      return {
        answer: smallTalk,
        handoff: null,
        handoffReason: null,
        suggestedHandoff: false,
        suggestedCategory: null,
        citations: [],
        grounding: 'grounded',
        reviewAnswer: null,
      }
    }
    // Pure abuse — profanity with no product question behind it. Answered here,
    // not by the model: a calm reply carries no citations, so the grounding gate
    // rejected it with `no_citations` and turned an insult into a support ticket.
    // Abuse that hides a real problem keeps its product vocabulary and falls
    // through to the normal path.
    if (isAbusive(input.message) && !hasPftDomainTerms(input.message)) {
      return {
        answer: calmReply(detectLanguage(input.message)),
        handoff: null,
        handoffReason: null,
        suggestedHandoff: false,
        suggestedCategory: null,
        citations: [],
        grounding: 'grounded',
        reviewAnswer: null,
      }
    }
    // A personal failure ("my payout has not arrived", "I cannot log in") is a
    // case, not a rules question: no rule can say what happened to this account.
    // The prompt asks the model to hand these off and it kept answering with the
    // general rule, which is the worst reply for someone waiting for money.
    if (isPersonalCase(query)) {
      return {
        answer: null,
        handoff: null,
        handoffReason: 'real_case_needs_account_data',
        suggestedHandoff: true,
        suggestedCategory: personalCaseCategory(input.message),
        citations: [],
        grounding: 'ungrounded',
        reviewAnswer: null,
      }
    }
    // Short message, no product vocabulary: "яка погода?", "розкажи жарт".
    // Checked before retrieval on purpose — retrieval matches stopwords like
    // "як" and would attach rule sections to a question that has nothing to do
    // with the platform, which is what pushed the model into a handoff.
    if (isOffTopic(query) && !isAbusive(input.message)) {
      return {
        answer: offTopicReply(detectLanguage(input.message)),
        handoff: null,
        handoffReason: null,
        suggestedHandoff: false,
        suggestedCategory: null,
        citations: [],
        grounding: 'grounded',
        reviewAnswer: null,
      }
    }
  }

  if (!input.forceHandoff && sections.length === 0 && !faq) {
    // Nothing in the rulebook matches and it is not small talk. An off-topic
    // question ("what's the weather?") gets a polite scope answer: a human agent
    // cannot answer it either, so escalating only burns the trader's time. Only a
    // message that talks about the product — but in a way the rules do not cover
    // — is a real case for a human.
    if (!hasPftDomainTerms(query) && !isAbusive(input.message)) {
      return {
        answer: offTopicReply(detectLanguage(input.message)),
        handoff: null,
        handoffReason: null,
        suggestedHandoff: false,
        suggestedCategory: null,
        citations: [],
        grounding: 'grounded',
        reviewAnswer: null,
      }
    }
    return {
      answer: null,
      handoff: null,
      handoffReason: 'no_matching_rules',
      suggestedHandoff: true,
      suggestedCategory: 'GENERAL',
      citations: [],
      grounding: 'no_matching_rules',
      reviewAnswer: null,
    }
  }

  // A confirmed handoff keeps the category and reason the model picked for the
  // original suggestion; a forced handoff without a suggestion states it plainly.
  let category: SupportCategory = input.suggestedCategory ?? 'GENERAL'
  let reason: string | null = input.forceHandoff ? (input.suggestedReason ?? 'user_requested_human') : null

  if (!input.forceHandoff) {
    // Grounding gate (spec 4.5): an answer is only shipped when its citations
    // are mechanically valid and it contains no forbidden claim. A quote that is
    // verbatim in the facts but carries the wrong section number is a labelling
    // mistake, not a fabrication, so the label is repaired first.
    const evaluate = (result: AssistantResult) => {
      // An ID citation is expanded to its exact source line before repair and
      // verification: the gate stays strict, the model writes a short token.
      const citations = repairCitations(resolveCitationIds(result.citations, citable), citable)
      const verdict = verifyCitations(citations, citable)
      // The claim guard must read every part of the answer: a fabrication in a
      // step or a bullet is just as wrong as one in the lead sentence.
      const answerText = [result.answer, ...(result.steps ?? []), ...(result.details ?? [])].join('\n')
      const claims = findForbiddenClaims(answerText, citable)
      return { result, citations, verdict, claims }
    }

    const startedAt = Date.now()
    let usedProvider: string | null = null
    try {
      const generated = await generate({
        systemInstruction: SUPPORT_SYSTEM_INSTRUCTIONS,
        knowledge,
        history: input.history,
        message: input.message,
      })
      usedProvider = generated.provider ?? resolveProvider()
      let evaluation = evaluate(generated)

      // Redrafts when the only problem is how the model retyped a quotation: a
      // correct answer with a paraphrased quote used to become a handoff. The
      // model is non-deterministic, so another draft usually quotes cleanly.
      // Bounded by the answer deadline, so it can never hang the panel.
      for (let draft = 1; draft < MAX_DRAFTS; draft += 1) {
        if (!evaluation.result.resolved || !needsRedraft(evaluation)) break
        const remaining = ANSWER_DEADLINE_MS - (Date.now() - startedAt)
        if (remaining < MIN_REDRAFT_MS) break
        try {
          const redraft = await generate({
            systemInstruction: SUPPORT_SYSTEM_INSTRUCTIONS,
            knowledge,
            history: input.history,
            message: input.message,
            signal: AbortSignal.timeout(remaining),
          })
          if (!redraft.resolved) continue
          const next = evaluate(redraft)
          if (next.verdict.ok && next.claims.length === 0) {
            evaluation = next
            break
          }
        } catch (error) {
          logAiFailure(error, input.request)
          break
        }
      }

      const { result, citations, verdict, claims } = evaluation
      if (result.resolved) {
        const grounding = !verdict.ok ? 'ungrounded' : claims.length > 0 ? 'forbidden' : 'grounded'
        logAiAnswer({
          grounding,
          sections,
          result: { ...result, citations },
          category,
          request: input.request,
          failures: verdict.ok ? [] : verdict.failures,
          claimHits: claims.map((claim) => claim.id),
        })
        if (!verdict.ok || claims.length > 0) {
          // A draft can be rejected for the wording of one quote while the FAQ
          // entry answers the same question from verified source lines. Use it
          // before offering a human; a checked answer beats a handoff.
          const fallback = faqFallback()
          if (fallback) return fallback
          return {
            answer: null,
            handoff: null,
            handoffReason: claims.length > 0 ? 'forbidden_claim' : 'ungrounded_answer',
            suggestedHandoff: true,
            suggestedCategory: result.category,
            citations: [],
            grounding,
            reviewAnswer: result.answer,
            provider: usedProvider,
          }
        }
        return {
          answer: result.answer,
          steps: result.steps ?? [],
          details: result.details ?? [],
          handoff: null,
          handoffReason: null,
          suggestedHandoff: false,
          suggestedCategory: null,
          citations,
          grounding,
          reviewAnswer: null,
          provider: usedProvider,
        }
      }
      category = result.category
      reason = result.handoffReason ?? 'not_covered_by_rules'
    } catch (error) {
      logAiFailure(error, input.request)
      reason = error instanceof AiUnavailableError ? error.reason : 'ai_unavailable'
      if (error instanceof AiUnavailableError && error.provider) usedProvider = error.provider
    }
    // Offer the transfer; the ticket is created only when the trader confirms.
    // The model's category rides along so the confirmation does not lose it.
    const fallback = faqFallback()
    if (fallback) return fallback
    return { answer: null, handoff: null, handoffReason: reason, suggestedHandoff: true, suggestedCategory: category, citations: [], grounding: 'ungrounded', reviewAnswer: null, provider: usedProvider }
  }

  const finalReason = reason ?? 'not_covered_by_rules'
  const context = await dependencies.loadTraderContext(input.userId)
  const brief = buildBrief({
    source: input.handoffSource ?? 'user',
    reason: finalReason,
    category,
    history: input.history,
    context,
  })

  // Reuse a recent assistant handoff ticket instead of spamming a new one.
  const existing = await dependencies.findRecentHandoffTicket(input.userId)
  if (existing) {
    const appended = await dependencies.addTraderMessage({
      userId: input.userId,
      ref: existing.publicId,
      body: input.message,
      idempotencyKey: input.idempotencyKey,
      messageMetadata: brief,
      request: input.request,
    }).catch(() => null)
    if (appended && !('error' in appended)) {
      return {
        answer: null,
        handoff: { publicId: existing.publicId, subject: existing.subject, reused: true },
        handoffReason: finalReason,
        suggestedHandoff: false,
        suggestedCategory: null,
        citations: [],
        grounding: 'ungrounded',
        reviewAnswer: null,
      }
    }
    // Closed or otherwise unavailable: fall through and create a fresh ticket.
  }

  try {
    // A retry that races this call uses the same idempotency key, which maps to
    // a deterministic publicId: the unique index makes the second insert lose
    // and return the ticket created by the first request.
    const ticket = await dependencies.createTicket({
      userId: input.userId,
      subject: handoffSubject(input.message),
      category,
      body: input.message,
      request: input.request,
      idempotencyKey: input.idempotencyKey,
      messageMetadata: brief,
    })
    return {
      answer: null,
      handoff: { publicId: ticket.publicId, subject: ticket.subject, reused: ticket.reused },
      handoffReason: finalReason,
      suggestedHandoff: false,
      suggestedCategory: null,
      citations: [],
      grounding: 'ungrounded',
      reviewAnswer: null,
    }
  } catch {
    // Never claim a transfer that was not stored.
    console.warn('[pft ai]', JSON.stringify({ event: 'ai_handoff_failed', requestId: requestCorrelationId(input.request) }))
    throw new HandoffFailedError()
  }
}
