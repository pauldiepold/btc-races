import { addDaysToIsoDate } from './reminder-dates'

/** Erster und letzter Tag eines mehrtägigen Events im Formular („YYYY-MM-DD“, leer: ''). */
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
