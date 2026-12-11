/**
 * Weekend handling only.
 *
 * PFT positions itself as a day-trade product, but holding a position overnight
 * during the week is explicitly allowed: there is no daily cutoff, no close-only
 * window and no penalty for carrying a position into the next morning. A trade may
 * be kept open for the whole week.
 *
 * The single automatic close happens at the Friday market close so nothing is
 * carried over the weekend. That close is operational, not a violation: it never
 * voids profit, warns the trader or breaches the account.
 */

/** FX/metals close at 22:00 Europe/London on Friday. */
const LONDON_CLOSE_HOUR = 22

function londonOffsetMinutes(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    timeZoneName: 'longOffset',
  }).formatToParts(date)
  const value = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT'
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(value)
  if (!match) return 0
  const sign = match[1] === '-' ? -1 : 1
  return sign * (Number(match[2]) * 60 + Number(match[3]))
}

/** Friday 22:00 London, expressed as an instant (BST and GMT handled). */
export function weekendCutoff(now: Date): Date {
  const offsetHours = londonOffsetMinutes(now) / 60
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      LONDON_CLOSE_HOUR - offsetHours,
      0,
      0,
      0,
    ),
  )
}

/**
 * True from the Friday close through Saturday. Saturday is included so a position
 * that somehow survived the Friday run is still cleared before the market reopens.
 */
export function isWeekendCloseDue(now = new Date()): boolean {
  const day = now.getUTCDay()
  if (day === 6) return true
  if (day === 5) return now.getTime() >= weekendCutoff(now).getTime()
  return false
}

/** Every symbol is closed for the weekend; intraday index sessions are not a rule. */
export function shouldAutoCloseSymbol(_symbol: string, now = new Date()): boolean {
  return isWeekendCloseDue(now)
}
