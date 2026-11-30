import { generateWithGemini, type AssistantGenerator, type AssistantResult } from './gemini'
import { generateWithGroq } from './groq'
import { generateWithNvidia } from './nvidia'
import type { AiProvider } from './errors'
import { AiUnavailableError } from './errors'
import { createAssistantProvider, isFailoverReason } from './provider-reliability'
import { parseAgentReply, STAFF_JSON_CONTRACT } from './agent-reply'

export type { AiProvider }

/**
 * Provider selection.
 *
 * 1. `AI_PROVIDER=gemini|groq|nvidia` is explicit and always wins.
 * 2. Otherwise Groq is used when its key is configured, then NVIDIA, then Gemini.
 *
 * Groq takes priority over NVIDIA when both keys are present so the free
 * provider can be exercised in staging/preview; production keeps using Gemini
 * until a key is added there on purpose. Rolling back is therefore an
 * environment change, never a code change.
 */
export type AiEnv = Record<string, string | undefined>

export function resolveProvider(env: AiEnv = process.env): AiProvider {
  const explicit = env.AI_PROVIDER?.trim().toLowerCase()
  if (explicit === 'gemini' || explicit === 'groq' || explicit === 'nvidia') return explicit as AiProvider
  if (env.GROQ_API_KEY?.trim()) return 'groq'
  if (env.NVIDIA_API_KEY?.trim()) return 'nvidia'
  return 'gemini'
}

export function fallbackProviderFor(provider: AiProvider): AiProvider {
  if (provider === 'gemini') return 'groq'
  if (provider === 'groq') return 'gemini'
  return 'gemini'
}

/**
 * Groq's free tier allows 8K TPM. A 12k-character rulebook block does not fit
 * alongside the system prompt and the answer, so any request that *may* be
 * served by Groq must use the smaller retrieval budget. This includes the case
 * where Groq is only the failover: the knowledge block is assembled before the
 * primary call, so it cannot be resized after a failover has happened.
 */
export const GROQ_SECTION_BUDGET = 6_000

export function needsGroqBudget(provider: AiProvider): boolean {
  return provider === 'groq' || fallbackProviderFor(provider) === 'groq'
}

const staffParse = (text: string): AssistantResult => ({
  answer: parseAgentReply(text).reply,
  resolved: false,
  category: 'GENERAL',
  handoffReason: null,
  citations: [],
})

const assistantWrappers = {
  gemini: createAssistantProvider((input) => generateWithGemini(input), { provider: 'gemini' }),
  groq: createAssistantProvider((input) => generateWithGroq(input), { provider: 'groq' }),
  nvidia: createAssistantProvider((input) => generateWithNvidia(input), { provider: 'nvidia' }),
}

const staffWrappers = {
  gemini: createAssistantProvider((input) => generateWithGemini(input, { parse: staffParse }), { provider: 'gemini' }),
  groq: createAssistantProvider((input) => generateWithGroq(input, { parse: staffParse }), { provider: 'groq' }),
  nvidia: createAssistantProvider(
    (input) => generateWithNvidia(input, { parse: staffParse, contractPrompt: STAFF_JSON_CONTRACT }),
    { provider: 'nvidia' },
  ),
}

async function runWithFailover(
  wrappers: Record<AiProvider, { generate: AssistantGenerator; getCircuitState: () => unknown }>,
  input: Parameters<AssistantGenerator>[0],
): Promise<AssistantResult> {
  const primary = resolveProvider()
  const fallback = fallbackProviderFor(primary)
  try {
    const result = await wrappers[primary].generate(input)
    if (!result.provider) result.provider = primary
    return result
  } catch (error) {
    if (!(error instanceof AiUnavailableError) || !isFailoverReason(error)) throw error
    const result = await wrappers[fallback].generate(input)
    if (!result.provider) result.provider = fallback
    return result
  }
}

export const generateAssistant: AssistantGenerator = (input) => runWithFailover(assistantWrappers, input)

export const getAssistantCircuitState = () => assistantWrappers[resolveProvider()].getCircuitState()

export const generateStaffReply: AssistantGenerator = (input) => runWithFailover(staffWrappers, input)

export const getStaffCircuitState = () => staffWrappers[resolveProvider()].getCircuitState()