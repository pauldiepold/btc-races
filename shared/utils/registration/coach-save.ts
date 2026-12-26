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
 * Der Server verschickt sie, die Coach-Ansicht kündigt sie an.
 */
export function coachSaveNotice(
  before: { userId: number, status: RegistrationStatus, ladvDisciplines: readonly RegistrationDisciplinePair[] | null },
  save: CoachSave,
  coachId: number,
): CoachSaveNotice | null {
  const reported = save.status === 'registered' ? save.disciplines : []
  if (!sameDisciplines(before.ladvDisciplines ?? [], reported)) {
    return reported.length ? 'ladv_registered' : 'ladv_canceled'
  }
  return save.status !== before.status && before.userId !== coachId ? 'admin_changed_member_registration' : null
}
