import type { LadvPreview, NormalizedLadvData } from '~~/shared/types/ladv'
import { isDayPast } from '~~/shared/utils/event/deadlines'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { newEventTypeOf } from '~~/shared/utils/notification/new-event-type'
import { ensureEventThread } from '~~/server/threads'
import type { EventActor } from './actor'
import { EventError } from './errors'
import { dispatchEventNotification } from './notifier'
import { findByLadvId, insertLadvEvent, type AppDb, type EventInsert } from './persistence'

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

  await assertNotImported(db, ladvId)

  if (ladvData.ladv_data.abgesagt) throw new EventError('ladv_cancelled')
  if (isDayPast(ladvData.date, now)) throw new EventError('date_in_past')

  const values = {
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
  } satisfies EventInsert

  const dbEvent = await insertLadvEvent(db, values)
  // Jemand anderes war im selben Moment schneller.
  if (!dbEvent) {
    await assertNotImported(db, ladvId)
    throw new Error(`Event zur LADV-Ausschreibung ${ladvId} wurde weder angelegt noch gefunden`)
  }

  await ensureEventThread({ eventId: dbEvent.id }, { db })

  const type = newEventTypeOf(eventTypeCapabilities[dbEvent.type].category)
  await dispatchEventNotification({ type, actorUserId: actor.userId }, dbEvent, db)

  return { id: dbEvent.id }
}

async function assertNotImported(db: AppDb, ladvId: number): Promise<void> {
  const existing = await findByLadvId(db, ladvId)
  if (existing) throw new EventError('ladv_id_already_imported', undefined, { existingEventId: existing.id })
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
