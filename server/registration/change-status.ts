import { isDeadlineExpired } from '~~/shared/utils/event/deadlines'
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'
import { assertSelfOwnsRegistration, type Actor } from './actor'
import { RegistrationError } from './errors'
import { decideStatusChangeNotifications, decideUrgentLadvTodo } from './notifications'
import {
  loadEventById,
  loadRegistrationById,
  loadUserById,
  updateRegistrationStatusField,
  type AppDb,
} from './persistence'
import { assertMayRegister, assertRegistrationNotLocked, committedAtFor, isDeadlineEnforcedFor } from './rules'
import { getValidNextStatuses } from './state'
import { dispatchNotifications } from './notifier'

export type ChangeRegistrationStatusInput = {
  registrationId: number
  newStatus: RegistrationStatus
}

export type ChangeRegistrationStatusDeps = {
  db: AppDb
}

export type ChangeRegistrationStatusResult = {
  id: number
}

export async function changeRegistrationStatus(
  input: ChangeRegistrationStatusInput,
  actor: Actor,
  deps: ChangeRegistrationStatusDeps,
): Promise<ChangeRegistrationStatusResult> {
  const { db } = deps

  const registration = await loadRegistrationById(db, input.registrationId)
  if (!registration) throw new RegistrationError('registration_not_found')

  assertSelfOwnsRegistration(actor, registration)

  const dbEvent = await loadEventById(db, registration.eventId)
  if (!dbEvent) throw new RegistrationError('event_not_found')
  assertRegistrationNotLocked(actor, dbEvent)

  const validNext = getValidNextStatuses(registration.status, dbEvent.type)
  if (!validNext.includes(input.newStatus)) {
    throw new RegistrationError(
      'invalid_status_transition',
      `Statusübergang von '${registration.status}' zu '${input.newStatus}' nicht erlaubt`,
    )
  }

  const targetUser = await loadUserById(db, registration.userId)
  if (!targetUser) throw new RegistrationError('member_not_found')

  const isReactivation = registration.status === 'canceled'
  const isCancelAction = input.newStatus === 'canceled' || input.newStatus === 'no'

  if (isReactivation) {
    assertMayRegister(actor, dbEvent, targetUser, registration)
  }
  else if (
    isDeadlineEnforcedFor(actor, dbEvent.type, isCancelAction ? 'cancel' : 'change')
    && isDeadlineExpired(dbEvent.registrationDeadline)
  ) {
    throw new RegistrationError('deadline_expired')
  }

  const now = new Date()
  await updateRegistrationStatusField(db, registration.id, {
    status: input.newStatus,
    committedAt: committedAtFor(dbEvent.type, input.newStatus, now),
  }, now)

  const decisions = decideStatusChangeNotifications(actor, registration, input.newStatus)
  // Nicht `actor.kind`: Auch an der eigenen Anmeldung handelt ein Coach hier als `admin`.
  if (registration.userId === actor.userId) {
    decisions.push(...decideUrgentLadvTodo(dbEvent, registration, { ...registration, status: input.newStatus }, now))
  }

  await dispatchNotifications(decisions, { dbEvent, targetUser, actor, db })

  return { id: registration.id }
}
