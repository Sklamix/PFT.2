import {
  classifyGeminiFailure,
  AiUnavailableError,
} from './errors'
import { CircuitBreaker, type CircuitBreakerState } from './circuit-breaker'
import { TIMEOUT_MS, type AssistantGenerator, type AssistantResult } from './gemini'
import { retryProviderCall } from './retry'

type ProviderOptions = {
  failureThreshold?: number
  resetTimeoutMs?: number
  timeoutMs?: number
  retryDelayMs?: number
  /** Name of the provider this wrapper represents (for diagnostics/failover). */
  provider?: string
  /** Fallback provider name. */
  fallbackProvider?: string
  /** Fallback generator or wrapped provider (each keeps its own circuit breaker). */
  fallback?: AssistantGenerator | WrappedProvider
  fallbackGenerator?: AssistantGenerator | WrappedProvider
  fallbackProviderWrapper?: WrappedProvider
}

type WrappedProvider = {
  generate: AssistantGenerator
  getCircuitState: () => CircuitBreakerState
}

function isWrappedProvider(value: unknown): value is WrappedProvider {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { generate?: unknown }).generate === 'function' &&
    typeof (value as { getCircuitState?: unknown }).getCircuitState === 'function'
  )
}

function toGenerator(value: AssistantGenerator | WrappedProvider): AssistantGenerator {
  return isWrappedProvider(value) ? value.generate : value
}

const FAILOVER_REASONS = new Set(['quota_exhausted', 'rate_limited', 'timeout', 'unavailable'])

function isFailoverReason(error: unknown): boolean {
  return error instanceof AiUnavailableError && FAILOVER_REASONS.has(error.reason)
}

export function createAssistantProvider(
  primary: AssistantGenerator | WrappedProvider,
  fallbackOrOptions?: AssistantGenerator | WrappedProvider | ProviderOptions,
  maybeOptions?: ProviderOptions,
) {
  // Argument normalization: support both positional fallback and options.fallback.
  let fallbackInput: AssistantGenerator | WrappedProvider | undefined
  let options: ProviderOptions = {}
  if (
    fallbackOrOptions &&
    (typeof fallbackOrOptions === 'function' || isWrappedProvider(fallbackOrOptions))
  ) {
    fallbackInput = fallbackOrOptions as AssistantGenerator | WrappedProvider
    options = maybeOptions ?? {}
  } else if (fallbackOrOptions && typeof fallbackOrOptions === 'object') {
    options = fallbackOrOptions as ProviderOptions
    fallbackInput =
      options.fallback ?? options.fallbackGenerator ?? options.fallbackProviderWrapper
  }

  const breaker = new CircuitBreaker({
    failureThreshold: options.failureThreshold,
    resetTimeoutMs: options.resetTimeoutMs,
  })

  const primaryGenerator = toGenerator(primary)

  // Fallback keeps its own circuit breaker: if it is already a wrapped provider,
  // reuse it; otherwise wrap the raw generator with the same retry/breaker policy.
  let fallbackWrapped: WrappedProvider | undefined
  if (fallbackInput) {
    if (isWrappedProvider(fallbackInput)) {
      fallbackWrapped = fallbackInput
    } else {
      fallbackWrapped = createAssistantProvider(fallbackInput as AssistantGenerator, {
        ...options,
        fallback: undefined,
        fallbackGenerator: undefined,
        fallbackProviderWrapper: undefined,
        provider: options.fallbackProvider,
      })
    }
  }

  const generate: AssistantGenerator = async (input) => {
    try {
      const result = await breaker.execute(() => {
        const signal = input.signal ?? AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS)
        return retryProviderCall(
          (attempt, retrySignal) => primaryGenerator({ ...input, signal: retrySignal, attempt }),
          { signal, delayMs: options.retryDelayMs },
        )
      })
      if (result && typeof result === 'object') {
        const r = result as AssistantResult
        if (!r.provider && options.provider) r.provider = options.provider
      }
      return result
    } catch (error) {
      const normalized =
        error instanceof AiUnavailableError
          ? error
          : new AiUnavailableError(classifyGeminiFailure(error))
      if (!fallbackWrapped || !isFailoverReason(normalized)) throw normalized
      try {
        const result = await fallbackWrapped.generate(input)
        if (result && typeof result === 'object') {
          const r = result as AssistantResult
          if (!r.provider) r.provider = options.fallbackProvider ?? undefined
        }
        return result
      } catch (fallbackError) {
        throw fallbackError instanceof AiUnavailableError
          ? fallbackError
          : new AiUnavailableError(classifyGeminiFailure(fallbackError))
      }
    }
  }

  return {
    generate,
    getCircuitState: (): CircuitBreakerState => breaker.state,
  }
}

// Aliases / convenience constructors for failover composition.
export function createFailoverProvider(
  primary: AssistantGenerator | WrappedProvider,
  fallback: AssistantGenerator | WrappedProvider,
  options: ProviderOptions = {},
) {
  return createAssistantProvider(primary, fallback, options)
}

export const createAssistantProviderWithFallback = createFailoverProvider
export const withProviderFallback = createFailoverProvider
export const withFallback = createFailoverProvider

export { isFailoverReason }
export type { ProviderOptions }