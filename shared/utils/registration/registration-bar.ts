import type { RegistrationDisciplinePair } from '../../types/db'
import { daysUntilDeadline, deadlineCountdown, isDeadlineExpired } from '../event/deadlines'
import type { EventDays } from '../event/event-days'
import { eventTypeCapabilities, getValidInitialStatuses } from '../event/event-types/capabilities'
import { compareDisciplines, ladvDisciplineLabel } from '../ladv/ladv-labels'
import { isDeadlineLocked, isRegistrationLocked, type EventType, type RegistrationStatus } from './registration'
import { REGISTRATION_ACTION_LABELS, REGISTRATION_STATUS_LABELS } from './registration-ui'

/** Was der Button der Leiste auslöst; das Ziel bestimmt die Seite. */
export type RegistrationBarAction = 'login' | 'register' | 'edit' | 'register-again'

export type RegistrationBarAnswer = {
  status: RegistrationStatus
  /** Offen als Aktion („Anmelden“), gewählt als Status („Angemeldet“). */
  label: string
  selected: boolean
}

export type RegistrationBarState
  = | { kind: 'loading' }
    | { kind: 'hidden' }
    | { kind: 'answer', question: string | null, answers: RegistrationBarAnswer[] }
    | {
      kind: 'guest' | 'guest-expired' | 'open'
      text: string
      /** Meldeschluss heute oder morgen */
      urgent: boolean
      action: 'login' | 'register'
    }
    | {
      kind: 'registered' | 'canceled-expired' | 'expired' | 'no-startpass' | 'canceled'
      text: string
      detail: string | null
      action: 'edit' | 'register-again' | null
    }

/** Zustand der Anmelde-Leiste. Der erste Treffer gilt, die Reihenfolge ist Teil der Regel. */
export function registrationBarState({ event, registration, user, now = new Date() }: {
  /** `null`, solange das Event lädt. */
  event: EventDays & {
    type: EventType
    cancelledAt: Date | string | null
    registrationDeadline: string | null
  } | null
  /** Eigene Anmeldung */
  registration: {
    status: RegistrationStatus
    wishDisciplines: readonly RegistrationDisciplinePair[]
  } | null
  /** `null` für Gäste. */
  user: { hasLadvStartpass: boolean } | null
  now?: Date
}): RegistrationBarState {
  if (!event) return { kind: 'loading' }
  if (isRegistrationLocked(event, now)) return { kind: 'hidden' }

  const caps = eventTypeCapabilities[event.type]
  const deadline = caps.showsRegistrationDeadline ? event.registrationDeadline : null
  const deadlinePassed = isDeadlineExpired(deadline, now)
  const deadlineLocked = isDeadlineLocked(event, now)

  if (!user) {
    if (deadlineLocked) return { kind: 'guest-expired', text: 'Meldefrist abgelaufen', urgent: false, action: 'login' }
    return { kind: 'guest', ...invitation('Einloggen, um dich anzumelden'), action: 'login' }
  }

  if (!caps.hasWishDisciplines) {
    return {
      kind: 'answer',
      question: caps.status.initial === 'yes' ? 'Dabei?' : null,
      answers: getValidInitialStatuses(event.type).map((status) => {
        const selected = registration?.status === status
        const labels = selected ? REGISTRATION_STATUS_LABELS : REGISTRATION_ACTION_LABELS
        return { status, label: labels[status], selected }
      }),
    }
  }

  if (registration?.status === 'registered') {
    return { kind: 'registered', text: 'Angemeldet', detail: summarize(registration.wishDisciplines), action: 'edit' }
  }

  const isCanceled = registration?.status === 'canceled'
  if (deadlineLocked) {
    return isCanceled
      ? { kind: 'canceled-expired', text: 'Abgemeldet', detail: 'Frist abgelaufen', action: null }
      : { kind: 'expired', text: 'Meldefrist abgelaufen', detail: null, action: null }
  }
  if (caps.hasLadvStandManagement && !user.hasLadvStartpass) {
    return { kind: 'no-startpass', text: 'Kein LADV-Startpass', detail: 'Wende dich an den Vorstand', action: null }
  }
  if (isCanceled) {
    return { kind: 'canceled', text: 'Abgemeldet', detail: null, action: 'register-again' }
  }
  return { kind: 'open', ...invitation('Noch nicht angemeldet'), action: 'register' }

  /** Laufende Frist mit Restzeit, sonst der Ersatztext. */
  function invitation(withoutDeadline: string) {
    if (!deadline || deadlinePassed) return { text: withoutDeadline, urgent: false }
    return {
      text: `Meldeschluss ${deadlineCountdown(deadline, now)}`,
      urgent: daysUntilDeadline(deadline, now)! <= 1,
    }
  }
}

/** „800 m, 1.500 m“, ab drei „3 Disziplinen“ */
function summarize(disciplines: readonly RegistrationDisciplinePair[]): string | null {
  if (!disciplines.length) return null
  if (disciplines.length > 2) return `${disciplines.length} Disziplinen`
  return [...disciplines].sort(compareDisciplines).map(d => ladvDisciplineLabel(d.discipline)).join(', ')
}
