import { berlinDay } from './deadlines'
import { addDaysToIsoDate } from '../notification/reminder-dates'

/** Erster und letzter Tag eines Events. Ein eintägiges hat keinen letzten Tag. */
export interface EventDays {
  date: string | null
  endDate: string | null
}

/** Dasselbe im Formular („YYYY-MM-DD“, leer: ''). */
export interface EventDayInputs {
  date: string
  endDate: string
}

/** Ob der letzte Tag nach dem ersten liegt. Der Server lehnt alles andere ab. */
export function isLastDayAfterFirst(date: string | null, endDate: string): boolean {
  return !!date && endDate > date.slice(0, 10)
}

/** Neuer erster Tag, der letzte wandert um gleich viele Tage mit. */
export function moveFirstDay({ date: from, endDate }: EventDayInputs, date: string): EventDayInputs {
  // Lag der letzte Tag vor dem ersten, wird hier wohl gerade der erste berichtigt.
  if (!date || !isLastDayAfterFirst(from, endDate)) return { date, endDate }
  const days = (Date.parse(date) - Date.parse(from)) / 86_400_000
  return { date, endDate: addDaysToIsoDate(endDate, days) }
}

/**
 * Frühester letzter Tag in der Auswahl: nach dem ersten und nicht vergangen. Der gespeicherte bleibt
 * wählbar, sonst ließe sich ein vergangenes Event nicht mehr korrigieren.
 */
export function earliestLastDay(date: string, savedEndDate: string | null, now: Date): string {
  const today = berlinDay(now)
  const earliest = date >= today ? addDaysToIsoDate(date, 1) : today
  return savedEndDate && savedEndDate < earliest ? savedEndDate : earliest
}
