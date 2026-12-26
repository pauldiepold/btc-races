/**
 * Uhrzeiten eines Events. Eingegeben werden Start und Ende als „HH:MM“ (leer: ''), gespeichert
 * wird die Dauer in Minuten. Das Ende liegt am selben Kalendertag nach dem Start.
 */
export interface EventTimes {
  startTime: string
  endTime: string
}

const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/
const MINUTES_PER_DAY = 24 * 60

/** Minuten seit Mitternacht, `null` ohne gültige Uhrzeit. */
function toMinutes(time: string | null): number | null {
  const match = time?.match(TIME_OF_DAY)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** Ende als Uhrzeit. `null`, wenn es keins gibt oder es nicht am selben Tag läge. */
export function endFromDuration(startTime: string | null, duration: number | null): string | null {
  const start = toMinutes(startTime)
  if (start === null || !duration) return null
  const end = start + duration
  if (end >= MINUTES_PER_DAY) return null
  return [Math.floor(end / 60), end % 60].map(part => String(part).padStart(2, '0')).join(':')
}

/** Dauer in Minuten. `null`, wenn eine Zeit fehlt oder das Ende nicht nach dem Start liegt. */
export function durationBetween(startTime: string, endTime: string): number | null {
  const start = toMinutes(startTime)
  const end = toMinutes(endTime)
  return start !== null && end !== null && end > start ? end - start : null
}

/** Neuer Start, das Ende wandert mit. Läge es nach Mitternacht, wird es geleert. */
export function moveStart(times: EventTimes, startTime: string): EventTimes {
  if (!startTime) return { startTime, endTime: '' }
  const duration = durationBetween(times.startTime, times.endTime)
  // Lag das Ende vor dem Start, wird hier wohl gerade der Start berichtigt.
  return { startTime, endTime: duration === null ? times.endTime : endFromDuration(startTime, duration) ?? '' }
}

/** Ob Start und Dauer zu einem eintägigen Event passen. Der Server lehnt alles andere ab. */
export function isSameDaySchedule(startTime: string | null, duration: number | null): boolean {
  if (startTime !== null && toMinutes(startTime) === null) return false
  if (duration === null) return true
  return duration > 0 && endFromDuration(startTime, duration) !== null
}
