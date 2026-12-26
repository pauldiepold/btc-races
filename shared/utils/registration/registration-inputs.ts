import type { RegistrationDisciplinePair } from '../../types/db'
import { sameDisciplines } from './discipline-selection'

/** Was ein Mitglied an der eigenen Anmeldung selbst eingibt. */
export interface RegistrationInputs {
  disciplines: RegistrationDisciplinePair[]
  notes: string
}

export interface ChangedInputs {
  disciplines?: RegistrationDisciplinePair[]
  /** `null` löscht die Notiz. */
  notes?: string | null
}

export function changedInputs(saved: RegistrationInputs, current: RegistrationInputs): ChangedInputs {
  const changes: ChangedInputs = {}
  if (!sameDisciplines(saved.disciplines, current.disciplines)) changes.disciplines = current.disciplines
  const notes = current.notes.trim()
  if (notes !== saved.notes.trim()) changes.notes = notes || null
  return changes
}

/**
 * Speichert die Änderungen einzeln: Scheitert ein Teil, wird der andere trotzdem
 * gespeichert. Mit dem gelieferten `saved` sendet der nächste Versuch nur, was fehlt.
 */
export async function saveChangedInputs(
  saved: RegistrationInputs,
  current: RegistrationInputs,
  send: {
    disciplines: (disciplines: RegistrationDisciplinePair[]) => Promise<unknown>
    notes: (notes: string | null) => Promise<unknown>
  },
): Promise<{ saved: RegistrationInputs, errors: unknown[] }> {
  const changes = changedInputs(saved, current)
  const result = { saved, errors: [] as unknown[] }

  async function attempt(request: () => Promise<unknown>, part: Partial<RegistrationInputs>) {
    try {
      await request()
      result.saved = { ...result.saved, ...part }
    }
    catch (error) {
      result.errors.push(error)
    }
  }

  const { disciplines, notes } = changes
  if (disciplines) await attempt(() => send.disciplines(disciplines), { disciplines })
  if (notes !== undefined) await attempt(() => send.notes(notes), { notes: notes ?? '' })
  return result
}
