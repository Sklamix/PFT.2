/**
 * Failure taxonomy for the PFT assistant. Kept separate from the provider
 * clients so the chat route and tests can reason about failures without
 * importing an SDK.
 */

export type AiFailure =
  | 'missing_key'
  | 'quota_exhausted'
  | 'rate_limited'
  | 'timeout'
  | 'unavailable'
  | 'invalid_json_object'

export type AiProvider = 'gemini' | 'groq' | 'nvidia'

export class AiUnavailableError extends Error {
  reason: AiFailure
  /** Provider HTTP status when the SDK/response exposed one. Never contains response bodies. */
  status: number | null
  /** Provider error code/type (e.g. NOT_FOUND, RESOURCE_EXHAUSTED) when available. */
  code: string | null
  /** Model requested at the time of failure. */
  model: string | null
  /** Provider that produced the failure. Never contains credentials. */
  provider: string | null
  /** Safe internal discriminator (e.g. invalid_json_text, invalid_json_object, empty_answer, fetch_error). Never model text. */
  detail: string | null
  /** Length of the provider content, for diagnostics. Never the content itself. */
  contentLength: number | null
  /** Provider finish reason (e.g. stop, length) when reported. */
  finishReason: string | null

  constructor(
    reason: AiFailure,
    meta: {
      status?: number | null
      code?: string | number | null
      model?: string | null
      provider?: AiProvider | null
      detail?: string | null
      contentLength?: number | null
      finishReason?: string | null
    } = {},
  ) {
    super(`AI unavailable: ${reason}`)
    this.name = 'AiUnavailableError'
    this.reason = reason
    this.status = typeof meta.status === 'number' ? meta.status : null
    this.code = meta.code === undefined || meta.code === null ? null : String(meta.code).slice(0, 80)
    this.model = meta.model ? String(meta.model).slice(0, 80) : null
    this.provider = meta.provider ? String(meta.provider).slice(0, 40) : null
    this.detail = meta.detail ? String(meta.detail).slice(0, 40) : null
    this.contentLength = typeof meta.contentLength === 'number' ? meta.contentLength : null
    this.finishReason = meta.finishReason ? String(meta.finishReason).slice(0, 40) : null
  }
}

const QUOTA_PATTERN =
  /quota|billing|free tier|per day|daily limit|exceeded your current quota|insufficient credits?|credits? (?:exhausted|depleted)|out of credits/i
const RETRY_PATTERN = /retry|rate limit|per minute|requests per minute|\brpm\b|try again|temporar|too many requests/i

/**
 * Classifies Gemini SDK errors.
 * - 429 with quota/billing wording = exhausted quota (needs a plan/billing change).
 * - 429 with retry wording (or no quota wording) = transient rate limit (retry later).
 * - 5xx / unknown = general unavailability.
 * - timeout / abort = timeout.
 */
export function classifyGeminiFailure(error: unknown): AiFailure {
  const status =
    typeof (error as { status?: unknown })?.status === 'number'
      ? ((error as { status: number }).status)
      : typeof (error as { code?: unknown })?.code === 'number'
        ? ((error as { code: number }).code)
        : null
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''

  if (status === 408 || /timeout|timed out|aborted|deadline exceeded/i.test(message)) return 'timeout'

  if (QUOTA_PATTERN.test(message) && !RETRY_PATTERN.test(message)) return 'quota_exhausted'
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
    return QUOTA_PATTERN.test(message) && !RETRY_PATTERN.test(message) ? 'quota_exhausted' : 'rate_limited'
  }
  if (status !== null && status >= 500 && status <= 599) return 'unavailable'
  return 'unavailable'
}

/**
 * Classifies HTTP failures from an OpenAI-compatible endpoint (NVIDIA NIM).
 * Only the status and the provider's short message are inspected; response
 * bodies are never stored, logged or returned.
 *
 * NVIDIA reports trial-credit exhaustion with 402/429 + billing wording, and
 * plain throttling with 429. An invalid or revoked key (401/403) is reported
 * as `missing_key` because the operator action is identical: rotate the key.
 */
export function classifyGroqFailure(input: { status: number | null; message: string }): AiFailure {
  return classifyNvidiaFailure(input)
}

export function classifyNvidiaFailure(input: { status: number | null; message: string }): AiFailure {
  const status = input.status
  const message = input.message.slice(0, 2_000)

  if (status === 408 || /timeout|timed out|aborted|deadline exceeded/i.test(message)) return 'timeout'
  if (status === 401 || status === 403) return 'missing_key'
  if (status === 402) return 'quota_exhausted'
  if (status === 429 || /too many requests/i.test(message)) {
    return QUOTA_PATTERN.test(message) && !RETRY_PATTERN.test(message) ? 'quota_exhausted' : 'rate_limited'
  }
  return 'unavailable'
}
