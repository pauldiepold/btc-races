import type { Commitment } from '~~/shared/types/events'
import { getComingStatus } from '~~/shared/utils/registration/registration-ui'
import { RegistrationError } from './errors'
import { loadCommitments, loadEventById, type AppDb } from './persistence'

export type ListCommitmentsInput = {
  eventId: number
}

export type ListCommitmentsDeps = {
  db: AppDb
}

/**
 * Die aktuellen Zusagen eines Events, älteste zuerst. Immer vollständig, nie als Delta: Nur so
 * verschwinden Rücknahmen beim Client.
 */
export async function listCommitments(input: ListCommitmentsInput, deps: ListCommitmentsDeps): Promise<Commitment[]> {
  const dbEvent = await loadEventById(deps.db, input.eventId)
  if (!dbEvent) throw new RegistrationError('event_not_found')
  return loadCommitments(deps.db, dbEvent.id, getComingStatus(dbEvent.type))
}
