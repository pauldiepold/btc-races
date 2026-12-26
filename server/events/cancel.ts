import type { EventActor } from './actor'
import { EventError } from './errors'
import { dispatchEventNotification } from './notifier'
import { loadEventById, updateEvent, type AppDb, type EventRow } from './persistence'
import { canModifyEvent } from './rules'
import { isEventPast } from '~~/shared/utils/event/deadlines'

export type CancelEventDeps = {
  db: AppDb
}

export type CancelEventResult = {
  id: number
  cancelled: boolean
}

export async function cancelEvent(
  eventId: number,
  actor: EventActor,
  deps: CancelEventDeps,
  reason?: string,
): Promise<CancelEventResult> {
  const { db } = deps

  const dbEvent = await loadEventById(db, eventId)
  if (!dbEvent) throw new EventError('event_not_found')

  if (!canModifyEvent(actor, dbEvent)) {
    throw new EventError('forbidden')
  }

  if (dbEvent.cancelledAt) {
    return { id: eventId, cancelled: false }
  }

  const cancelReason = reason?.trim() || null

  const now = new Date()
  await updateEvent(db, eventId, { cancelledAt: now, cancelReason, updatedAt: now })

  const eventAfter: EventRow = { ...dbEvent, cancelledAt: now, cancelReason, updatedAt: now }

  // Von einem vergangenen Event erfährt niemand mehr etwas, wie bei `isEventChangeAnnounced`.
  if (!isEventPast(eventAfter, now)) {
    await dispatchEventNotification({ type: 'event_canceled', actorUserId: actor.userId }, eventAfter, db)
  }

  return { id: eventId, cancelled: true }
}
