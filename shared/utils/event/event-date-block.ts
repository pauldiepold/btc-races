import { atNoon, longWeekdayLabel, shortMonthLabel } from '../calendar-day'
import { daysUntilDeadline, isEventPast } from './deadlines'
import type { EventDays } from './event-days'
import { formatDuration, formatEventDay, formatEventPeriod, formatEventTime } from './events'

type DateBlockEvent = EventDays & {
  startTime: string | null
  duration: number | null
  cancelledAt: Date | string | null
}

export interface EventDateTile {
  /** „Jan“ und „18“, immer vom ersten Tag. `null` ohne Datum. */
  month: string | null
  day: string | null
  /** `today` auch an jedem Tag eines laufenden mehrtägigen Events; `inactive`: vergangen, abgesagt, ohne Datum. */
  tone: 'upcoming' | 'today' | 'inactive'
}

export interface EventDateBlock extends EventDateTile {
  title: string
  subtitle: string | null
}

/** Bis dahin sagt der Abstand mehr als das Datum, und das Jahr ist auch ohne Angabe klar. */
const MAX_COUNTDOWN_DAYS = 60

/** Nur das Datumsblatt, für Listen. */
export function eventDateTile(event: EventDays & { cancelled: boolean }, now: Date = new Date()): EventDateTile {
  const { date } = event
  if (!date) return { month: null, day: null, tone: 'inactive' }
  const tone = event.cancelled || isEventPast(event, now) ? 'inactive' : daysUntilDeadline(date, now)! <= 0 ? 'today' : 'upcoming'
  return { month: shortMonthLabel(atNoon(date)), day: String(Number(date.slice(8, 10))), tone }
}

/** Datumsblatt und die zwei Zeilen daneben, für Event-Seite und „Als Nächstes“. Alles nach Kalendertagen in Berliner Zeit. */
export function eventDateBlock(event: DateBlockEvent, now: Date = new Date()): EventDateBlock {
  const { date, startTime, duration } = event
  const tile = eventDateTile({ ...event, cancelled: !!event.cancelledAt }, now)
  if (!date) return { ...tile, title: 'Termin offen', subtitle: null }

  const daysUntil = daysUntilDeadline(date, now)!
  const { tone } = tile

  const period = formatEventPeriod(event)
  if (period) return { ...tile, title: period, subtitle: periodHint(date, daysUntil, tone) }

  const day = (tone !== 'inactive' && relativeDay(date, daysUntil)) || formatEventDay(date)!
  if (startTime) return { ...tile, title: formatEventTime(startTime, duration), subtitle: day }
  return { ...tile, title: day, subtitle: duration ? `Dauer ${formatDuration(duration)}` : null }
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
