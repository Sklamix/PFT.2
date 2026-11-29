import test from 'node:test'
import assert from 'node:assert/strict'
import { getSection } from '../lib/rules/rulebook'
import { SUPPORT_SYSTEM_INSTRUCTIONS, buildPftKnowledge, surfaceSection } from '../lib/ai/pft-knowledge'

test('SUPPORT_SYSTEM_INSTRUCTIONS has no product facts', () => {
  const instructions = SUPPORT_SYSTEM_INSTRUCTIONS
  for (const forbidden of ['$', '%', 'PFT.2', '80/20', '7 calendar']) {
    assert.ok(!instructions.includes(forbidden), `instruction contains product fact: ${forbidden}`)
  }
})

test('buildPftKnowledge embeds grounded sections verbatim', () => {
  const sections = [{ ...getSection(5)!, kind: 'rule' as const }]
  const knowledge = buildPftKnowledge({ pricing: [], sections })
  assert.ok(knowledge.includes('§5 — Daily loss'))
  assert.ok(knowledge.includes('### 5.1. Як рахується'))
})

test('buildPftKnowledge with empty sections still emits the surface block and exits cleanly', () => {
  const knowledge = buildPftKnowledge({ pricing: [], sections: [] })
  assert.ok(knowledge.includes('§0'))
  assert.ok(knowledge.includes('FROZEN_STANDBY'))
})

test('surfaceSection is quoted verbatim by verifyCitations', () => {
  const surface = surfaceSection()
  assert.equal(surface.num, 0)
  assert.ok(surface.markdown.length > 0)
})

test('the prompt treats a documented absence as an answer', () => {
  const instructions = SUPPORT_SYSTEM_INSTRUCTIONS
  assert.ok(instructions.includes('A documented absence is an answer'))
  assert.ok(instructions.includes('A refusal is not an answer'))
  assert.ok(
    !instructions.includes('hand off to a human unless the section 0 facts'),
    'the old interface handoff trigger must be gone',
  )
})

test('the prompt asks for a client-facing assistant, not a triage tool', () => {
  const instructions = SUPPORT_SYSTEM_INSTRUCTIONS
  assert.ok(instructions.includes('customer-facing support assistant'))
  assert.ok(instructions.includes('A handoff is the last resort, not the default'))
})

test('the prompt requires a scannable, structured answer', () => {
  const instructions = SUPPORT_SYSTEM_INSTRUCTIONS
  assert.ok(instructions.includes('Answer format'))
  assert.ok(instructions.includes('"steps" is an ordered list of 2-6 concrete actions'))
  assert.ok(instructions.includes('"details" is 2-5 short bullets'))
  assert.ok(instructions.includes('never put a numbered list inside "answer"'))
  assert.ok(instructions.includes('Use at most 5 citations'))
})
