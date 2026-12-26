import type { EventListTimeRange, MyRegistration } from '../../types/events'
import { isEventPast } from '../event/deadlines'
import { CANCELLED_DETAIL, competitionDetails, deadlineDetails, type EventRowDetail } from '../event/event-list'
import type { CategoryFilter } from '../event/event-filter'
import { eventTypeCapabilities } from '../event/event-types/capabilities'
import { ladvTodo } from '../ladv/ladv-diff'
import { compareDisciplines, ladvDisciplineLabel } from '../ladv/ladv-labels'
import { isAttending, isRegistrationLocked, type EventType } from './registration'

type SelectableRegistration = Pick<MyRegistration, 'status' | 'wishDisciplines' | 'ladvDisciplines'> & {
  event: Pick<MyRegistration['event'], 'date' | 'endDate' | 'startTime' | 'cancelledAt'>
}

/**
 * Eigene Anmeldungen für „Meine Anmeldungen“ (`upcoming`, das nächste Event zuerst) oder
 * „Vergangene Anmeldungen“ (`past`, das neueste zuerst). Kommend fehlen „Nein“ und Abmeldungen,
 * außer eine ist bei LADV noch offen; abgesagte Events bleiben. Vergangen zählt nur, wer fest
 * dabei war und wessen Event stattfand.
 */
export function selectMyRegistrations<T extends SelectableRegistration>(
  registrations: readonly T[],
  timeRange: EventListTimeRange,
  now: Date = new Date(),
): T[] {
  const past = timeRange === 'past'
  return registrations
    .filter(registration => isEventPast(registration.event, now) === past
      && (past ? hasTakenPart(registration) : isUpcomingListed(registration)))
    .sort(({ event: a }, { event: b }) =>
      (past ? -1 : 1) * compareNullsLast(a.date, b.date) || compareNullsLast(a.startTime, b.startTime))
}

function hasTakenPart({ status, event }: SelectableRegistration): boolean {
  return !event.cancelledAt && isAttending(status)
}

function isUpcomingListed(registration: SelectableRegistration): boolean {
  if (registration.status === 'no') return false
  if (registration.status === 'canceled') return !registration.event.cancelledAt && !!ladvTodo(registration)
  return true
}

/** Für Datum und Uhrzeit als Text. Vergangenes hat immer ein Datum, `null` ist dort nie umzudrehen. */
function compareNullsLast(a: string | null, b: string | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a < b ? -1 : 1
}

/**
 * „Als Nächstes“: die erste Anmeldung der Liste, die ein Datum hat und stattfindet, und was
 * danach in den Monaten bleibt. „Vielleicht“ zählt mit. Bewusst ohne Uhrzeit und ohne
 * Sonderregel für laufende mehrtägige Events: Es gilt die Reihenfolge der Liste.
 */
export function splitNextRegistration<T extends Pick<MyRegistration, 'status'> & { event: Pick<MyRegistration['event'], 'date' | 'cancelledAt'> }>(
  registrations: readonly T[],
): { next: T | null, rest: T[] } {
  const next = registrations.find(({ status, event }) => event.date && !event.cancelledAt && status !== 'canceled') ?? null
  return { next, rest: registrations.filter(registration => registration !== next) }
}

type FilterableRegistration = { event: Pick<MyRegistration['event'], 'type'> }

const categoryOf = ({ event }: FilterableRegistration) => eventTypeCapabilities[event.type].category

/** Anmeldungen der gewählten Art, ohne Auswahl alle, in unveränderter Reihenfolge. */
export function filterMyRegistrations<T extends FilterableRegistration>(registrations: readonly T[], { category }: CategoryFilter): T[] {
  return registrations.filter(registration => !category || categoryOf(registration) === category)
}

/**
 * Ob der Art-Filter erscheint: Es gibt etwas zu wählen, oder eine Art ist schon gewählt.
 * `registrations` ist die ungefilterte Liste, `null`, solange sie lädt.
 */
export function showsCategoryFilter(registrations: readonly FilterableRegistration[] | null, { category }: CategoryFilter): boolean {
  return !!registrations && (!!category || new Set(registrations.map(categoryOf)).size > 1)
}

/**
 * LADV-Meldestatus (Glossar) der eigenen Anmeldung. `null`, wenn es nichts zu sagen gibt: bei
 * anderen Event-Typen, abgesagten und vergangenen Events und nach erledigter Abmeldung.
 */
export type LadvReportStatus = 'not-reported' | 'reported' | 'change-pending' | 'cancel-pending'

export function ladvReportStatus(
  registration: Pick<MyRegistration, 'status' | 'wishDisciplines' | 'ladvDisciplines'> & {
    event: Pick<MyRegistration['event'], 'type' | 'date' | 'endDate' | 'cancelledAt'>
  },
  now: Date = new Date(),
): LadvReportStatus | null {
  const { status, event, ladvDisciplines } = registration
  if (!eventTypeCapabilities[event.type].hasLadvStandManagement || isRegistrationLocked(event, now)) return null

  const todo = ladvTodo(registration)
  if (todo?.type === 'cancel') return 'cancel-pending'
  if (status !== 'registered') return null
  if (!ladvDisciplines?.length) return 'not-reported'
  return todo ? 'change-pending' : 'reported'
}

const LADV_REPORT_TEXTS: Record<LadvReportStatus, string> = {
  'not-reported': 'Noch nicht in LADV gemeldet',
  'reported': 'In LADV gemeldet',
  'change-pending': 'Änderung noch nicht in LADV',
  'cancel-pending': 'Abmeldung noch nicht in LADV',
}

/** Angaben der dritten Zeile einer eigenen Anmeldung in ihrer Reihenfolge. Leer, wenn nichts zutrifft. */
export function myRegistrationDetails(
  registration: Pick<MyRegistration, 'status' | 'wishDisciplines' | 'ladvDisciplines'> & {
    event: Pick<MyRegistration['event'], 'type' | 'date' | 'endDate' | 'cancelledAt' | 'registrationDeadline'>
  },
  now: Date = new Date(),
): EventRowDetail[] {
  const { status, event, wishDisciplines } = registration
  const report = ladvReportStatus(registration, now)

  return [
    ...(event.cancelledAt ? [CANCELLED_DETAIL] : []),
    ...(report === 'cancel-pending' ? [] : disciplineDetails(event.type, wishDisciplines)),
    ...(report ? [{ text: LADV_REPORT_TEXTS[report], tone: 'muted' as const, check: report === 'reported' }] : []),
    ...deadlineDetails(event, status, now),
  ]
}

/** Disziplinen ohne Altersklasse, sonst „Wettkampf“. Geschützte Leerzeichen halten „800 m“ beim Umbruch zusammen. */
function disciplineDetails(type: EventType, wishDisciplines: MyRegistration['wishDisciplines']): EventRowDetail[] {
  if (!wishDisciplines.length) return competitionDetails(type)
  const labels = [...wishDisciplines]
    .sort(compareDisciplines)
    .map(({ discipline }) => ladvDisciplineLabel(discipline).replaceAll(' ', '\u00A0'))
  return [{ text: [...new Set(labels)].join(', '), tone: 'muted', breakable: true }]
}
