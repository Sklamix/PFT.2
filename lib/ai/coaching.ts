import type { GroundingSection } from './grounding'

/**
 * Citable practical-playbook section (§-2). Every sentence below is a direct
 * consequence of the rulebook and is quoted verbatim so the anti-hallucination
 * gate can verify advice instead of rejecting the whole genre.
 */
export function coachingSection(): GroundingSection {
  return {
    num: -2,
    title: 'Practical playbook derived from the rules',
    kind: 'surface',
    markdown: [
      'Для проходження ціль має бути досягнута із закритими позиціями.',
      'Floating profit не зараховується, поки позиції не закрито.',
      'Profit target рахується від початкового балансу рахунку.',
      'Після досягнення target нові ордери блокуються; дозволено лише закривати позиції.',
      'Після досягнення цілі та мінімальних trading days рахунок переходить на наступний етап або на review.',
      'На початок дня зберігаються і balance, і equity; для ліміту використовується higher of balance or equity.',
      'Протягом дня equity не може опускатися до/нижче цього рівня.',
      'Навіть короткочасний прокол equity нижче floor = breach.',
      'Закриття дня в плюс після breach не скасовує breach.',
      'Floor може тільки підніматися, але не може опускатися.',
      'Якщо equity торкається floor — hard breach.',
    ].join('\n'),
  }
}
