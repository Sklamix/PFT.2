import test from 'node:test'
import assert from 'node:assert/strict'
import { detectLanguage, handoffCopy, socialReply } from '../lib/ai/language'

test('detectLanguage distinguishes the four supported languages', () => {
  assert.equal(detectLanguage('Привіт'), 'uk')
  assert.equal(detectLanguage('Привет'), 'ru')
  assert.equal(detectLanguage('Hola'), 'es')
  assert.equal(detectLanguage('Hello'), 'en')
  assert.equal(detectLanguage('12345'), 'en')
  assert.equal(detectLanguage(''), 'en')
})

test('detectLanguage reads a full question, not only a greeting', () => {
  assert.equal(detectLanguage('Як мені заморозити акаунт?'), 'uk')
  assert.equal(detectLanguage('Сколько стоит акаунт?'), 'ru')
})

test('a canned reply answers in the language of the greeting', () => {
  assert.ok(socialReply('Привіт')?.includes('Дякую'))
  assert.ok(socialReply('Привет')?.includes('Спасибо'))
  assert.ok(socialReply('hola')?.includes('Gracias'))
  assert.ok(socialReply('hello')?.includes('Thanks'))
})

test('a Russian greeting never gets the Ukrainian canned reply', () => {
  // Regression: the old check was "contains any Cyrillic", so "Привет" was
  // answered in Ukrainian.
  assert.ok(!socialReply('Привет')?.includes('Дякую'))
})

test('a real question is not mistaken for small talk', () => {
  assert.equal(socialReply('ок, а коли виплата?'), null)
})

test('the handoff card speaks the trader language and names the cause', () => {
  assert.ok(!/[a-z]/i.test(handoffCopy('uk', 'ungrounded_answer').title.replace(/PFT/g, '')), 'uk card must not be English')
  assert.equal(handoffCopy('en', 'ungrounded_answer').title, "I couldn't confirm this answer against the official rules.")
  assert.match(handoffCopy('uk', 'timeout').title, /недоступний/)
  assert.match(handoffCopy('uk', 'no_matching_rules').title, /немає відповіді/)
  assert.equal(handoffCopy('uk', null).question, 'Передати запит живому агенту підтримки?')
})
