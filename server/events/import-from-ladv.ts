import type { LadvPreview, NormalizedLadvData } from '~~/shared/types/ladv'
import { isEventPast } from '~~/shared/utils/deadlines'
import { ensureEventThread } from '~~/server/threads'
import type { EventActor } from './actor'
import { EventError } from './errors'
import { decideCreateNotifications } from './notifications'
import { dispatchEventNotifications } from './notifier'
import { findByLadvId, insertEvent, type AppDb, type EventInsert } from './persistence'

export type ImportEventFromLadvInput = {
  eventType: 'ladv' | 'ladv_external'
  ladvId: number
  ladvData: NormalizedLadvData
}

export type ImportEventFromLadvDeps = {
  db: AppDb
  now?: Date
}

export type ImportEventFromLadvResult = {
  id: number
}

export async function importEventFromLadv(
  input: ImportEventFromLadvInput,
  actor: EventActor,
  deps: ImportEventFromLadvDeps,
): Promise<ImportEventFromLadvResult> {
  const { db, now = new Date() } = deps
  const { eventType, ladvId, ladvData } = input

  const existing = await findByLadvId(db, ladvId)
  if (existing) {
    throw new EventError('ladv_id_already_imported', undefined, { existingEventId: existing.id })
  }

  if (ladvData.ladv_data.abgesagt) throw new EventError('ladv_cancelled')
  if (isEventPast(ladvData.date, now)) throw new EventError('date_in_past')

  const values: EventInsert = {
    type: eventType,
    name: ladvData.name,
    date: ladvData.date,
    startTime: ladvData.start_time,
    location: ladvData.location,
    registrationDeadline: ladvData.registration_deadline,
    raceType: ladvData.race_type,
    isWrc: ladvData.is_wrc,
    ladvId,
    ladvData: ladvData.ladv_data,
    ladvLastSync: now,
    createdBy: actor.userId,
  }

  const dbEvent = await insertEvent(db, values)

  await ensureEventThread({ eventId: dbEvent.id }, { db })

  const decisions = decideCreateNotifications()

  await dispatchEventNotifications(decisions, {
    dbEvent,
    actorUserId: actor.userId,
    db,
  })

  return { id: dbEvent.id }
}

/** Wie `LadvPreview`, mit der Id aus der Datenbank. */
export type LadvImportPreview = Omit<LadvPreview, 'existingEventId'> & { existingEventId: number | null }

/** Der Wettkampf, wie ihn der Import anlegen würde. Schreibt nichts. */
export async function previewLadvImport(
  { ladvId, ladvData }: Pick<ImportEventFromLadvInput, 'ladvId' | 'ladvData'>,
  { db }: { db: AppDb },
): Promise<LadvImportPreview> {
  const existing = await findByLadvId(db, ladvId)
  return {
    name: ladvData.name,
    date: ladvData.date,
    startTime: ladvData.start_time,
    location: ladvData.location,
    registrationDeadline: ladvData.registration_deadline,
    raceType: ladvData.race_type,
    isWrc: ladvData.is_wrc === 1,
    isCancelled: ladvData.ladv_data.abgesagt,
    existingEventId: existing?.id ?? null,
  }
}
