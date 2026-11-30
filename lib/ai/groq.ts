import { AiUnavailableError, classifyGroqFailure } from './errors'
import { parseAssistantResponse, type AssistantGenerator, type AssistantResult, type ChatTurn } from './gemini'

/**
 * Groq provider (OpenAI-compatible).
 *
 * Endpoint: POST {base}/chat/completions, Authorization: Bearer ${GROQ_API_KEY}.
 * Prompt-only JSON contract (no response_format), mirroring NVIDIA.
 */

export const GROQ_BASE_URL = 'https://api.groq.com/openai/v1'
export const GROQ_DEFAULT_MODEL = 'qwen/qwen3.8-27b'
/** Kept below the client's 20s deadline so a slow answer is not thrown away. */
export const GROQ_TIMEOUT_MS = 13_000
export const GROQ_ATTEMPT_TIMEOUT_MS = 8_000

function attemptSignal(outer: AbortSignal | undefined, attemptTimeoutMs: number): AbortSignal {
  const slice = AbortSignal.timeout(attemptTimeoutMs)
  if (!outer) return slice
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([outer, slice]) : slice
}

const MAX_OUTPUT_TOKENS = 1_400
const TEMPERATURE = 0.2

const JSON_CONTRACT = [
  'Reply with a single JSON object and nothing else.',
  'Shape: {"answer": string, "steps": string[], "details": string[], "resolved": boolean, "category": "GENERAL"|"CHALLENGE"|"PAYOUT"|"KYC"|"ACCOUNT"|"TECHNICAL"|"RULES", "handoffReason": string, "citations": [{"section": number, "quote": string}]}.',
  '"resolved" is a JSON boolean and "section" is a JSON number, never strings: write true and 17, not "true" and "17".',
  'The answer is split into fields, in the trader\'s language: "answer" is one direct sentence; "steps" is an ordered array of concrete actions (only for "how do I…"); "details" is an array of short bullets with limits, amounts, timing or conditions.',
  'Use "" for handoffReason when resolved is true.',
  'The "citations" array may be empty when unresolved. Each citation is {"section":10,"quote":"S10-3"}: "quote" is the ID token printed in front of the source line, never the sentence text. IDs are expanded to the exact source sentence and checked mechanically.',
  'No markdown fences, no preamble, no trailing commentary.',
].join('\n')

type GroqDeps = {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  parse?: (text: string) => AssistantResult
  contractPrompt?: string
}

type GroqMessage = { role: 'system' | 'user' | 'assistant'; content: string }

function providerErrorMeta(raw: string): { code: string | null; message: string } {
  try {
    const body = JSON.parse(raw) as Record<string, unknown>
    const nested = (body?.error ?? null) as Record<string, unknown> | null
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : typeof nested?.message === 'string'
          ? nested.message
          : typeof body?.title === 'string'
            ? body.title
            : ''
    const codeValue =
      typeof body?.type === 'string'
        ? body.type
        : typeof nested?.code === 'string' || typeof nested?.code === 'number'
          ? nested.code
          : typeof body?.title === 'string'
            ? body.title
            : null
    return { code: codeValue === null ? null : String(codeValue), message: detail }
  } catch {
    return { code: null, message: '' }
  }
}

function buildMessages(input: {
  systemInstruction: string
  knowledge: string
  history: ChatTurn[]
  message: string
  attempt?: number
}, contractPrompt: string): GroqMessage[] {
  const contract = input.attempt && input.attempt > 1
    ? `${contractPrompt}\nYour previous reply was not a JSON object. Reply with the JSON object only, no prose.`
    : contractPrompt
  const system = [input.systemInstruction, `PFT GROUNDED FACTS:\n${input.knowledge}`, contract].join('\n\n')
  return [
    { role: 'system', content: system },
    ...input.history.map((turn) => ({ role: turn.role, content: turn.content })),
    { role: 'user', content: input.message },
  ]
}

function isAbort(error: unknown) {
  const name = (error as { name?: unknown })?.name
  return name === 'AbortError' || name === 'TimeoutError'
}

export async function generateWithGroq(
  input: Parameters<AssistantGenerator>[0],
  deps: GroqDeps = {},
): Promise<AssistantResult> {
  const model = process.env.GROQ_MODEL?.trim() || GROQ_DEFAULT_MODEL
  const apiKey = process.env.GROQ_API_KEY?.trim()
  const baseUrl = (process.env.GROQ_BASE_URL?.trim() || GROQ_BASE_URL).replace(/\/+$/, '')
  if (!apiKey) throw new AiUnavailableError('missing_key', { model, provider: 'groq' })

  const fetchImpl = deps.fetchImpl ?? fetch
  const timeoutMs = deps.timeoutMs ?? GROQ_ATTEMPT_TIMEOUT_MS

  try {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: buildMessages(input, deps.contractPrompt ?? JSON_CONTRACT),
        temperature: TEMPERATURE,
        max_tokens: MAX_OUTPUT_TOKENS,
        stream: false,
      }),
      signal: attemptSignal(input.signal, timeoutMs),
    })

    const raw = await response.text()

    if (!response.ok) {
      const meta = providerErrorMeta(raw)
      throw new AiUnavailableError(classifyGroqFailure({ status: response.status, message: meta.message }), {
        status: response.status,
        code: meta.code,
        model,
        provider: 'groq',
      })
    }

    if (response.status === 202) {
      throw new AiUnavailableError('unavailable', { status: 202, code: 'ACCEPTED_PENDING', model, provider: 'groq' })
    }

    let payload: unknown
    try {
      payload = JSON.parse(raw)
    } catch {
      throw new AiUnavailableError('unavailable', { status: response.status, code: 'INVALID_BODY', model, provider: 'groq' })
    }

    const choice = (payload as { choices?: { message?: { content?: unknown; reasoning_content?: unknown }; finish_reason?: unknown }[] })?.choices?.[0]
    const rawContent = choice?.message?.content
    const rawReasoning = choice?.message?.reasoning_content
    const content = typeof rawContent === 'string' && rawContent.trim()
      ? rawContent
      : (typeof rawReasoning === 'string' ? rawReasoning : '')
    const finishReason = typeof choice?.finish_reason === 'string' ? choice.finish_reason.slice(0, 40) : null
    if (finishReason === 'length') {
      throw new AiUnavailableError('unavailable', {
        status: response.status,
        code: 'TRUNCATED',
        model,
        provider: 'groq',
        contentLength: content.length,
        finishReason,
      })
    }

    try {
      return (deps.parse ?? parseAssistantResponse)(content)
    } catch (error) {
      if (error instanceof AiUnavailableError) {
        error.contentLength = content.length
        error.finishReason = finishReason
      }
      throw error
    }
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      if (!error.model) error.model = model
      if (!error.provider) error.provider = 'groq'
      throw error
    }
    if (isAbort(error)) {
      throw new AiUnavailableError('timeout', { model, provider: 'groq' })
    }
    throw new AiUnavailableError('unavailable', { model, provider: 'groq', detail: 'fetch_error' })
  }
}