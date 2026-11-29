/**
 * Turn list of the support panel.
 *
 * Kept out of the component so the one behaviour that broke here is testable:
 * the panel must append to the turns already on screen, never rebuild them from
 * the history it sends to the API. That history carries only role and content,
 * so rebuilding silently dropped the steps and details of every earlier answer
 * as soon as the trader asked a second question.
 */

export type DisplayTurn = {
  role: 'user' | 'assistant'
  content: string
  /** Ordered actions of a structured answer. */
  steps?: string[]
  /** Short bullets with limits, amounts or timing. */
  details?: string[]
}

export type AnswerPayload = {
  answer: string | null
  steps?: string[]
  details?: string[]
}

/** Displayed turns. Independent of how many turns travel to the API. */
export const MAX_DISPLAY_TURNS = 20

/**
 * Appends one question and (when there is an answer) its structured reply.
 * Existing turns are copied through untouched, so earlier answers keep their
 * steps and details for the whole session.
 */
export function appendExchange(
  turns: DisplayTurn[],
  message: string,
  data: AnswerPayload,
  maxTurns: number = MAX_DISPLAY_TURNS,
): DisplayTurn[] {
  const next: DisplayTurn[] = [...turns, { role: 'user', content: message }]
  if (data.answer) {
    next.push({ role: 'assistant', content: data.answer, steps: data.steps ?? [], details: data.details ?? [] })
  }
  return next.slice(-maxTurns)
}

/** Only role and content travel to the server; the structured parts are for display. */
export function toHistoryPayload(turns: DisplayTurn[], limit: number): { role: 'user' | 'assistant'; content: string }[] {
  return turns.slice(-limit).map(({ role, content }) => ({ role, content }))
}
