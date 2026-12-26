import { isAttending, type RegistrationStatus } from '~~/shared/utils/registration/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { Actor } from './actor'
import type { EventRow } from './persistence'
import { newLadvTodo, type LadvRegistration } from '~~/shared/utils/ladv/ladv-diff'
import { ladvTodoLines } from '~~/shared/utils/ladv/ladv-todos'
import { daysUntilDeadline, isEventPast } from '~~/shared/utils/event/deadlines'
import type { CoachNotice } from '~~/shared/utils/notification/coach-action'
import type { UrgentLadvAction } from '~~/shared/utils/notification/urgent-ladv-todo'
import { coachSaveNotice, type CoachSave } from '~~/shared/utils/registration/coach-save'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'

/** So viele Tage vor Meldeschluss ist ein neues LADV-Todo eilig, danach bis zum Event. */
const URGENT_DAYS_BEFORE_DEADLINE = 3

export type NotificationDecision
  = | CoachNotice<'admin_registered_member' | 'ladv_registered' | 'ladv_canceled'> & { userId: number, disciplines: RegistrationDisciplinePair[] }
    | CoachNotice<'admin_changed_member_registration'> & { userId: number }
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

export function decideStatusChangeNotifications(
  actor: Actor,
  registration: { userId: number, status: RegistrationStatus },
  newStatus: RegistrationStatus,
): NotificationDecision[] {
  if (actor.kind !== 'admin') return []
  return [{ type: 'admin_changed_member_registration', coachAction: statusAction(registration.status, newStatus), userId: registration.userId }]
}

function statusAction(before: RegistrationStatus, after: RegistrationStatus) {
  if (isAttending(after)) return 'registered'
  if (after === 'maybe') return 'maybe'
  // „Abgemeldet“ nur, wer angemeldet war: Aus „Vielleicht“ wird „Nein“.
  return after === 'no' && !isAttending(before) ? 'no' : 'canceled'
}

export function decideNotesNotifications(
  actor: Actor,
  registration: { userId: number, notes: string | null },
  newNotes: string | null,
  opts: { silent?: boolean } = {},
): NotificationDecision[] {
  const unchanged = (newNotes || null) === (registration.notes || null)
  if (actor.kind !== 'admin' || unchanged || opts.silent) return []
  return [{ type: 'admin_changed_member_registration', coachAction: 'note', userId: registration.userId }]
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

export interface RegistrationChange {
  operation: 'register' | 'change-status' | 'change-wish'
  actor: Actor
  /** Wessen Anmeldung */
  userId: number
  before: LadvRegistration | null
  after: LadvRegistration
}

/**
 * Tut das jemand für sich selbst, nicht als Coach? Beim Anmelden heißt `admin`: im Coach-Formular,
 * auch für sich selbst. Beim Status ist ein Coach auch an der eigenen Anmeldung `admin`
 * (`actorFromSession`), dort zählt nur, wem sie gehört.
 */
function isOwnChange({ operation, actor, userId }: RegistrationChange): boolean {
  return userId === actor.userId && (operation !== 'register' || actor.kind === 'self')
}

/** Eiliges LADV-Todo (Glossar), wenn ein Mitglied die eigene Anmeldung ändert und dadurch etwas Neues in LADV zu tun ist. */
export function decideUrgentLadvTodo(
  change: RegistrationChange,
  event: Pick<EventRow, 'type' | 'date' | 'endDate' | 'cancelledAt' | 'registrationDeadline'>,
  now: Date,
): NotificationDecision[] {
  if (!isOwnChange(change)) return []
  const { registrationDeadline } = event
  const daysLeft = daysUntilDeadline(registrationDeadline, now)
  if (registrationDeadline === null || daysLeft === null || daysLeft > URGENT_DAYS_BEFORE_DEADLINE) return []
  if (!eventTypeCapabilities[event.type].hasLadvStandManagement) return []
  if (event.cancelledAt || isEventPast(event, now)) return []

  const { before, after } = change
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
