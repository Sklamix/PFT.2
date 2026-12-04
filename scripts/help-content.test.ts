import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  HELP_CONDUCT,
  HELP_KNOWLEDGE,
  HELP_MODELS,
  HELP_QUESTIONS,
  HELP_STATS,
  HELP_TOPICS,
} from '@/lib/help/faq-content'

const rulebook = readFileSync(resolve(process.cwd(), 'docs/PFT-rulebook-v1.md'), 'utf8')

test('help content ids are unique and every topic is declared', () => {
  const ids = HELP_QUESTIONS.map((question) => question.id)
  assert.equal(new Set(ids).size, ids.length, 'duplicate question id')

  const topics = new Set(HELP_TOPICS.map((topic) => topic.id))
  for (const question of HELP_QUESTIONS) {
    assert.ok(topics.has(question.topic), `${question.id} points at unknown topic ${question.topic}`)
    assert.ok(question.answer.trim().length > 0, `${question.id} has an empty answer`)
  }
})

test('every answer cites a rulebook section that exists', () => {
  const sections = new Set([...rulebook.matchAll(/^## (\d+)\./gm)].map((match) => Number(match[1])))
  for (const question of HELP_QUESTIONS) {
    assert.ok(question.section, `${question.id} has no rulebook section`)
    assert.ok(sections.has(question.section), `${question.id} cites §${question.section}, which is not in the rulebook`)
  }
})

test('every in-page link lands on a real question', () => {
  const ids = new Set(HELP_QUESTIONS.map((question) => `#q-${question.id}`))
  const links = [
    ...HELP_MODELS.flatMap((model) => model.cards.map((card) => card.href)),
    ...HELP_KNOWLEDGE.map((card) => card.href),
    ...HELP_CONDUCT.map((card) => card.href),
  ].filter((href) => href.startsWith('#q-'))

  assert.ok(links.length > 0)
  for (const href of links) assert.ok(ids.has(href), `broken deep link ${href}`)
})

test('the headline counts match the content', () => {
  assert.equal(HELP_STATS.answers, HELP_QUESTIONS.length)
  assert.equal(HELP_STATS.topics, HELP_TOPICS.length)
})

test('copy does not freeze a price that the pricing table owns', () => {
  // The live table is the source of truth; prose may only quote the entry price
  // and the rulebook constants ($25 minimum, $200k allocation).
  const banned = [/\$59\b/, /\$129\b/, /\$43\b/, /\$69\b/]
  const corpus = HELP_QUESTIONS.map((question) => `${question.answer} ${question.points?.join(' ') ?? ''}`).join(' ')
  for (const pattern of banned) assert.equal(pattern.test(corpus), false, `stale price ${pattern} in help copy`)
})
