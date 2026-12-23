import { berlinDay } from './deadlines'

const TIME_ZONE = 'Europe/Berlin'
const weekdayFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: TIME_ZONE })
const dayMonthFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TIME_ZONE })
const shortMonthFormat = new Intl.DateTimeFormat('de-DE', { month: 'short', timeZone: TIME_ZONE })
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

/** „16. Mai“, in Berliner Zeit. */
export function dayMonthLabel(at: Date): string {
  return dayMonthFormat.format(at)
}

/** „Mai“, „Dez“, in Berliner Zeit. */
export function shortMonthLabel(at: Date): string {
  return shortMonthFormat.format(at).replace('.', '')
}

/** „14. Apr. 2026“, in Berliner Zeit. */
export function shortDateLabel(at: Date): string {
  return shortDateFormat.format(at)
}

/** „08:15“, in Berliner Zeit. */
export function timeLabel(at: Date): string {
  return timeFormat.format(at)
}

/** Datum, in anderen Jahren als dem laufenden mit Jahr. `day` ist der Kalendertag, etwa „2026-05-08“. */
export function withYear(date: string, day: string, now: Date): string {
  const year = day.slice(0, 4)
  return year === berlinDay(now).slice(0, 4) ? date : `${date} ${year}`
}
