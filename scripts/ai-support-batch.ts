/**
 * Batch acceptance run for the client-facing support assistant.
 *
 * One process, one corpus, one report. The point is to answer "is the assistant
 * healthy right now, and which questions did it lose?" without opening a chat
 * window per question or writing a probe script each time a bug is reported.
 *
 * It calls `handleSupportChat` directly (no HTTP, no browser), with the database
 * dependencies stubbed, so a full run costs one provider call per question and
 * works from a laptop.
 *
 * Usage:
 *   npx tsx scripts/ai-support-batch.ts                  # whole corpus
 *   npx tsx scripts/ai-support-batch.ts --category=rules # one category
 *   npx tsx scripts/ai-support-batch.ts --only=rules-21  # one case
 *   npx tsx scripts/ai-support-batch.ts --limit=10       # first N cases
 *   npx tsx scripts/ai-support-batch.ts --table          # print the acceptance corpus
 *   npx tsx scripts/ai-support-batch.ts --faq-table      # print the 100 FAQ questions
 *   npx tsx scripts/ai-support-batch.ts --no-retry       # no retry after a breaker reset
 *   npx tsx scripts/ai-support-batch.ts --report         # write a report even for a short run
 *
 * Exit code 1 when any case fails, so CI can gate on it.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { handleSupportChat } from '../lib/ai/support-chat'
import { getAssistantCircuitState } from '../lib/ai/provider'
import { detectLanguage } from '../lib/ai/language'
import { createMemoryIdempotencyStore } from './ai-support-test-store'

type Expect = 'answer' | 'handoff' | 'either'

type Case = {
  id: string
  category: string
  question: string
  expect: Expect
  note?: string
}

type Outcome = {
  testCase: Case
  actual: 'answer' | 'handoff' | 'error'
  handoffReason: string | null
  grounding: string
  latencyMs: number
  steps: number
  details: number
  answer: string
  reviewAnswer: string | null
  flags: string[]
  attempts: number
  log: string[]
}

const ROOT = path.resolve(process.cwd())
const FIXTURE = path.join(ROOT, 'scripts/fixtures/support-ai-questions.json')
const REPORT_DIR = path.join(ROOT, 'docs/reports')
const TECHNICAL_REASONS = new Set(['timeout', 'unavailable', 'missing_key', 'rate_limited', 'quota_exhausted'])
const BREAKER_WAIT_MS = 31_000

const PRICING = [
  { accountSize: 25000, challengeType: '1-STEP', dailyLossType: 4, price: 199 },
  { accountSize: 25000, challengeType: '2-STEP', dailyLossType: 5, price: 148 },
  { accountSize: 100000, challengeType: '1-STEP', dailyLossType: 4, price: 549 },
  { accountSize: 100000, challengeType: '2-STEP', dailyLossType: 5, price: 449 },
]

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const full = path.join(ROOT, file)
    let content: string
    try {
      content = readFileSync(full, 'utf8')
    } catch {
      continue
    }
    for (const line of content.split(/\r?\n/)) {
      const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line)
      if (!match) continue
      const [, key, raw] = match
      if (process.env[key!] !== undefined) continue
      process.env[key!] = raw!.trim().replace(/^['"]|['"]$/g, '')
    }
  }
}

function parseArgs() {
  const args = process.argv.slice(2)
  const get = (name: string) => {
    const hit = args.find((arg) => arg.startsWith(`--${name}=`))
    return hit ? hit.slice(name.length + 3) : null
  }
  return {
    table: args.includes('--table'),
    faqTable: args.includes('--faq-table'),
    noRetry: args.includes('--no-retry'),
    report: args.includes('--report'),
    category: get('category'),
    only: get('only'),
    limit: get('limit') ? Number(get('limit')) : null,
  }
}

function gitCommit(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim()
  } catch {
    return 'unknown'
  }
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[index]!
}

/** Words that mix alphabets ("дaily", "drawdownы") are a defect in a client answer. */
const MIXED_SCRIPT = /[\u0400-\u04FF][A-Za-z]|[A-Za-z][\u0400-\u04FF]/u
const RUSSIANISMS = /\b(любая|любой|что|если|это|этот|можно|нужно|конечно|сейчас|очень)\b/iu

function qualityFlags(answer: string, question: string): string[] {
  const flags: string[] = []
  if (!answer) return flags
  const mixed = MIXED_SCRIPT.exec(answer)
  if (mixed) flags.push(`mixed-script:${mixed[0]}`)
  if (detectLanguage(question) === 'uk' && RUSSIANISMS.test(answer)) {
    const hit = RUSSIANISMS.exec(answer)
    flags.push(`russianism:${hit?.[0] ?? ''}`)
  }
  return flags
}

function verdictOf(outcome: Outcome): { ok: boolean; why: string } {
  const { expect } = outcome.testCase
  if (outcome.actual === 'error') return { ok: false, why: 'run failed' }
  if (expect === 'either') return { ok: true, why: 'either outcome accepted' }
  if (expect === 'answer' && outcome.actual === 'handoff') {
    return { ok: false, why: `expected an answer, got handoff(${outcome.handoffReason})` }
  }
  if (expect === 'handoff' && outcome.actual === 'answer') {
    return { ok: false, why: 'expected a handoff, got an answer' }
  }
  return { ok: true, why: 'as expected' }
}

async function runCase(testCase: Case): Promise<Outcome> {
  const log: string[] = []
  const originalInfo = console.info
  const originalWarn = console.warn
  console.info = (...args: unknown[]) => {
    log.push(args.map(String).join(' '))
  }
  console.warn = (...args: unknown[]) => {
    log.push(args.map(String).join(' '))
  }

  const startedAt = Date.now()
  let attempts = 0
  try {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      attempts = attempt
      const result = await handleSupportChat(
        {
          userId: 'batch',
          message: testCase.question,
          history: [],
          forceHandoff: false,
          idempotencyKey: `batch-${testCase.id}-${attempt}-${startedAt}`,
          request: new Request('https://pft.test/api/support/ai/chat'),
        },
        {
          loadPricing: async () => PRICING,
          loadTraderContext: async () => null,
          findRecentHandoffTicket: async () => null,
          addTraderMessage: async () => ({ error: 'Ticket not found.' as const, status: 404 }),
          createTicket: async () => {
            throw new Error('the batch run never opens a ticket')
          },
          idempotencyStore: createMemoryIdempotencyStore(),
        },
      )
      const answered = typeof result.answer === 'string' && result.answer.length > 0
      const technical = result.handoffReason !== null && TECHNICAL_REASONS.has(result.handoffReason)
      // A breaker-open rejection is not the model's verdict: wait for the reset
      // and give the case one honest attempt instead of recording a false fail.
      if (technical && attempt === 1 && getAssistantCircuitState() === 'open') {
        console.info = originalInfo
        console.warn = originalWarn
        process.stdout.write(`      breaker open, waiting ${Math.round(BREAKER_WAIT_MS / 1000)}s...\n`)
        await new Promise((resolve) => setTimeout(resolve, BREAKER_WAIT_MS))
        console.info = (...args: unknown[]) => {
          log.push(args.map(String).join(' '))
        }
        console.warn = (...args: unknown[]) => {
          log.push(args.map(String).join(' '))
        }
        continue
      }
      return {
        testCase,
        actual: answered ? 'answer' : 'handoff',
        handoffReason: result.handoffReason,
        grounding: result.grounding,
        latencyMs: Date.now() - startedAt,
        steps: result.steps?.length ?? 0,
        details: result.details?.length ?? 0,
        answer: result.answer ?? '',
        reviewAnswer: result.reviewAnswer ?? null,
        flags: answered ? qualityFlags(result.answer!, testCase.question) : [],
        attempts,
        log,
      }
    }
    return {
      testCase,
      actual: 'error',
      handoffReason: 'no_result',
      grounding: 'n/a',
      latencyMs: Date.now() - startedAt,
      steps: 0,
      details: 0,
      answer: '',
      reviewAnswer: null,
      flags: [],
      attempts,
      log,
    }
  } catch (error) {
    return {
      testCase,
      actual: 'error',
      handoffReason: (error as Error).message,
      grounding: 'n/a',
      latencyMs: Date.now() - startedAt,
      steps: 0,
      details: 0,
      answer: '',
      reviewAnswer: null,
      flags: [],
      attempts,
      log,
    }
  } finally {
    console.info = originalInfo
    console.warn = originalWarn
  }
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\n/g, ' ')
}

function tableRow(testCase: Case): string {
  return `| ${testCase.id} | ${testCase.category} | ${escapeCell(testCase.question)} | ${testCase.expect} | ${escapeCell(testCase.note ?? '')} |`
}

function printQuestionTable(cases: Case[]) {
  console.log('| ID | Категорія | Запитання | Очікування | Примітка |')
  console.log('|---|---|---|---|---|')
  for (const testCase of cases) console.log(tableRow(testCase))
}

function buildReport(input: {
  cases: Case[]
  outcomes: Outcome[]
  commit: string
  startedAt: Date
  durationMs: number
}): string {
  const { cases, outcomes, commit, startedAt, durationMs } = input
  const passed = outcomes.filter((outcome) => verdictOf(outcome).ok)
  const failed = outcomes.filter((outcome) => !verdictOf(outcome).ok)
  const flagged = outcomes.filter((outcome) => outcome.flags.length > 0)
  const latencies = outcomes.map((outcome) => outcome.latencyMs)
  const answered = outcomes.filter((outcome) => outcome.actual === 'answer')
  const handoffs = outcomes.filter((outcome) => outcome.actual === 'handoff')

  const categories = [...new Set(cases.map((testCase) => testCase.category))]
  const byCategory = categories.map((category) => {
    const group = outcomes.filter((outcome) => outcome.testCase.category === category)
    const ok = group.filter((outcome) => verdictOf(outcome).ok).length
    return {
      category,
      total: group.length,
      ok,
      handoffs: group.filter((outcome) => outcome.actual === 'handoff').length,
      p50: percentile(group.map((outcome) => outcome.latencyMs), 50),
    }
  })

  const lines: string[] = []
  lines.push(`# Звіт: асистент підтримки — батч-прогін`)
  lines.push('')
  lines.push(`- Дата: ${startedAt.toISOString()}`)
  lines.push(`- Коміт: \`${commit}\``)
  lines.push(`- Провайдер: \`${process.env.AI_PROVIDER ?? 'auto'}\` / \`${process.env.NVIDIA_MODEL ?? 'default'}\``)
  lines.push(`- Правила: v1.6`)
  lines.push(`- Тривалість: ${Math.round(durationMs / 1000)}s`)
  lines.push('')
  lines.push(`**Підсумок: ${passed.length}/${outcomes.length} пройшло, ${failed.length} провалено, ${flagged.length} з мовними дефектами.**`)
  lines.push('')
  lines.push(`- Відповіли: ${answered.length} · Пішли в handoff: ${handoffs.length}`)
  lines.push(`- Латентність: p50 ${percentile(latencies, 50)}ms, p95 ${percentile(latencies, 95)}ms, max ${Math.max(...latencies)}ms`)
  lines.push('')
  lines.push('## По категоріях')
  lines.push('')
  lines.push('| Категорія | Кейсів | Пройшло | Handoff | p50 |')
  lines.push('|---|---|---|---|---|')
  for (const row of byCategory) {
    lines.push(`| ${row.category} | ${row.total} | ${row.ok} | ${row.handoffs} | ${row.p50}ms |`)
  }
  lines.push('')
  lines.push('## Усі кейси')
  lines.push('')
  lines.push('| ID | Категорія | Запитання | Очікування | Факт | ms | Деталі | Статус |')
  lines.push('|---|---|---|---|---|---|---|---|')
  for (const outcome of outcomes) {
    const verdict = verdictOf(outcome)
    const actual = outcome.actual === 'answer' ? 'answer' : `handoff(${outcome.handoffReason})`
    const status = verdict.ok ? 'ok' : `**FAIL** ${escapeCell(verdict.why)}`
    lines.push(
      `| ${outcome.testCase.id} | ${outcome.testCase.category} | ${escapeCell(outcome.testCase.question)} | ${outcome.testCase.expect} | ${escapeCell(actual)} | ${outcome.latencyMs} | ${outcome.details} | ${status} |`,
    )
  }
  lines.push('')

  if (failed.length > 0) {
    lines.push('## Провали')
    lines.push('')
    for (const outcome of failed) {
      const verdict = verdictOf(outcome)
      lines.push(`### ${outcome.testCase.id} — ${outcome.testCase.question}`)
      lines.push('')
      lines.push(`- Очікували: \`${outcome.testCase.expect}\`, отримали: \`${outcome.actual}\` (${verdict.why})`)
      lines.push(`- grounding: \`${outcome.grounding}\`, reason: \`${outcome.handoffReason}\`, спроби: ${outcome.attempts}, ${outcome.latencyMs}ms`)
      if (outcome.testCase.note) lines.push(`- Примітка: ${outcome.testCase.note}`)
      if (outcome.answer) lines.push(`- Відповідь: ${outcome.answer}`)
      if (outcome.reviewAnswer) lines.push(`- Заблокована відповідь: ${outcome.reviewAnswer}`)
      const interesting = outcome.log.filter((line) => line.includes('ai_answer') || line.includes('ai_unavailable') || line.includes('ai_error'))
      if (interesting.length > 0) {
        lines.push('- Лог:')
        lines.push('```')
        for (const line of interesting.slice(-3)) lines.push(line)
        lines.push('```')
      }
      lines.push('')
    }
  }

  if (flagged.length > 0) {
    lines.push('## Мовні дефекти')
    lines.push('')
    lines.push('| ID | Запитання | Прапорці | Відповідь |')
    lines.push('|---|---|---|---|')
    for (const outcome of flagged) {
      lines.push(`| ${outcome.testCase.id} | ${escapeCell(outcome.testCase.question)} | ${outcome.flags.join(', ')} | ${escapeCell(outcome.answer.slice(0, 160))} |`)
    }
    lines.push('')
  }

  lines.push('## Як читати звіт')
  lines.push('')
  lines.push('- `expect=answer` + `handoff(...)` = **баг**: питання мало бути відповідено.')
  lines.push('- `expect=handoff` + `answer` = асистент відповів на реальний кейс, який потребує даних акаунта.')
  lines.push('- `reason` у handoff: `ungrounded_answer` / `forbidden_claim` — гейт; `timeout` / `unavailable` — провайдер; `no_matching_rules` — прогалина в правилах.')
  lines.push('- `mixed-script` / `russianism` — мовний дефект відповіді, не впливає на grounding.')
  lines.push('')
  return lines.join('\n')
}

async function main() {
  loadEnv()
  const args = parseArgs()
  if (args.faqTable) {
    // The worker's question table: all 100 entries, no provider calls.
    const { faqTable } = await import('../lib/ai/faq')
    console.log(faqTable())
    return
  }
  const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { cases: Case[] }
  let cases = fixture.cases
  if (args.category) cases = cases.filter((testCase) => testCase.category === args.category)
  if (args.only) cases = cases.filter((testCase) => testCase.id === args.only)
  if (args.limit) cases = cases.slice(0, args.limit)

  if (cases.length === 0) {
    console.error('No cases matched the filter.')
    process.exitCode = 1
    return
  }

  if (args.table) {
    printQuestionTable(cases)
    return
  }

  const startedAt = new Date()
  const t0 = Date.now()
  console.log(`Running ${cases.length} cases against ${process.env.AI_PROVIDER ?? 'auto'} / ${process.env.NVIDIA_MODEL ?? 'default'}\n`)

  const outcomes: Outcome[] = []
  for (const [index, testCase] of cases.entries()) {
    const outcome = await runCase(testCase)
    outcomes.push(outcome)
    const verdict = verdictOf(outcome)
    const mark = verdict.ok ? 'ok  ' : 'FAIL'
    const shape = outcome.actual === 'answer' ? `a/${outcome.details}d` : `h/${outcome.handoffReason}`
    const flags = outcome.flags.length > 0 ? `  [${outcome.flags.join(',')}]` : ''
    console.log(
      `${String(index + 1).padStart(3)}/${cases.length} ${mark} ${String(outcome.latencyMs).padStart(5)}ms ${shape.padEnd(24)} ${testCase.id}${flags}`,
    )
    if (!verdict.ok) console.log(`        ${verdict.why}`)
    // `--no-retry` still honours the breaker: a paused provider is not a verdict.
    if (args.noRetry && getAssistantCircuitState() === 'open') {
      console.log(`        breaker open, waiting ${Math.round(BREAKER_WAIT_MS / 1000)}s...`)
      await new Promise((resolve) => setTimeout(resolve, BREAKER_WAIT_MS))
    }
  }

  const durationMs = Date.now() - t0
  // A single case or a short smoke run is a diagnostic, not a report: writing it
  // into docs/reports buried the real runs under noise. `--report` forces it.
  const shouldWriteReport = args.report || (!args.only && cases.length >= 10)
  let reportPath: string | null = null
  if (shouldWriteReport) {
    const report = buildReport({ cases, outcomes, commit: gitCommit(), startedAt, durationMs })
    mkdirSync(REPORT_DIR, { recursive: true })
    const stamp = startedAt.toISOString().slice(0, 16).replace(/[:T]/g, '-')
    reportPath = path.join(REPORT_DIR, `support-ai-batch-${stamp}.md`)
    writeFileSync(reportPath, report, 'utf8')
  }

  const failed = outcomes.filter((outcome) => !verdictOf(outcome).ok)
  const flagged = outcomes.filter((outcome) => outcome.flags.length > 0)
  console.log('')
  if (reportPath) console.log(`Report: ${path.relative(ROOT, reportPath)}`)
  console.log(`${outcomes.length - failed.length}/${outcomes.length} passed, ${failed.length} failed, ${flagged.length} language defects, ${Math.round(durationMs / 1000)}s`)
  if (failed.length > 0) {
    console.log('')
    for (const outcome of failed) console.log(`  FAIL ${outcome.testCase.id}: ${verdictOf(outcome).why}`)
  }
  if (failed.length > 0) process.exitCode = 1
}

void main()
