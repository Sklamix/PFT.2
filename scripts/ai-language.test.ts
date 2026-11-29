import test from 'node:test'
import assert from 'node:assert/strict'
import {
  detectLanguage,
  handoffCopy,
  hasPftDomainTerms,
  isOffTopic,
  isPersonalCase,
  isSmallTalk,
  offTopicReply,
  personalCaseCategory,
  socialReply,
} from '../lib/ai/language'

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

test('short Ukrainian small talk is not read as Russian', () => {
  // Regression: "Хто ти?" has no і/ї/є/ґ, so it used to fall through to ru.
  assert.equal(detectLanguage('Хто ти?'), 'uk')
  assert.equal(detectLanguage('Яка погода?'), 'uk')
  assert.equal(detectLanguage('Розкажи жарт'), 'uk')
})

test('a canned reply answers in the language of the message', () => {
  assert.ok(socialReply('Привіт')?.startsWith('Вітаю'))
  assert.ok(socialReply('Привет')?.startsWith('Здравствуйте'))
  assert.ok(socialReply('hola')?.startsWith('¡Hola'))
  assert.ok(socialReply('hello')?.startsWith('Hello'))
})

test('a Russian greeting never gets the Ukrainian canned reply', () => {
  // Regression: the old check was "contains any Cyrillic", so "Привет" was
  // answered in Ukrainian.
  assert.ok(!socialReply('Привет')?.includes('Вітаю'))
})

test('small talk about the assistant is answered, not escalated', () => {
  // Regression: "Як твої справи?" reached the model with §1, §4, §5 and §6
  // attached (retrieval matched the bare token "як") and ended in a handoff.
  assert.ok(socialReply('Як твої справи?'))
  assert.ok(socialReply('як справи?'))
  assert.ok(socialReply('Привіт, як справи?'))
  assert.ok(socialReply('Дякую!'))
  assert.ok(socialReply('ок'))
})

test('identity and capability questions get the matching answer', () => {
  assert.match(socialReply('Хто ти?') ?? '', /асистент підтримки PFT/)
  assert.match(socialReply('Що ти вмієш?') ?? '', /правила челенджу/)
  assert.match(socialReply('Who are you?') ?? '', /support assistant/)
})

test('a real question is not mistaken for small talk', () => {
  assert.equal(socialReply('ок, а коли виплата?'), null)
  assert.equal(socialReply('Як пройти челендж?'), null)
  assert.equal(socialReply('Як закрити акаунт?'), null)
  assert.equal(socialReply('Як справи з моєю виплатою?'), null)
  assert.equal(isSmallTalk('Що таке drawdown?'), false)
})

test('off-topic questions are detected before retrieval sees them', () => {
  assert.equal(isOffTopic('Яка погода?'), true)
  assert.equal(isOffTopic('Розкажи жарт'), true)
  assert.equal(isOffTopic('what is the weather like'), true)
})

test('a product question is never treated as off-topic', () => {
  for (const question of [
    'Чи можна отримати знижку?',
    'Як пройти челендж?',
    'Що таке daily loss?',
    'Скільки коштує акаунт 25000?',
    'Коли я отримаю виплату?',
    'Як пройти KYC?',
    'what is daily loss?',
    'how do I pass the challenge?',
  ]) {
    assert.equal(isOffTopic(question), false, question)
    assert.equal(hasPftDomainTerms(question), true, question)
  }
})

test('a long message without product words is not dismissed as off-topic', () => {
  // Long messages describe a situation; a human may still need to read them.
  const long = 'добрий день, у мене склалася така ситуація що я не розумію що мені робити далі і хотів би порадитися з кимось'
  assert.equal(isOffTopic(long), false)
})

test('the off-topic reply speaks the trader language', () => {
  assert.match(offTopicReply('uk'), /поза моєю компетенцією/)
  assert.match(offTopicReply('ru'), /вне моей компетенции/)
  assert.match(offTopicReply('en'), /outside what I cover/)
  assert.match(offTopicReply('es'), /fuera de lo que cubro/)
})

test('the handoff card speaks the trader language and names the cause', () => {
  assert.ok(!/[a-z]/i.test(handoffCopy('uk', 'ungrounded_answer').title.replace(/PFT/g, '')), 'uk card must not be English')
  assert.equal(handoffCopy('en', 'ungrounded_answer').title, "I couldn't confirm this answer against the official rules.")
  assert.match(handoffCopy('uk', 'timeout').title, /недоступний/)
  assert.match(handoffCopy('uk', 'no_matching_rules').title, /немає відповіді/)
  assert.equal(handoffCopy('uk', null).question, 'Передати запит живому агенту підтримки?')
})

test('a first-person failure is routed to a human', () => {
  for (const message of [
    'Моя виплата не прийшла вже 5 днів',
    'Мій акаунт заблокований без причини',
    'Я не можу зайти в кабінет',
    'Мене відхилили на KYC',
    'I cannot log in to my account',
  ]) {
    assert.equal(isPersonalCase(message), true, message)
  }
})

test('a rules question in the first person is not a personal case', () => {
  for (const message of [
    'Як мені закрити акаунт?',
    'Я не можу зрозуміти, як рахується drawdown',
    'Чи можу я отримати виплату?',
    'Як пройти KYC?',
  ]) {
    assert.equal(isPersonalCase(message), false, message)
  }
})

test('a personal case picks the ticket category from its wording', () => {
  assert.equal(personalCaseCategory('Моя виплата не прийшла вже 5 днів'), 'PAYOUT')
  assert.equal(personalCaseCategory('Мене відхилили на KYC'), 'KYC')
  assert.equal(personalCaseCategory('Я не можу зайти в кабінет'), 'ACCOUNT')
  assert.equal(personalCaseCategory('Мій бонус не прийшов'), 'GENERAL')
})
