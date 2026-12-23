const TIME_ZONE = 'Europe/Berlin'
const weekdayFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: TIME_ZONE })
const dayMonthFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TIME_ZONE })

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
