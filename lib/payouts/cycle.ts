/**
 * Payout cadence in calendar days, not elapsed 24-hour blocks.
 *
 * The rulebook says "7 calendar days". An interval of 7 * 24h drifted by one hour at
 * each CET/CEST transition, so a trader who traded at 23:00 waited until 23:00 a week
 * later — or until 00:00 of the sixth/seventh day depending on the season. Here a day
 * is a date on the Europe/Berlin calendar and the window opens at local midnight of
 * the 7th calendar day after the reference instant.
 */

const TIME_ZONE = 'Europe/Berlin'
const PAYOUT_CYCLE_DAYS = 7

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export type LocalParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

export function localParts(date: Date): LocalParts {
  const parts = partsFormatter.formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0)
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  }
}

/**
 * The instant corresponding to 00:00:00 on a Europe/Berlin calendar date.
 * The one-pass offset correction is safe here: EU transitions happen at 01:00/02:00
 * local, never at midnight, so the offset at the UTC guess is the offset at midnight.
 */
export function localMidnight(year: number, month: number, day: number): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0))
  const asLocal = localParts(guess)
  const localAsUtc = Date.UTC(
    asLocal.year,
    asLocal.month - 1,
    asLocal.day,
    asLocal.hour,
    asLocal.minute,
    asLocal.second,
  )
  return new Date(guess.getTime() - (localAsUtc - guess.getTime()))
}

/** The Berlin date N calendar days after the reference instant's Berlin date. */
export function addCalendarDays(reference: Date, days: number): Date {
  const local = localParts(reference)
  const target = new Date(Date.UTC(local.year, local.month - 1, local.day + days))
  return localMidnight(target.getUTCFullYear(), target.getUTCMonth() + 1, target.getUTCDate())
}

/** 00:00 CET/CEST on the 7th calendar day after the reference instant. */
export function nextPayoutAt(reference: Date | null | undefined): Date | null {
  return reference ? addCalendarDays(reference, PAYOUT_CYCLE_DAYS) : null
}

export function isPayoutWindowOpen(reference: Date, now: Date): boolean {
  return now.getTime() >= addCalendarDays(reference, PAYOUT_CYCLE_DAYS).getTime()
}
