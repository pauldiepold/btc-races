import type { EventActor } from './actor'
import { EventError } from './errors'
import { loadEventById, updateCancelReason, type AppDb } from './persistence'
import { canModifyEvent } from './rules'

export type ChangeCancelReasonDeps = {
  db: AppDb
}

export type ChangeCancelReasonResult = {
  id: number
}

/** Ändert, ergänzt oder entfernt (leer) den Grund eines abgesagten Events. Benachrichtigt bewusst niemanden. */
export async function changeCancelReason(
  eventId: number,
  actor: EventActor,
  reason: string,
  deps: ChangeCancelReasonDeps,
): Promise<ChangeCancelReasonResult> {
  const { db } = deps

  const dbEvent = await loadEventById(db, eventId)
  if (!dbEvent) throw new EventError('event_not_found')

  if (!canModifyEvent(actor, dbEvent)) {
    throw new EventError('forbidden')
  }

  const saved = await updateCancelReason(db, eventId, reason.trim() || null, new Date())
  if (!saved) throw new EventError('event_not_cancelled')

  return { id: eventId }
}
