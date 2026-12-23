import type { EventPublicRegistrationCounts } from '../types/events'
import type { EventDays } from './event-days'
import { eventTypeCapabilities } from './event-types/capabilities'
import { isRegistrationLocked, type EventType, type RegistrationStatus } from './registration'
import { ownFirst } from './registration-list'
import { getDisplayedStatuses, REGISTRATION_STATUS_LABELS } from './registration-ui'

type SummaryEvent = EventDays & { type: EventType, cancelledAt: Date | string | null }
type Person = { userId: number, firstName: string | null, lastName: string | null, status: RegistrationStatus }

/** „14“ und „angemeldet“ getrennt, weil nur die Zahl farbig ist. Ohne Zusagen steht alles in `title`. */
interface RegistrationHeadline {
  count: number | null
  title: string
}

/** So viele Personen stehen mit Avatar in der Zeile und werden höchstens beim Namen genannt. */
const MAX_PEOPLE = 3

/** Zeile „Anmeldungen“ der Event-Seite: „14 angemeldet“, „Du, Alex und 12 weitere“. */
export function registrationSummary<T extends Person>({ event, registrations, ownUserId, now = new Date() }: {
  event: SummaryEvent
  registrations: readonly T[]
  ownUserId: number | null
  now?: Date
}): RegistrationHeadline & { description: string | null, people: T[] } {
  const counts: EventPublicRegistrationCounts = {}
  for (const { status } of registrations) counts[status] = (counts[status] ?? 0) + 1

  const [comingStatus] = getDisplayedStatuses(event.type)
  const coming = ownFirst(registrations.filter(r => r.status === comingStatus), ownUserId)
  const names = nameList(coming.map(p => p.userId === ownUserId ? 'Du' : p.firstName || p.lastName || 'Unbekannt'))

  return {
    ...headline(event, counts, now),
    description: otherAnswers(event, counts) ?? names,
    people: coming.slice(0, MAX_PEOPLE),
  }
}

/** Dieselbe Zeile für Gäste. Sie bekommen vom Server nur Zahlen. */
export function guestRegistrationSummary({ event, counts, now = new Date() }: {
  event: SummaryEvent
  counts: EventPublicRegistrationCounts
  now?: Date
}): RegistrationHeadline & { description: string } {
  const hint = hasRegistrations(counts) ? 'Namen und Kommentare nach dem Einloggen' : 'Kommentare nach dem Einloggen'
  return {
    ...headline(event, counts, now),
    description: [otherAnswers(event, counts), hint].filter(Boolean).join(' · '),
  }
}

const hasRegistrations = (counts: EventPublicRegistrationCounts) => Object.values(counts).some(count => count > 0)

function headline(event: SummaryEvent, counts: EventPublicRegistrationCounts, now: Date): RegistrationHeadline {
  const closed = isRegistrationLocked(event, now)
  if (!hasRegistrations(counts)) return { count: null, title: closed ? 'Keine Anmeldungen' : 'Noch keine Anmeldungen' }

  const [comingStatus] = getDisplayedStatuses(event.type)
  const coming = counts[comingStatus] ?? 0
  if (!coming) return { count: null, title: closed ? 'Niemand war angemeldet' : 'Noch niemand angemeldet' }
  if (!closed) return { count: coming, title: 'angemeldet' }
  return { count: coming, title: `${coming === 1 ? 'war' : 'waren'} angemeldet` }
}

/**
 * „3 vielleicht, 2 nein“. Mit Wunschstand gibt es nur Abmeldungen; die stehen dort
 * nur, wenn sonst niemand zu nennen ist.
 */
function otherAnswers(event: SummaryEvent, counts: EventPublicRegistrationCounts): string | null {
  const [comingStatus, ...others] = getDisplayedStatuses(event.type)
  if (eventTypeCapabilities[event.type].hasWishDisciplines && counts[comingStatus]) return null
  return others
    .filter(status => counts[status])
    .map(status => `${counts[status]} ${REGISTRATION_STATUS_LABELS[status].toLowerCase()}`)
    .join(', ') || null
}

/** Bis drei Namen alle, darüber zwei und „12 weitere“. „1 weitere“ kommt so nie vor. */
function nameList(names: string[]): string | null {
  if (!names.length) return null
  const shown = names.length > MAX_PEOPLE ? [...names.slice(0, 2), `${names.length - 2} weitere`] : names
  if (shown.length === 1) return shown[0]!
  return `${shown.slice(0, -1).join(', ')} und ${shown.at(-1)}`
}
