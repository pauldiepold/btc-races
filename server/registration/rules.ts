import { getComingStatus } from '~~/shared/utils/registration/registration-ui'
import { isDeadlineExpired, isEventPast } from '~~/shared/utils/event/deadlines'
import type { EventDays } from '~~/shared/utils/event/event-days'
import type { EventType, RegistrationStatus } from '~~/shared/utils/registration/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { Actor } from './actor'
import { RegistrationError } from './errors'
import type { EventRow, RegistrationRow, UserRow } from './persistence'
import { VALID_INITIAL, getInitialStatus } from './state'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'

export type DeadlineAction = 'create' | 'change' | 'cancel' | 'change-wish'

export function validateInitialStatus(
  eventType: EventType,
  requested?: RegistrationStatus,
): RegistrationStatus {
  if (requested === undefined) return getInitialStatus(eventType)
  if (!VALID_INITIAL[eventType].includes(requested)) {
    throw new RegistrationError(
      'invalid_initial_status',
      `Status "${requested}" für Event-Typ "${eventType}" nicht erlaubt`,
    )
  }
  return requested
}

/** Zeitpunkt der Zusage zu einem neuen Status; `null`, wenn er keine ist. */
export function committedAtFor(eventType: EventType, status: RegistrationStatus, now: Date): Date | null {
  return status === getComingStatus(eventType) ? now : null
}

export function requiresWishDisciplinesForLadvMeldung(
  eventType: EventType,
  wish: RegistrationDisciplinePair[] | null | undefined,
): boolean {
  return eventTypeCapabilities[eventType].hasLadvStandManagement && (!wish || wish.length === 0)
}

// Anmelde-Sperre (Glossar): bei vergangenen und abgesagten Events kann das Mitglied
// an der eigenen Anmeldung nichts mehr ändern. Wird vor der Meldefrist geprüft.
// Dass niemand für ein abgesagtes Event neu angemeldet wird, regelt assertMayRegister.
export function assertRegistrationNotLocked(
  actor: Actor,
  event: EventDays & { cancelledAt: Date | null },
): void {
  if (actor.kind === 'admin') return
  if (event.cancelledAt) throw new RegistrationError('event_canceled')
  if (isEventPast(event)) throw new RegistrationError('event_past')
}

/**
 * Darf der Aktor dieses Mitglied anmelden? Gilt für jede neue Anmeldung, auch für das
 * Reaktivieren einer stornierten (`existing`), egal über welchen Weg.
 */
export function assertMayRegister(
  actor: Actor,
  event: Pick<EventRow, 'type' | 'date' | 'endDate' | 'cancelledAt' | 'registrationDeadline'>,
  member: Pick<UserRow, 'membershipStatus' | 'hasLadvStartpass'>,
  existing: Pick<RegistrationRow, 'status'> | undefined,
): void {
  // Abgesagt: auch ein Coach meldet niemanden neu an.
  if (event.cancelledAt) throw new RegistrationError('event_canceled')
  assertRegistrationNotLocked(actor, event)

  if (actor.kind === 'admin' && member.membershipStatus !== 'active') {
    throw new RegistrationError('inactive_member')
  }

  // Vor der Deadline, damit aktiv Angemeldete den präziseren Fehler bekommen.
  if (existing && existing.status !== 'canceled') throw new RegistrationError('already_registered')

  if (isDeadlineEnforcedFor(actor, event.type, 'create') && isDeadlineExpired(event.registrationDeadline)) {
    throw new RegistrationError('deadline_expired')
  }

  if (eventTypeCapabilities[event.type].hasLadvStandManagement && member.hasLadvStartpass !== 1) {
    throw new RegistrationError('no_ladv_startpass')
  }
}

export function isDeadlineEnforcedFor(
  actor: Actor,
  eventType: EventType,
  action: DeadlineAction,
): boolean {
  if (actor.kind === 'admin') return false
  if (action === 'cancel') return false
  const caps = eventTypeCapabilities[eventType]
  if (action === 'change-wish') return caps.enforcesDeadline && caps.hasWishDisciplines
  return caps.enforcesDeadline
}
