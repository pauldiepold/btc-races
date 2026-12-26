import { EventError } from './errors'
import { mergeLadvSync } from './merge-ladv-sync'
import { dispatchEventNotification } from './notifier'
import { loadEventById, updateEvent, type AppDb, type EventInsert, type EventRow } from './persistence'
import { isEventPast } from '~~/shared/utils/event/deadlines'
import { isEventChangeAnnounced } from '~~/shared/utils/event/event-change-announcement'
import type { NormalizedLadvData } from '~~/shared/types/ladv'

export type ApplyLadvSyncDeps = {
  db: AppDb
}

export type ApplyLadvSyncResult = {
  id: number
  ladvDataChanged: boolean
  cancelled: boolean
}

/** Liest das Event selbst: Wer es vor dem LADV-Abruf geladen hat, kennt nicht, was währenddessen gespeichert wurde. */
export async function applyLadvSync(
  eventId: number,
  ladvData: NormalizedLadvData,
  deps: ApplyLadvSyncDeps,
): Promise<ApplyLadvSyncResult> {
  const { db } = deps
  const now = new Date()

  const dbEvent = await loadEventById(db, eventId)
  if (!dbEvent) throw new EventError('event_not_found')

  const mergeUpdates = mergeLadvSync(dbEvent, ladvData)

  const updates: Partial<EventInsert> = {
    ...mergeUpdates,
    ladvData: ladvData.ladv_data,
    ladvLastSync: now,
    updatedAt: now,
  }

  const cancelled = Boolean(ladvData.ladv_data.abgesagt) && !dbEvent.cancelledAt
  if (cancelled) updates.cancelledAt = now

  await updateEvent(db, dbEvent.id, updates)

  const eventAfter: EventRow = { ...dbEvent, ...updates }

  if (cancelled) {
    if (!isEventPast(eventAfter, now)) await dispatchEventNotification({ type: 'event_canceled' }, eventAfter, db)
  }
  else if (isEventChangeAnnounced(dbEvent, eventAfter, now)) {
    await dispatchEventNotification({ type: 'event_changed', eventBefore: dbEvent }, eventAfter, db)
  }

  const ladvDataChanged
    = JSON.stringify(ladvData.ladv_data) !== JSON.stringify(dbEvent.ladvData)

  return { id: dbEvent.id, ladvDataChanged, cancelled }
}
