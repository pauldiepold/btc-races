import { daysUntilDeadline, deadlineCountdown, deadlineUrgency, type DeadlineUrgency } from './deadlines'
import { eventTypeCapabilities } from './event-types/capabilities'
import { isRegistrationLocked, type EventType, type RegistrationStatus } from './registration'

export interface EventMonth<T> {
  /** „2026-05“, ohne Datum „open“. */
  key: string
  label: string
  events: T[]
}

const monthFormatter = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' })

/** Mittags in UTC: So bleibt der Kalendertag in jeder Zeitzone des Geräts derselbe. */
const atNoon = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00Z`)

/** Monatsabschnitte in der Reihenfolge der Events, „Termin offen“ immer zuletzt. */
export function groupEventsByMonth<T extends { date: string | null }>(events: readonly T[]): EventMonth<T>[] {
  const months = new Map<string, EventMonth<T>>()
  const open: EventMonth<T> = { key: 'open', label: 'Termin offen', events: [] }

  for (const event of events) {
    if (!event.date) {
      open.events.push(event)
      continue
    }
    const key = event.date.slice(0, 7)
    let month = months.get(key)
    if (!month) {
      month = { key, label: monthFormatter.format(atNoon(event.date)), events: [] }
      months.set(key, month)
    }
    month.events.push(event)
  }

  return open.events.length ? [...months.values(), open] : [...months.values()]
}

const weekdayFormatter = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'Europe/Berlin' })

/** Datumsspalte einer Zeile: „Sa“ und „16“, heute „Heute“, ohne Datum nur „–“. */
export function eventDayColumn(date: string | null, now: Date = new Date()): {
  weekday: string | null
  day: string
  isToday: boolean
} {
  if (!date) return { weekday: null, day: '–', isToday: false }
  const isToday = daysUntilDeadline(date, now) === 0
  return {
    weekday: isToday ? 'Heute' : weekdayFormatter.format(atNoon(date)).replace('.', ''),
    day: String(Number(date.slice(8, 10))),
    isToday,
  }
}

/** Kurzform eines Orts: bei „Stadt · Sportstätte“ nur die Sportstätte. */
export function shortEventLocation(location: string | null): string | null {
  const [first, second] = location?.split('·').map(part => part.trim()) ?? []
  return second || first || null
}

const deadlineFormatter = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' })

/**
 * Meldeschluss in der Zeile, solange noch eine Antwort aussteht: keine oder „Vielleicht“,
 * bei Gästen immer. `null`, wenn nichts zu sagen ist.
 */
export function eventDeadlineNotice(
  event: {
    type: EventType
    date: string | null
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
  const when = urgency === 'soon' ? deadlineCountdown(deadline, now) : deadlineFormatter.format(atNoon(deadline))
  return { text: `Meldeschluss ${when}`, urgency }
}

export interface EventRowDetail {
  text: string
  tone: 'muted' | 'negative' | 'warning' | 'strong'
}

/** Angaben der dritten Zeile in ihrer Reihenfolge, ohne die Priorität. Leer, wenn nichts zutrifft. */
export function eventRowDetails(
  event: Parameters<typeof eventDeadlineNotice>[0] & { adminTodoCount?: number },
  /** Strecke, Meisterschaft und WRC in Worten, soweit gesetzt. */
  classification: readonly string[],
  /** Eigener Status; `null` ohne Antwort und für Gäste. */
  status: RegistrationStatus | null,
  now: Date = new Date(),
): EventRowDetail[] {
  const details: EventRowDetail[] = []
  if (event.cancelledAt) details.push({ text: 'Abgesagt', tone: 'negative' })

  details.push(...classification.map(text => ({ text, tone: 'muted' as const })))
  // Die Zeile hat kein Icon der Art, Wettkämpfe sollen trotzdem erkennbar sein.
  if (!classification.length && eventTypeCapabilities[event.type].category === 'competition') {
    details.push({ text: 'Wettkampf', tone: 'muted' })
  }

  const deadline = eventDeadlineNotice(event, status, now)
  if (deadline) details.push({ text: deadline.text, tone: deadline.urgency === 'soon' ? 'warning' : 'muted' })

  const todos = event.adminTodoCount ?? 0
  if (todos) details.push({ text: todos === 1 ? '1 LADV-Todo' : `${todos} LADV-Todos`, tone: 'strong' })
  return details
}
