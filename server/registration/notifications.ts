import type { EventType, RegistrationStatus } from '~~/shared/utils/registration/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { Actor } from './actor'
import { shouldNotifyAdminsOnWishChange } from '~~/shared/utils/ladv/ladv-diff'
import { isWithinDeadlineWindow } from '~~/shared/utils/event/deadlines'
import { coachSaveNotice, type CoachSave } from '~~/shared/utils/registration/coach-save'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'

export const LATE_REGISTRATION_THRESHOLD_DAYS = 3

export type NotificationDecision
  = | { type: 'registration_confirmation', userId: number, wishDisciplines: RegistrationDisciplinePair[], ladvDisciplines: RegistrationDisciplinePair[] | null }
    | { type: 'admin_registered_member', userId: number, disciplines: RegistrationDisciplinePair[] }
    | { type: 'ladv_registered', userId: number, disciplines: RegistrationDisciplinePair[] }
    | { type: 'ladv_canceled', userId: number, disciplines: RegistrationDisciplinePair[] }
    | { type: 'athlete_canceled_after_ladv', disciplines: RegistrationDisciplinePair[] }
    | { type: 'athlete_changed_after_ladv', wishDisciplines: RegistrationDisciplinePair[], ladvDisciplines: RegistrationDisciplinePair[] }
    | { type: 'admin_changed_member_registration', userId: number }
    | { type: 'admin_late_registration', athleteName: string, action: 'registered' | 'reactivated', disciplines: RegistrationDisciplinePair[] }

export function decideRegisterNotifications(
  actor: Actor,
  eventType: EventType,
  targetUserId: number,
  setLadvStand: boolean,
  wishDisciplines: RegistrationDisciplinePair[],
  ladvDisciplines: RegistrationDisciplinePair[] | null,
): NotificationDecision[] {
  if (actor.kind === 'self') {
    if (eventTypeCapabilities[eventType].hasLadvStandManagement) {
      return [{ type: 'registration_confirmation', userId: targetUserId, wishDisciplines, ladvDisciplines }]
    }
    return []
  }

  if (setLadvStand && wishDisciplines.length > 0) {
    return [{ type: 'ladv_registered', userId: targetUserId, disciplines: wishDisciplines }]
  }
  return [{ type: 'admin_registered_member', userId: targetUserId, disciplines: wishDisciplines }]
}

export function decideStatusChangeNotifications(
  actor: Actor,
  registration: { userId: number, ladvDisciplines: RegistrationDisciplinePair[] | null },
  _prevStatus: RegistrationStatus,
  newStatus: RegistrationStatus,
): NotificationDecision[] {
  const decisions: NotificationDecision[] = []
  const isCancelAction = newStatus === 'canceled' || newStatus === 'no'

  if (
    actor.kind === 'self'
    && registration.userId === actor.userId
    && isCancelAction
    && registration.ladvDisciplines !== null
  ) {
    decisions.push({ type: 'athlete_canceled_after_ladv', disciplines: registration.ladvDisciplines })
  }

  if (
    actor.kind === 'admin'
    && registration.userId !== actor.userId
  ) {
    decisions.push({ type: 'admin_changed_member_registration', userId: registration.userId })
  }

  return decisions
}

export function decideAdminEditNotifications(
  actor: Actor,
  registration: { userId: number },
  opts: { silent?: boolean } = {},
): NotificationDecision[] {
  if (
    actor.kind === 'admin'
    && registration.userId !== actor.userId
    && !opts.silent
  ) {
    return [{ type: 'admin_changed_member_registration', userId: registration.userId }]
  }
  return []
}

export function decideWishChangeNotifications(
  prevWish: RegistrationDisciplinePair[],
  newWish: RegistrationDisciplinePair[],
  ladvDisciplines: RegistrationDisciplinePair[] | null,
): NotificationDecision[] {
  if (shouldNotifyAdminsOnWishChange(prevWish, newWish, ladvDisciplines)) {
    return [{ type: 'athlete_changed_after_ladv', wishDisciplines: newWish, ladvDisciplines: ladvDisciplines ?? [] }]
  }
  return []
}

export function decideCoachSaveNotifications(
  actor: Actor,
  registration: { userId: number, status: RegistrationStatus, ladvDisciplines: RegistrationDisciplinePair[] | null },
  save: CoachSave,
): NotificationDecision[] {
  const type = coachSaveNotice(registration, save, actor.userId)
  if (!type) return []
  const { userId } = registration
  if (type === 'admin_changed_member_registration') return [{ type, userId }]
  const disciplines = save.status === 'registered' ? save.disciplines : registration.ladvDisciplines ?? []
  return [{ type, userId, disciplines }]
}

/**
 * Späte LADV-Anmeldung: Self-Aktion an einem LADV-Event innerhalb der letzten
 * `LATE_REGISTRATION_THRESHOLD_DAYS` Tage vor Meldeschluss. Triggert Admin-Notification,
 * damit die Coaches extern bei LADV nachmelden können.
 */
export function decideLateRegistrationNotification(
  actor: Actor,
  event: { type: EventType, registrationDeadline: string | null },
  athleteName: string,
  action: 'registered' | 'reactivated',
  disciplines: RegistrationDisciplinePair[],
  now: Date = new Date(),
): NotificationDecision | null {
  if (actor.kind !== 'self') return null
  if (!eventTypeCapabilities[event.type].hasLadvStandManagement) return null
  if (!isWithinDeadlineWindow(event.registrationDeadline, LATE_REGISTRATION_THRESHOLD_DAYS, now)) return null
  return { type: 'admin_late_registration', athleteName, action, disciplines }
}
