import { isAttending, type RegistrationStatus } from '~~/shared/utils/registration/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { Actor } from './actor'
import type { EventRow } from './persistence'
import { newLadvTodo, type LadvRegistration } from '~~/shared/utils/ladv/ladv-diff'
import { ladvTodoLines } from '~~/shared/utils/ladv/ladv-todos'
import { daysUntilDeadline, isEventPast } from '~~/shared/utils/event/deadlines'
import type { UrgentLadvAction } from '~~/shared/utils/notification/urgent-ladv-todo'
import { coachSaveNotice, type CoachSave } from '~~/shared/utils/registration/coach-save'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'

/** So viele Tage vor Meldeschluss ist ein neues LADV-Todo eilig, danach bis zum Event. */
const URGENT_DAYS_BEFORE_DEADLINE = 3

export type NotificationDecision
  = | { type: 'admin_registered_member', coachAction: 'registered' | 'maybe' | 'no', userId: number, disciplines: RegistrationDisciplinePair[] }
    | { type: 'ladv_registered', coachAction: 'reported' | 'registered_and_reported', userId: number, disciplines: RegistrationDisciplinePair[] }
    | { type: 'ladv_canceled', coachAction: 'withdrawn' | 'canceled_and_withdrawn', userId: number, disciplines: RegistrationDisciplinePair[] }
    | { type: 'admin_changed_member_registration', coachAction: 'registered' | 'canceled' | 'maybe' | 'note', userId: number }
    | { type: 'urgent_ladv_todo', action: UrgentLadvAction, lines: string[], registrationDeadline: string }

export function decideRegisterNotifications(
  actor: Actor,
  targetUserId: number,
  setLadvStand: boolean,
  wishDisciplines: RegistrationDisciplinePair[],
  status: RegistrationStatus,
): NotificationDecision[] {
  if (actor.kind === 'self') return []

  if (setLadvStand && wishDisciplines.length > 0) {
    return [{ type: 'ladv_registered', coachAction: 'registered_and_reported', userId: targetUserId, disciplines: wishDisciplines }]
  }
  const coachAction = status === 'maybe' || status === 'no' ? status : 'registered'
  return [{ type: 'admin_registered_member', coachAction, userId: targetUserId, disciplines: wishDisciplines }]
}

export function decideStatusChangeNotifications(actor: Actor, registration: { userId: number }, newStatus: RegistrationStatus): NotificationDecision[] {
  if (actor.kind !== 'admin') return []
  const coachAction = isAttending(newStatus) ? 'registered' : newStatus === 'maybe' ? 'maybe' : 'canceled'
  return [{ type: 'admin_changed_member_registration', coachAction, userId: registration.userId }]
}

export function decideNotesNotifications(
  actor: Actor,
  registration: { userId: number },
  opts: { silent?: boolean } = {},
): NotificationDecision[] {
  if (actor.kind === 'admin' && !opts.silent) {
    return [{ type: 'admin_changed_member_registration', coachAction: 'note', userId: registration.userId }]
  }
  return []
}

export function decideCoachSaveNotifications(
  registration: { userId: number, status: RegistrationStatus, ladvDisciplines: RegistrationDisciplinePair[] | null },
  save: CoachSave,
): NotificationDecision[] {
  const notice = coachSaveNotice(registration, save)
  if (!notice) return []
  const { userId } = registration
  if (notice.type === 'admin_changed_member_registration') return [{ ...notice, userId }]
  const disciplines = save.status === 'registered' ? save.disciplines : registration.ladvDisciplines ?? []
  return [{ ...notice, userId, disciplines }]
}

/**
 * Eiliges LADV-Todo (Glossar), wenn durch eine Änderung etwas Neues in LADV zu tun ist. Nur für das,
 * was ein Mitglied an der eigenen Anmeldung tut: Bei Aktionen als Coach nicht aufrufen.
 */
export function decideUrgentLadvTodo(
  event: Pick<EventRow, 'type' | 'date' | 'endDate' | 'cancelledAt' | 'registrationDeadline'>,
  before: LadvRegistration | null,
  after: LadvRegistration,
  now: Date,
): NotificationDecision[] {
  const { registrationDeadline } = event
  const daysLeft = daysUntilDeadline(registrationDeadline, now)
  if (registrationDeadline === null || daysLeft === null || daysLeft > URGENT_DAYS_BEFORE_DEADLINE) return []
  if (!eventTypeCapabilities[event.type].hasLadvStandManagement) return []
  if (event.cancelledAt || isEventPast(event, now)) return []

  const todo = newLadvTodo(before, after)
  if (!todo) return []
  const isReported = !!after.ladvDisciplines?.length
  return [{
    type: 'urgent_ladv_todo',
    action: todo.type === 'cancel' ? 'cancel' : isReported ? 'change' : 'register',
    lines: ladvTodoLines(todo.diff),
    registrationDeadline,
  }]
}
