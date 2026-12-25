import { isAttending, type EventCategory, type RegistrationStatus } from './registration'

/** Welche Events einer Event-Art ins Kalender-Abo kommen (Glossar: Kalender-Auswahl). */
export const CALENDAR_LEVELS = ['all', 'interested', 'attending', 'none'] as const
export type CalendarLevel = typeof CALENDAR_LEVELS[number]
export type CalendarSelection = Record<EventCategory, CalendarLevel>

export const CALENDAR_LEVEL_LABELS: Record<CalendarLevel, string> = {
  all: 'Alle',
  interested: 'Zusagen und Vielleicht',
  attending: 'Nur Zusagen',
  none: 'Keine',
}

export const DEFAULT_CALENDAR_SELECTION: CalendarSelection = {
  competition: 'attending',
  training: 'all',
  social: 'all',
}

/** Ob ein Event mit dieser eigenen Anmeldung (`null`: keine) zur Stufe gehört. */
export function isInCalendar(level: CalendarLevel, status: RegistrationStatus | null): boolean {
  if (level === 'all') return true
  if (level === 'none' || !status) return false
  return isAttending(status) || (level === 'interested' && status === 'maybe')
}
