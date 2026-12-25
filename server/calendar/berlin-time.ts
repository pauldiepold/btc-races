const berlinClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Berlin',
  hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
})

/** Wie weit die Berliner Uhr zu diesem Zeitpunkt vor UTC liegt, in Millisekunden. */
function berlinOffset(at: Date): number {
  const parts = Object.fromEntries(berlinClock.formatToParts(at).map(({ type, value }) => [type, Number(value)]))
  return Date.UTC(parts.year!, parts.month! - 1, parts.day, parts.hour, parts.minute) - at.getTime()
}

/** Zeitpunkt zu Kalendertag („2026-05-16“) und Uhrzeit („18:30“) in Berlin. */
export function berlinInstant(day: string, time: string): Date {
  const asUtc = Date.parse(`${day}T${time}:00Z`)
  // Der Versatz gilt am gesuchten Zeitpunkt, nicht am geratenen: Kurz nach der Umstellung sind das zwei verschiedene.
  const guess = asUtc - berlinOffset(new Date(asUtc))
  return new Date(asUtc - berlinOffset(new Date(guess)))
}
