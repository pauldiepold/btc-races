import { isDeadlineExpired, isEventPast } from './deadlines'
import { eventTypeCapabilities } from './event-types/capabilities'

export type EventType = 'ladv' | 'ladv_external' | 'competition' | 'training' | 'social'
export type EventCategory = 'competition' | 'training' | 'social'
export type RegistrationStatus = 'registered' | 'canceled' | 'maybe' | 'yes' | 'no'

/** Meldungen der Anmelde-Sperre — Server wirft sie, die UI erkennt sie daran wieder. */
export const REGISTRATION_LOCK_MESSAGES = {
  event_past: 'Das Event ist vorbei. Anmelden und Ändern ist nicht mehr möglich.',
  event_canceled: 'Das Event wurde abgesagt. Anmelden und Ändern ist nicht mehr möglich.',
} as const

/** Anmelde-Sperre (Glossar) aus Sicht des Mitglieds: abgesagtes oder vergangenes Event. */
export function isRegistrationLocked(
  event: { date: string | null, cancelledAt: Date | string | null },
  now: Date = new Date(),
): boolean {
  return !!event.cancelledAt || isEventPast(event.date, now)
}

type RegistrationDeadline = { type: EventType, registrationDeadline: string | null }

/** Abgelaufene Meldefrist, die Mitglieder bindet: Danach bleiben nur Notiz und Abmelden. */
export function isDeadlineLocked(event: RegistrationDeadline, now: Date = new Date()): boolean {
  return eventTypeCapabilities[event.type].enforcesDeadline && isDeadlineExpired(event.registrationDeadline, now)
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

/** Geordnete Liste der Event-Kategorien — dient z.enum-Validierung und der UI-Filter-Reihenfolge. */
export const EVENT_CATEGORIES = ['competition', 'training', 'social'] as const satisfies readonly EventCategory[]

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
