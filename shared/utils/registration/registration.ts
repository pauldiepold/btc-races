import type { RegistrationDisciplinePair } from '../../types/db'
import { isDeadlineExpired, isEventPast } from '../event/deadlines'
import type { EventDays } from '../event/event-days'
import { selectionIssue } from './discipline-selection'
import { eventTypeCapabilities } from '../event/event-types/capabilities'
import { ladvAgeClassLabel } from '../ladv/ladv-labels'

export type EventType = 'ladv' | 'ladv_external' | 'competition' | 'training' | 'social'
export type EventCategory = 'competition' | 'training' | 'social'
export type RegistrationStatus = 'registered' | 'canceled' | 'maybe' | 'yes' | 'no'

/** Fest dabei: angemeldet beim Wettkampf, „Ja“ bei Training und Social. */
export function isAttending(status: RegistrationStatus): boolean {
  return status === 'registered' || status === 'yes'
}

/** Ist dieser Wechsel des Status eine Zusage? `null`: keine Anmeldung. */
export function isCommitment(before: RegistrationStatus | null, after: RegistrationStatus | null): boolean {
  return after !== null && isAttending(after) && !(before !== null && isAttending(before))
}

/** Wen Nachrichten zu Änderung, Absage und Wiederaufnahme eines Events erreichen. */
export const NOTIFIED_STATUSES: readonly RegistrationStatus[] = ['registered', 'yes', 'maybe']

/** Gültige Anmeldung (Glossar): alles außer „Abgemeldet“ und „Nicht dabei“. */
export const VALID_REGISTRATION_STATUSES: readonly RegistrationStatus[] = ['registered', 'yes', 'maybe']

/** Meldungen der Anmelde-Sperre — Server wirft sie, die UI erkennt sie daran wieder. */
export const REGISTRATION_LOCK_MESSAGES = {
  event_past: 'Das Event ist vorbei. Anmelden und Ändern ist nicht mehr möglich.',
  event_canceled: 'Das Event wurde abgesagt. Anmelden und Ändern ist nicht mehr möglich.',
} as const

/** Anmelde-Sperre (Glossar) aus Sicht des Mitglieds: abgesagtes oder vergangenes Event. */
export function isRegistrationLocked(
  event: EventDays & { cancelledAt: Date | string | null },
  now: Date = new Date(),
): boolean {
  return !!event.cancelledAt || isEventPast(event, now)
}

type RegistrationDeadline = { type: EventType, registrationDeadline: string | null }

/** Abgelaufene Meldefrist, die Mitglieder bindet: Danach bleiben nur Notiz und Abmelden. */
export function isDeadlineLocked(event: RegistrationDeadline, now: Date = new Date()): boolean {
  return eventTypeCapabilities[event.type].enforcesDeadline && isDeadlineExpired(event.registrationDeadline, now)
}

/**
 * Wer Mitglieder beim Veranstalter meldet, auf der Event-Seite; `null`, wenn es keine Meldung braucht
 * oder die App keine Anmeldung mehr annimmt.
 */
export function reportingInfo(
  event: RegistrationDeadline & Parameters<typeof isRegistrationLocked>[0],
  now: Date = new Date(),
): { title: string, description: string } | null {
  if (isRegistrationLocked(event, now) || isDeadlineLocked(event, now)) return null
  const caps = eventTypeCapabilities[event.type]
  if (caps.hasLadvStandManagement) {
    return { title: 'Die Coaches melden dich bei LADV', description: 'Du meldest dich nur hier in der App an.' }
  }
  if (caps.requiresExternalRegistration) {
    return {
      title: 'Beim Veranstalter selbst anmelden',
      description: caps.source === 'ladv'
        ? 'Der Wettkampf steht in LADV, die Coaches melden dich hier aber nicht. In der App trägst du nur ein, ob du startest.'
        : 'Die App macht das nicht für dich. Hier trägst du nur ein, ob du startest.',
    }
  }
  return null
}

/** Warum sich das Anmelde-Sheet nicht abschicken lässt; `null`, wenn nichts im Weg steht. */
export function registrationIssue({ isRegistered, deadlineLocked, hasOptions, selection }: {
  isRegistered: boolean
  deadlineLocked: boolean
  /** Es stehen Disziplinen zur Wahl. */
  hasOptions: boolean
  selection: readonly RegistrationDisciplinePair[]
}): string | null {
  if (deadlineLocked) return isRegistered ? null : 'Meldefrist abgelaufen'
  if (!hasOptions) return 'Keine Disziplinen verfügbar'
  return selectionIssue(selection)
}

/** Hinweis im Anmelde-Sheet, was das Speichern bewirkt oder noch zulässt. */
export function registrationHint({ type, isRegistered, deadlineLocked, ladvDisciplines }: {
  type: EventType
  isRegistered: boolean
  deadlineLocked: boolean
  ladvDisciplines: readonly unknown[] | null
}): string | null {
  if (deadlineLocked) {
    return isRegistered ? 'Nach der Meldefrist kannst du nur noch die Notiz ändern oder dich abmelden.' : null
  }
  if (isRegistered && ladvDisciplines?.length) {
    return 'Du bist schon bei LADV gemeldet. Die Coaches werden über Änderungen informiert.'
  }
  return eventTypeCapabilities[type].hasLadvStandManagement
    ? 'Die Coaches melden dich bei LADV. Du bekommst Bescheid, sobald das erledigt ist.'
    : null
}

/** „Bei LADV gemeldet“, mit Altersklasse, wenn sie von der gewählten abweicht. */
export function ladvReportLabel(
  ladvDisciplines: readonly RegistrationDisciplinePair[],
  discipline: string,
  ageClass: string | null,
): string | null {
  const reported = ladvDisciplines.find(d => d.discipline === discipline)
  if (!reported) return null
  return ageClass && ageClass !== reported.ageClass
    ? `Bei LADV gemeldet: ${ladvAgeClassLabel(reported.ageClass)}`
    : 'Bei LADV gemeldet'
}

/** Text der Rückfrage vor dem Abmelden; `null`, wenn es keine braucht. */
export function unregisterWarning(
  event: RegistrationDeadline,
  ladvDisciplines: readonly unknown[] | null,
  now: Date = new Date(),
): string | null {
  const warnings = [
    isDeadlineLocked(event, now) && 'Die Meldefrist ist abgelaufen. Du kannst dich danach nicht wieder anmelden.',
    ladvDisciplines?.length && 'Du bist schon bei LADV gemeldet. Die Coaches werden informiert.',
  ].filter(Boolean)
  return warnings.length ? warnings.join(' ') : null
}

/** Runtime-Liste aller Event-Typen — abgeleitet aus eventTypeCapabilities, damit z.enum & Co. nicht manuell synchronisiert werden müssen. */
export const EVENT_TYPES = Object.keys(eventTypeCapabilities) as [EventType, ...EventType[]]

/** Alle Event-Arten in der Reihenfolge des Filters. */
export const EVENT_CATEGORIES = ['competition', 'training', 'social'] as const satisfies readonly EventCategory[]

export const eventCategoryLabels: Record<EventCategory, string> = {
  competition: 'Wettkampf',
  training: 'Training',
  social: 'Social',
}

/** Event-Typen, die manuell angelegt werden (kein LADV-Sync) — für Create-Form & POST-Validierung. */
export const MANUAL_EVENT_TYPES = (Object.keys(eventTypeCapabilities) as EventType[])
  .filter(t => eventTypeCapabilities[t].source === 'manual') as [EventType, ...EventType[]]

export function getEventTypeLabel(type: EventType): string {
  return eventTypeCapabilities[type].label
}

export function getNewEventLabel(type: EventType): string {
  return eventTypeCapabilities[type].newLabel
}

export function getInitialStatus(eventType: EventType): RegistrationStatus {
  return eventTypeCapabilities[eventType].status.initial
}

export function getValidNextStatuses(
  current: RegistrationStatus,
  eventType: EventType,
): RegistrationStatus[] {
  return eventTypeCapabilities[eventType].status.validNext[current] ?? []
}
