const berlinDateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' })

// Kalendertag in Berlin, etwa „2026-05-08“.
export function berlinDay(now: Date): string {
  return berlinDateFormatter.format(now)
}

// null = kein Deadline-Check nötig → gibt immer false zurück
// Vergleich tagesweise in Berliner Zeit: der gesamte Stichtag ist gültig.
export function isDeadlineExpired(deadline: Date | string | null, now: Date = new Date()): boolean {
  if (deadline === null) return false
  const deadlineStr = typeof deadline === 'string'
    ? deadline.slice(0, 10)
    : berlinDay(deadline)
  const todayStr = berlinDay(now)
  return todayStr > deadlineStr
}

// Prüft, ob heute (Berliner Zeit) ≤ `days` Kalendertage vor (oder am) Stichtag liegt.
// false, wenn deadline === null oder bereits abgelaufen.
export function isWithinDeadlineWindow(
  deadline: string | null,
  days: number,
  now: Date = new Date(),
): boolean {
  if (deadline === null) return false
  const deadlineStr = deadline.slice(0, 10)
  const todayStr = berlinDay(now)
  if (todayStr > deadlineStr) return false
  const diffDays = Math.round(
    (Date.parse(`${deadlineStr}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`)) / 86_400_000,
  )
  return diffDays <= days
}

/** Liegt vor dem heutigen Kalendertag (Berliner Zeit). Ohne Tag nie. */
export function isDayPast(day: string | null, now: Date = new Date()): boolean {
  if (!day) return false
  return day.slice(0, 10) < berlinDay(now)
}

/** Erster und letzter Tag eines Events. Ein eintägiges hat keinen letzten Tag. */
export interface EventDays {
  date: string | null
  endDate: string | null
}

/**
 * Vergangenes Event (Glossar): Sein letzter Tag ist vorbei, beim eintägigen der einzige. Ohne Datum
 * nie. In Datenbank-Abfragen steht dafür `lastDayColumn` (`server/events/persistence.ts`).
 */
export function isEventPast({ date, endDate }: EventDays, now: Date = new Date()): boolean {
  return isDayPast(endDate ?? date, now)
}

export type DeadlineUrgency = 'expired' | 'soon' | 'normal' | 'none'

// Dringlichkeitsstufe einer Meldefrist — einheitlicher SSOT für Farb-Mappings in der UI.
// 'soon' = ≤ 3 Kalendertage bis zum Stichtag.
export function deadlineUrgency(
  deadline: Date | string | null,
  now: Date = new Date(),
): DeadlineUrgency {
  if (deadline === null) return 'none'
  if (isDeadlineExpired(deadline, now)) return 'expired'
  const deadlineStr = typeof deadline === 'string' ? deadline.slice(0, 10) : berlinDay(deadline)
  if (isWithinDeadlineWindow(deadlineStr, 3, now)) return 'soon'
  return 'normal'
}

// Vorzeichenbehaftete Differenz in Kalendertagen (Berliner Zeit): Stichtag − heute.
// > 0 = noch X Tage bis zur Frist, 0 = heute, < 0 = X Tage abgelaufen.
// null, wenn keine Frist gesetzt ist.
export function daysUntilDeadline(
  deadline: Date | string | null,
  now: Date = new Date(),
): number | null {
  if (deadline === null) return null
  const deadlineStr = typeof deadline === 'string' ? deadline.slice(0, 10) : berlinDay(deadline)
  const todayStr = berlinDay(now)
  return Math.round(
    (Date.parse(`${deadlineStr}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`)) / 86_400_000,
  )
}

// Restzeit einer Meldefrist als Text: „in 5 Tagen“, „morgen“, „heute“, „abgelaufen“.
export function deadlineCountdown(deadline: Date | string | null, now: Date = new Date()): string | null {
  const days = daysUntilDeadline(deadline, now)
  if (days === null) return null
  if (days < 0) return 'abgelaufen'
  if (days === 0) return 'heute'
  if (days === 1) return 'morgen'
  return `in ${days} Tagen`
}
