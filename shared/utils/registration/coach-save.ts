import type { RegistrationDisciplinePair } from '../../types/db'
import { sameDisciplines } from './discipline-selection'
import type { RegistrationStatus } from './registration'

/** Was die Coach-Ansicht speichert. Abgemeldet heißt immer auch: bei LADV ist nichts gemeldet. */
export type CoachSave
  = | { status: 'registered', disciplines: RegistrationDisciplinePair[] }
    | { status: 'canceled' }

export type CoachSaveNotice
  = | { type: 'ladv_registered', coachAction: 'reported' | 'registered_and_reported' }
    | { type: 'ladv_canceled', coachAction: 'withdrawn' | 'canceled_and_withdrawn' }
    | { type: 'admin_changed_member_registration', coachAction: 'registered' | 'canceled' }

/**
 * Die eine Mitteilung, die dieses Speichern beim Mitglied auslöst; `null`, wenn es keine gibt.
 * Ändern sich Status und LADV-Stand zusammen, nennt sie beides.
 * Der Server verschickt sie, die Coach-Ansicht kündigt sie an. Zur eigenen Anmeldung des Coaches
 * kommt trotzdem nichts, siehe `notify`.
 */
export function coachSaveNotice(
  before: { status: RegistrationStatus, ladvDisciplines: readonly RegistrationDisciplinePair[] | null },
  save: CoachSave,
): CoachSaveNotice | null {
  const statusChanged = save.status !== before.status
  const reported = save.status === 'registered' ? save.disciplines : []
  if (!sameDisciplines(before.ladvDisciplines ?? [], reported)) {
    return reported.length
      ? { type: 'ladv_registered', coachAction: statusChanged ? 'registered_and_reported' : 'reported' }
      : { type: 'ladv_canceled', coachAction: statusChanged ? 'canceled_and_withdrawn' : 'withdrawn' }
  }
  return statusChanged ? { type: 'admin_changed_member_registration', coachAction: save.status } : null
}
