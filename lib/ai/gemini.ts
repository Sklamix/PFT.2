import type { SupportCategory } from '@prisma/client'
import { categoryFromModel } from './pft-knowledge'
import { MAX_CITATIONS, MIN_QUOTE_CHARS, coerceSectionNumber, isCitationId, normalizeForMatch, type Citation } from './grounding'
import { AiUnavailableError, classifyGeminiFailure, type AiFailure } from './errors'

export type { AiFailure }
export { AiUnavailableError }

/**
 * Provider-agnostic contract shared by every AI backend (Gemini, NVIDIA NIM):
 * `ChatTurn`, `AssistantResult`, `AssistantGenerator` and
 * `parseAssistantResponse` are imported by `lib/ai/nvidia.ts` as well.
 */
export type ChatTurn = { role: 'user' | 'assistant'; content: string }

export type AssistantResult = {
  answer: string
  /**
   * Ordered actions ("what to do"), already in the trader's language. Separate
   * from `answer` so the panel can render a real list: a 30B model ignores
   * "format it as markdown" often enough that the trader got a wall of text.
   */
  steps?: string[]
  /** Short bullets with limits, amounts, timing or conditions. */
  details?: string[]
  resolved: boolean
  category: SupportCategory
  handoffReason: string | null
  /** 1–3 verbatim quotes from the provided sections. Empty when unresolved. */
  citations: Citation[]
  /** Provider that actually produced this result (set by the provider wrapper). */
  provider?: string
}

export type AssistantGenerator = (input: {
  systemInstruction: string
  knowledge: string
  history: ChatTurn[]
  message: string
  signal?: AbortSignal
  /** 1-based retry attempt, so a provider can escalate its format reminder. */
  attempt?: number
}) => Promise<AssistantResult>

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite'
/**
 * Kept below the client's 20s deadline so the answer still arrives, and below
 * the platform function timeout so the operator handoff can still run. 7s was
 * enough for a one-line reply but not for a structured answer with citations,
 * so a slow-but-correct response was thrown away and became a handoff.
 */
export const TIMEOUT_MS = 13_000

/** Shortest handoff reason we accept when the model omits the answer text. */
const MIN_HANDOFF_REASON_LENGTH = 3

/** Caps for the structured lists: enough for a plan, never a wall of text. */
const MAX_STEPS = 6
const MAX_DETAILS = 6
const MAX_ITEM_CHARS = 240

/** Reads an optional array of short strings, dropping empty or oversized items. */
function parseStringList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return []
  const items: string[] = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const item = entry.trim().replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').slice(0, MAX_ITEM_CHARS)
    if (item.length === 0) continue
    items.push(item)
    if (items.length >= limit) break
  }
  return items
}

function handoffReasonFromModel(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length >= MIN_HANDOFF_REASON_LENGTH ? trimmed.slice(0, 300) : null
}

/** Attempts JSON.parse; returns undefined when the text is not valid JSON. */
function tryParseJson(text: string): unknown | undefined {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/**
 * Returns the first complete JSON object embedded in arbitrary model text.
 * The scan tracks string state and escapes, so braces inside string values and
 * nested objects are balanced correctly.
 */
export function extractJsonObject(text: string): string | null {
  const start = text.indexOf('{')
  if (start < 0) return null

  let depth = 0
  let inString = false
  let escaped = false

  for (let index = start; index < text.length; index += 1) {
    const char = text[index]!

    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }

    if (char === '"') {
      inString = true
    } else if (char === '{') {
      depth += 1
    } else if (char === '}') {
      depth -= 1
      if (depth === 0) return text.slice(start, index + 1)
    }
  }

  return null
}

/**
 * Repairs the two defects a model actually produces when it writes a long JSON
 * string: raw newlines or tabs inside a string literal (illegal in JSON) and a
 * trailing comma before a closing brace or bracket. Both are mechanical, so they
 * are fixed without guessing at content. Anything else stays invalid and still
 * fails the gate.
 */
export function repairJsonText(text: string): string {
  let out = ''
  let inString = false
  let escaped = false
  for (const char of text) {
    if (inString) {
      if (escaped) {
        out += char
        escaped = false
        continue
      }
      if (char === '\\') {
        out += char
        escaped = true
        continue
      }
      if (char === '"') {
        out += char
        inString = false
        continue
      }
      if (char === '\n') {
        out += '\\n'
        continue
      }
      if (char === '\r') continue
      if (char === '\t') {
        out += '\\t'
        continue
      }
      out += char
      continue
    }
    if (char === '"') {
      out += char
      inString = true
      continue
    }
    out += char
  }
  return out.replace(/,\s*([}\]])/g, '$1')
}

/**
 * Strict parse first, then a balanced-brace extraction, then a mechanical
 * repair. Extraction only recovers the object; the assistant-response
 * validation below still decides whether the content is acceptable.
 */
function parseModelJson(text: string): unknown {
  const direct = tryParseJson(text)
  if (direct !== undefined) return direct

  const extracted = extractJsonObject(text)
  if (!extracted) {
    // No JSON object at all: the model replied with prose or a refusal.
    throw new AiUnavailableError('unavailable', { detail: 'invalid_json_text' })
  }

  const recovered = tryParseJson(extracted)
  if (recovered !== undefined) return recovered

  // An object-like span exists but is not valid JSON. Long answers are the usual
  // cause: a literal newline inside the "details" array makes the whole reply
  // unparseable, and the trader then sees "the assistant is unavailable".
  const repaired = tryParseJson(repairJsonText(extracted))
  if (repaired !== undefined) return repaired

  throw new AiUnavailableError('unavailable', { detail: 'invalid_json_object' })
}

/** The NVIDIA contract is prompt-only, so a model may answer "true"/"yes" instead of true. */
function coerceBoolean(value: unknown): boolean {
  if (value === true) return true
  if (typeof value === 'string') return ['true', 'yes', '1'].includes(value.trim().toLowerCase())
  if (typeof value === 'number') return value === 1
  return false
}

/** Parses the structured model reply. Malformed or empty answers escalate. */
export function parseAssistantResponse(text: string): AssistantResult {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/, '')
    .trim()

  const parsed = parseModelJson(cleaned)

  const record = (parsed ?? {}) as Record<string, unknown>
  const answer = typeof record.answer === 'string' ? record.answer.trim() : ''
  const resolved = coerceBoolean(record.resolved)
  const handoffReason = handoffReasonFromModel(record.handoffReason)

  if (!answer) {
    // A negative result may omit the answer, but only when it names a usable
    // reason. Anything else (including resolved=true) is a malformed reply.
    if (!resolved && handoffReason) {
      return {
        answer: '',
        steps: [],
        details: [],
        resolved: false,
        category: categoryFromModel(record.category),
        handoffReason,
        citations: parseCitations(record.citations),
      }
    }
    throw new AiUnavailableError('unavailable', { detail: 'empty_answer' })
  }

  return {
    answer: answer.slice(0, 4_000),
    steps: parseStringList(record.steps, MAX_STEPS),
    details: parseStringList(record.details, MAX_DETAILS),
    resolved,
    category: categoryFromModel(record.category),
    handoffReason,
    citations: parseCitations(record.citations),
  }
}

/**
 * Accepts the citation list; invalid entries are dropped (verifyCitations rejects the rest).
 *
 * Extras beyond MAX_CITATIONS are dropped instead of failing the whole answer:
 * a model that cites one sentence per step produced 17 citations for a correct
 * five-step plan, and rejecting the list threw away the answer. Every quote that
 * survives is still checked verbatim, so dropping extras cannot hide a
 * fabrication — it only discards redundancy.
 *
 * A quote too short to mean anything ("Вік — 18+") is dropped for the same
 * reason: it cannot support a claim, and one stub quote must not void an
 * otherwise fully quoted answer.
 */
function parseCitations(value: unknown): Citation[] {
  if (!Array.isArray(value)) return []
  const citations: Citation[] = []
  for (const item of value.slice(0, MAX_CITATIONS)) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue
    const record = item as Record<string, unknown>
    const section = coerceSectionNumber(record.section)
    if (section === null || typeof record.quote !== 'string' || record.quote.length === 0) continue
    // An ID token is short by design. It is kept here and expanded to the exact
    // source line before the gate, where the normal minimum length applies.
    if (!isCitationId(record.quote) && normalizeForMatch(record.quote).length < MIN_QUOTE_CHARS) continue
    citations.push({ section, quote: record.quote })
  }
  return citations
}

/**
 * Real Gemini generator. The API key is read on the server only; the client
 * never sees it. Errors are normalised so callers can escalate to a human.
 *
 * `deps.parse` lets a caller that speaks a different reply contract (the staff
 * desk) reuse this generator with its own parser; the trader path keeps the
 * strict default.
 */
export const generateWithGemini = async (
  { systemInstruction, knowledge, history, message, signal }: Parameters<AssistantGenerator>[0],
  deps: { parse?: (text: string) => AssistantResult } = {},
): Promise<AssistantResult> => {
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) throw new AiUnavailableError('missing_key', { model })

  const { GoogleGenAI, Type } = await import('@google/genai')
  const ai = new GoogleGenAI({ apiKey })

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        ...history.map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.content }] })),
        { role: 'user', parts: [{ text: message }] },
      ],
      config: {
        systemInstruction: `${systemInstruction}\n\nPFT GROUNDED FACTS:\n${knowledge}`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING },
            steps: { type: Type.ARRAY, items: { type: Type.STRING } },
            details: { type: Type.ARRAY, items: { type: Type.STRING } },
            resolved: { type: Type.BOOLEAN },
            category: {
              type: Type.STRING,
              enum: ['GENERAL', 'CHALLENGE', 'PAYOUT', 'KYC', 'ACCOUNT', 'TECHNICAL', 'RULES'],
            },
            handoffReason: { type: Type.STRING },
            citations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: { section: { type: Type.NUMBER }, quote: { type: Type.STRING } },
                required: ['section', 'quote'],
              },
            },
          },
          required: ['answer', 'resolved', 'category', 'citations'],
        },
        temperature: 0.2,
        maxOutputTokens: 1_400,
        abortSignal: signal ?? AbortSignal.timeout(TIMEOUT_MS),
      },
    })
    const text = typeof response.text === 'string' ? response.text : ''
    return (deps.parse ?? parseAssistantResponse)(text)
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      // Keep the parsed failure reason, annotate it with safe provider metadata.
      if (!error.model) error.model = model
      throw error
    }
    const status =
      typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : null
    const codeValue = (error as { code?: unknown })?.code
    throw new AiUnavailableError(classifyGeminiFailure(error), {
      status,
      code: typeof codeValue === 'string' || typeof codeValue === 'number' ? codeValue : null,
      model,
    })
  }
}
