import type { RegistrationDisciplinePair } from '../../types/db'
import { sameDisciplines } from './discipline-selection'
import type { RegistrationStatus } from './registration'

/** Was die Coach-Ansicht speichert. Abgemeldet heißt immer auch: bei LADV ist nichts gemeldet. */
export type CoachSave
  = | { status: 'registered', disciplines: RegistrationDisciplinePair[] }
    | { status: 'canceled' }

export type CoachSaveNotice = 'ladv_registered' | 'ladv_canceled' | 'admin_changed_member_registration'

/**
 * Die eine Mitteilung, die dieses Speichern beim Mitglied auslöst; `null`, wenn es keine gibt.
 * Der Server verschickt sie, die Coach-Ansicht kündigt sie an. Zur eigenen Anmeldung des Coaches
 * kommt trotzdem nichts, siehe `notify`.
 */
export function coachSaveNotice(
  before: { status: RegistrationStatus, ladvDisciplines: readonly RegistrationDisciplinePair[] | null },
  save: CoachSave,
): CoachSaveNotice | null {
  const reported = save.status === 'registered' ? save.disciplines : []
  if (!sameDisciplines(before.ladvDisciplines ?? [], reported)) {
    return reported.length ? 'ladv_registered' : 'ladv_canceled'
  }
  return save.status !== before.status ? 'admin_changed_member_registration' : null
}
