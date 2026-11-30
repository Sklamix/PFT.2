import { generateWithGemini } from '../lib/ai/gemini'
import { generateWithGroq } from '../lib/ai/groq'

type SmokeResult = { provider: string; ok: boolean; latencyMs: number; status: number | null }

async function run(provider: string, fn: (input: any) => Promise<unknown>): Promise<SmokeResult> {
  const start = Date.now()
  try {
    await fn({
      systemInstruction: 'You are a helpful assistant. Reply with JSON.',
      knowledge: '',
      history: [],
      message: 'Hello',
    })
    return { provider, ok: true, latencyMs: Date.now() - start, status: 200 }
  } catch (error) {
    const status = typeof (error as { status?: unknown })?.status === 'number'
      ? (error as { status: number }).status
      : null
    return { provider, ok: false, latencyMs: Date.now() - start, status }
  }
}

async function main() {
  const results: SmokeResult[] = []
  results.push(await run('gemini', generateWithGemini as (input: any) => Promise<unknown>))
  results.push(await run('groq', generateWithGroq as (input: any) => Promise<unknown>))
  console.log(JSON.stringify(results))
}
main().catch((error) => {
  console.error(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }))
  process.exitCode = 1
})