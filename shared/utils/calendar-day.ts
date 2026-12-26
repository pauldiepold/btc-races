import { berlinDay } from './event/deadlines'

const TIME_ZONE = 'Europe/Berlin'
const weekdayFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: TIME_ZONE })
const longWeekdayFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: TIME_ZONE })
const dayMonthFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TIME_ZONE })
const shortMonthFormat = new Intl.DateTimeFormat('de-DE', { month: 'short', timeZone: TIME_ZONE })
const shortDayMonthFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', timeZone: TIME_ZONE })
const shortDateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE })
const timeFormat = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TIME_ZONE })

/**
 * Zeitpunkt zu einem Kalendertag („2026-05-16“, was danach steht, entfällt). Mittags in UTC:
 * So bleibt es in Berlin derselbe Tag.
 */
export function atNoon(date: string): Date {
  return new Date(`${date.slice(0, 10)}T12:00:00Z`)
}

/** „Sa“, in Berliner Zeit. */
export function weekdayLabel(at: Date): string {
  return weekdayFormat.format(at).replace('.', '')
}

/** „Samstag“, in Berliner Zeit. */
export function longWeekdayLabel(at: Date): string {
  return longWeekdayFormat.format(at)
}

/** „16. Mai“, in Berliner Zeit. */
export function dayMonthLabel(at: Date): string {
  return dayMonthFormat.format(at)
}

/** „28. Apr.“, in Berliner Zeit. */
export function shortDayMonthLabel(at: Date): string {
  return shortDayMonthFormat.format(at)
}

/** „Mai“, „Dez“, in Berliner Zeit. */
export function shortMonthLabel(at: Date): string {
  return shortMonthFormat.format(at).replace('.', '')
}

/** „14. Apr. 2026“, in Berliner Zeit. */
export function shortDateLabel(at: Date): string {
  return shortDateFormat.format(at)
}

/**
 * Zeitraum aus zwei Kalendertagen: „1.–5. Mai“, „30. Apr. – 3. Mai“. Mit `year` steht das Jahr am
 * letzten Tag, über den Jahreswechsel an beiden. Von Hand, weil `formatRange` je Browser andere
 * Leerzeichen setzt als der Server.
 */
export function dayRangeLabel(first: string, last: string, { year = false } = {}): string {
  const label = (day: string, withYear: boolean) => (withYear ? shortDateLabel : shortDayMonthLabel)(atNoon(day))
  if (first.slice(0, 7) === last.slice(0, 7)) return `${Number(first.slice(8, 10))}.–${label(last, year)}`
  return `${label(first, year && first.slice(0, 4) !== last.slice(0, 4))} – ${label(last, year)}`
}

/** „08:15“, in Berliner Zeit. */
export function timeLabel(at: Date): string {
  return timeFormat.format(at)
}

/** Kalendertage (Berliner Zeit) von `at` bis `now`: am selben Tag 0, für spätere Tage negativ. */
export function daysSince(at: Date, now: Date): number {
  return Math.round((atNoon(berlinDay(now)).getTime() - atNoon(berlinDay(at)).getTime()) / 86_400_000)
}

/** Liegt nicht im laufenden Jahr (Berliner Zeit). `day` ist der Kalendertag, etwa „2026-05-08“. */
export function isOtherYear(day: string, now: Date): boolean {
  return day.slice(0, 4) !== berlinDay(now).slice(0, 4)
}

/** Datum, in anderen Jahren als dem laufenden mit Jahr. */
export function withYear(date: string, day: string, now: Date): string {
  return isOtherYear(day, now) ? `${date} ${day.slice(0, 4)}` : date
}

/** Derselbe Kalendertag ein Jahr früher. Den 29. Februar gibt es dort nicht, als untere Grenze passt er trotzdem. */
export function oneYearBefore(day: string): string {
  return `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`
}
