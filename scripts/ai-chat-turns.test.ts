import test from 'node:test'
import assert from 'node:assert/strict'
import { appendExchange, toHistoryPayload, type DisplayTurn } from '../lib/ai/chat-turns'

const firstAnswer = {
  answer: 'Позиція може закритися через drawdown.',
  steps: ['Перевірте ліміт', 'Закрийте позицію'],
  details: ['Drawdown — 6% від балансу', 'Inactivity — 90 днів'],
}

test('a second question keeps the steps and details of the first answer', () => {
  // Regression: the panel rebuilt the turn list from the history it sends to the
  // API, which holds only role/content — so after the second question the first
  // answer lost its "Деталі" block.
  const afterFirst = appendExchange([], 'Чому моя позиція закрилась?', firstAnswer)
  assert.equal(afterFirst[1]?.steps?.length, 2)
  assert.equal(afterFirst[1]?.details?.length, 2)

  const afterSecond = appendExchange(afterFirst, 'Як твої справи?', { answer: 'Вітаю!' })
  const firstReply = afterSecond.find((turn) => turn.role === 'assistant' && turn.content.includes('drawdown'))
  assert.ok(firstReply, 'the first answer is still on screen')
  assert.deepEqual(firstReply?.steps, firstAnswer.steps)
  assert.deepEqual(firstReply?.details, firstAnswer.details)
})

test('a failed request still shows the question and keeps earlier answers', () => {
  const afterFirst = appendExchange([], 'Що таке drawdown?', firstAnswer)
  const afterFailure = appendExchange(afterFirst, 'А як щодо виплат?', { answer: null })
  assert.equal(afterFailure.length, 3)
  assert.equal(afterFailure[2]?.role, 'user')
  assert.deepEqual(afterFailure[1]?.details, firstAnswer.details)
})

test('the displayed list is capped but keeps the newest exchange', () => {
  let turns: DisplayTurn[] = []
  for (let index = 0; index < 30; index += 1) {
    turns = appendExchange(turns, `питання ${index}`, { answer: `відповідь ${index}`, details: ['деталь'] }, 4)
  }
  assert.equal(turns.length, 4)
  assert.equal(turns.at(-1)?.content, 'відповідь 29')
  assert.deepEqual(turns.at(-1)?.details, ['деталь'])
})

test('the history payload carries no structured parts', () => {
  const turns = appendExchange([], 'Що таке drawdown?', firstAnswer)
  const payload = toHistoryPayload(turns, 6)
  assert.deepEqual(payload, [
    { role: 'user', content: 'Що таке drawdown?' },
    { role: 'assistant', content: firstAnswer.answer },
  ])
  assert.equal('steps' in payload[1]!, false)
})
