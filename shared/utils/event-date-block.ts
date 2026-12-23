import { atNoon, longWeekdayLabel, shortMonthLabel } from './calendar-day'
import { daysUntilDeadline, isEventPast } from './deadlines'
import type { EventDays } from './event-days'
import { formatDuration, formatEventDay, formatEventPeriod, formatEventTime } from './events'

type DateBlockEvent = EventDays & {
  startTime: string | null
  duration: number | null
  cancelledAt: Date | string | null
}

export interface EventDateBlock {
  /** „Jan“ und „18“, immer vom ersten Tag. `null` ohne Datum. */
  month: string | null
  day: string | null
  /** `today` auch an jedem Tag eines laufenden mehrtägigen Events; `inactive`: vergangen, abgesagt, ohne Datum. */
  tone: 'upcoming' | 'today' | 'inactive'
  title: string
  subtitle: string | null
}

/** Bis dahin sagt der Abstand mehr als das Datum, und das Jahr ist auch ohne Angabe klar. */
const MAX_COUNTDOWN_DAYS = 60

/** Datumsblatt der Event-Seite und die zwei Zeilen daneben. Alles nach Kalendertagen in Berliner Zeit. */
export function eventDateBlock(event: DateBlockEvent, now: Date = new Date()): EventDateBlock {
  const { date, startTime, duration } = event
  if (!date) return { month: null, day: null, tone: 'inactive', title: 'Termin offen', subtitle: null }

  const daysUntil = daysUntilDeadline(date, now)!
  const tone = event.cancelledAt || isEventPast(event, now) ? 'inactive' : daysUntil <= 0 ? 'today' : 'upcoming'
  const sheet = { month: shortMonthLabel(atNoon(date)), day: String(Number(date.slice(8, 10))), tone } as const

  const period = formatEventPeriod(event)
  if (period) return { ...sheet, title: period, subtitle: periodHint(date, daysUntil, tone) }

  const day = (tone !== 'inactive' && relativeDay(date, daysUntil)) || formatEventDay(date)!
  if (startTime) return { ...sheet, title: formatEventTime(startTime, duration), subtitle: day }
  return { ...sheet, title: day, subtitle: duration ? `Dauer ${formatDuration(duration)}` : null }
}

/** „Heute“, „Morgen“, „Montag, in 26 Tagen“; `null`, wenn es noch länger dauert. */
function relativeDay(date: string, daysUntil: number): string | null {
  if (daysUntil === 0) return 'Heute'
  if (daysUntil === 1) return 'Morgen'
  return daysUntil <= MAX_COUNTDOWN_DAYS ? `${longWeekdayLabel(atNoon(date))}, in ${daysUntil} Tagen` : null
}

function periodHint(date: string, daysUntil: number, tone: EventDateBlock['tone']): string | null {
  if (tone === 'inactive') return null
  if (tone === 'today') return 'Läuft gerade'
  if (daysUntil === 1) return 'Ab morgen'
  const day = relativeDay(date, daysUntil)
  return day && `Ab ${day}`
}
