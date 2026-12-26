import { atNoon, dayMonthLabel, dayRangeLabel, weekdayLabel } from '../calendar-day'
import { daysUntilDeadline, deadlineCountdown, deadlineUrgency, type DeadlineUrgency } from './deadlines'
import type { EventDays } from './event-days'
import { eventTypeCapabilities } from './event-types/capabilities'
import { isRegistrationLocked, type EventType, type RegistrationStatus } from '../registration/registration'

export interface EventMonth<T> {
  /** „2026-05“, ohne Datum „open“. */
  key: string
  label: string
  entries: T[]
}

const monthFormatter = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' })

/**
 * Monatsabschnitte in der Reihenfolge der Einträge, „Termin offen“ immer zuletzt. Einträge sind
 * Events oder enthalten eines (Anmeldungen), `dateOf` nennt dessen Datum.
 */
export function groupEventsByMonth<T>(entries: readonly T[], dateOf: (entry: T) => string | null): EventMonth<T>[] {
  const months = new Map<string, EventMonth<T>>()
  const open: EventMonth<T> = { key: 'open', label: 'Termin offen', entries: [] }

  for (const entry of entries) {
    const date = dateOf(entry)
    if (!date) {
      open.entries.push(entry)
      continue
    }
    const key = date.slice(0, 7)
    let month = months.get(key)
    if (!month) {
      month = { key, label: monthFormatter.format(atNoon(date)), entries: [] }
      months.set(key, month)
    }
    month.entries.push(entry)
  }

  return open.entries.length ? [...months.values(), open] : [...months.values()]
}

/** Datumsspalte einer Zeile: „Sa“ und „16“, heute „Heute“, ohne Datum nur „–“. */
export function eventDayColumn(date: string | null, now: Date = new Date()): {
  weekday: string | null
  day: string
  isToday: boolean
} {
  if (!date) return { weekday: null, day: '–', isToday: false }
  const isToday = daysUntilDeadline(date, now) === 0
  return {
    weekday: isToday ? 'Heute' : weekdayLabel(atNoon(date)),
    day: String(Number(date.slice(8, 10))),
    isToday,
  }
}

/** Vor dem Ort: Startzeit, bei einem mehrtägigen Event der Zeitraum („1.–5. Mai“). */
export function eventRowWhen({ date, endDate, startTime }: EventDays & { startTime: string | null }): string | null {
  return date && endDate ? dayRangeLabel(date, endDate) : startTime
}

/** Kurzform eines Orts: bei „Stadt · Sportstätte“ nur die Sportstätte. */
export function shortEventLocation(location: string | null): string | null {
  const [first, second] = location?.split('·').map(part => part.trim()) ?? []
  return second || first || null
}

/**
 * Meldeschluss in der Zeile, solange noch eine Antwort aussteht: keine oder „Vielleicht“,
 * bei Gästen immer. `null`, wenn nichts zu sagen ist.
 */
export function eventDeadlineNotice(
  event: EventDays & {
    type: EventType
    cancelledAt: Date | string | null
    registrationDeadline: string | null
  },
  /** Eigener Status; `null` ohne Antwort und für Gäste. */
  status: RegistrationStatus | null,
  now: Date = new Date(),
): { text: string, urgency: Exclude<DeadlineUrgency, 'none'> } | null {
  const { registrationDeadline: deadline } = event
  if (!deadline || !eventTypeCapabilities[event.type].showsRegistrationDeadline) return null
  // Für abgesagte und vergangene Events gilt dieselbe Regel wie für die Anmeldung.
  if (isRegistrationLocked(event, now)) return null
  if (status && status !== 'maybe') return null

  const urgency = deadlineUrgency(deadline, now)
  if (urgency === 'none') return null
  if (urgency === 'expired') return { text: 'Meldefrist abgelaufen', urgency }
  const when = urgency === 'soon' ? deadlineCountdown(deadline, now) : dayMonthLabel(atNoon(deadline))
  return { text: `Meldeschluss ${when}`, urgency }
}

export interface EventRowDetail {
  text: string
  tone: 'muted' | 'negative' | 'warning' | 'strong'
  /** Haken davor */
  check?: boolean
  /** Darf an Leerzeichen umbrechen (Aufzählung), sonst bleibt die Angabe zusammen. */
  breakable?: boolean
}

export const CANCELLED_DETAIL: EventRowDetail = { text: 'Abgesagt', tone: 'negative' }

/** Die Zeile hat kein Icon der Art. Wettkämpfe sollen trotzdem erkennbar sein, wenn sonst nichts darauf hinweist. */
export function competitionDetails(type: EventType): EventRowDetail[] {
  return eventTypeCapabilities[type].category === 'competition' ? [{ text: 'Wettkampf', tone: 'muted' }] : []
}

/** `eventDeadlineNotice` als Angabe, leer ohne Hinweis. */
export function deadlineDetails(...args: Parameters<typeof eventDeadlineNotice>): EventRowDetail[] {
  const deadline = eventDeadlineNotice(...args)
  return deadline ? [{ text: deadline.text, tone: deadline.urgency === 'soon' ? 'warning' : 'muted' }] : []
}

/** Angaben der dritten Zeile in ihrer Reihenfolge, ohne die Priorität. Leer, wenn nichts zutrifft. */
export function eventRowDetails(
  event: Parameters<typeof eventDeadlineNotice>[0] & { adminTodoCount?: number },
  /** Untergrund, Meisterschaft und WRC in Worten, soweit gesetzt. */
  classification: readonly string[],
  /** Eigener Status; `null` ohne Antwort und für Gäste. */
  status: RegistrationStatus | null,
  now: Date = new Date(),
): EventRowDetail[] {
  const details: EventRowDetail[] = [
    ...(event.cancelledAt ? [CANCELLED_DETAIL] : []),
    ...(classification.length
      ? classification.map(text => ({ text, tone: 'muted' as const }))
      : competitionDetails(event.type)),
    ...deadlineDetails(event, status, now),
  ]

  const todos = event.adminTodoCount ?? 0
  if (todos) details.push({ text: todos === 1 ? '1 LADV-Todo' : `${todos} LADV-Todos`, tone: 'strong' })
  return details
}
