import type { EventActor } from './actor'
import { EventError } from './errors'
import { decideChangeNotifications } from './notifications'
import { dispatchEventNotifications } from './notifier'
import { loadEventById, updateEvent, type AppDb, type EventInsert, type EventRow } from './persistence'
import { canModifyEvent, canSetPriority } from './rules'
import { isDayPast, isEventPast } from '~~/shared/utils/event/deadlines'
import { toEventCoreSnapshot } from '~~/shared/utils/event/diff-event-core-fields'
import { isLastDayAfterFirst } from '~~/shared/utils/event/event-days'
import { durationBetween, isSameDaySchedule } from '~~/shared/utils/event/event-times'

export type EventPatch = {
  name?: string
  date?: string | null
  /** Letzter Tag eines mehrtägigen Events. Es hat keine Uhrzeiten; wer umschaltet, schickt sie als `null` mit. */
  endDate?: string | null
  startTime?: string | null
  duration?: number | null
  /** Neues Ende als „HH:MM“ statt `duration`. Es gilt zum Start, der beim Speichern in der Datenbank steht. */
  endTime?: string
  location?: string | null
  description?: string | null
  registrationDeadline?: string | null
  announcementLink?: string | null
  raceType?: 'track' | 'road' | 'trail' | null
  championshipType?: 'none' | 'bbm' | 'ndm' | 'dm' | null
  priority?: 'A' | 'B' | 'C' | null
}

export type ApplyEventPatchDeps = {
  db: AppDb
  now?: Date
}

export type ApplyEventPatchOpts = {
  silent?: boolean
}

export type ApplyEventPatchResult = {
  id: number
}

export async function applyEventPatch(
  eventId: number,
  input: EventPatch,
  actor: EventActor,
  deps: ApplyEventPatchDeps,
  opts: ApplyEventPatchOpts = {},
): Promise<ApplyEventPatchResult> {
  const { db, now = new Date() } = deps

  const dbEvent = await loadEventById(db, eventId)
  if (!dbEvent) throw new EventError('event_not_found')

  if (!canModifyEvent(actor, dbEvent)) {
    throw new EventError('forbidden')
  }

  const patch = withDuration(dbEvent, input)
  assertValidDays(dbEvent, patch, now)
  assertValidTimes(dbEvent, patch)

  const updates: Partial<EventInsert> = { updatedAt: now }

  if (patch.name !== undefined) updates.name = patch.name
  if ('date' in patch) updates.date = patch.date ?? null
  if ('endDate' in patch) updates.endDate = patch.endDate ?? null
  if ('startTime' in patch) updates.startTime = patch.startTime ?? null
  if ('duration' in patch) updates.duration = patch.duration ?? null
  Object.assign(updates, clearedSchedule(updates))
  if ('location' in patch) updates.location = patch.location ?? null
  if ('description' in patch) updates.description = patch.description ?? null
  if ('registrationDeadline' in patch) updates.registrationDeadline = patch.registrationDeadline ?? null
  if ('announcementLink' in patch) updates.announcementLink = patch.announcementLink ?? null
  if ('raceType' in patch) updates.raceType = patch.raceType ?? null
  if ('championshipType' in patch) updates.championshipType = patch.championshipType ?? null

  // Eine unveränderte Priorität darf jeder mitschicken: Nur eine Änderung braucht das Recht dazu.
  if ('priority' in patch && (patch.priority ?? null) !== dbEvent.priority) {
    if (!canSetPriority(actor, dbEvent.type)) {
      throw new EventError('priority_not_allowed')
    }
    updates.priority = patch.priority ?? null
  }

  await updateEvent(db, eventId, updates)

  const eventAfter: EventRow = { ...dbEvent, ...updates }

  const decisions = decideChangeNotifications(
    toEventCoreSnapshot(dbEvent),
    toEventCoreSnapshot(eventAfter),
    { silent: opts.silent },
  )

  await dispatchEventNotifications(decisions, {
    dbEvent: eventAfter,
    eventBefore: dbEvent,
    actorUserId: actor.userId,
    db,
    now,
  })

  return { id: eventId }
}

function withDuration(dbEvent: EventRow, { endTime, ...patch }: EventPatch): Omit<EventPatch, 'endTime'> {
  if (endTime === undefined) return patch
  const { startTime = dbEvent.startTime, endDate = dbEvent.endDate } = patch
  if (endDate !== null) throw new EventError('last_day_with_times')
  const duration = durationBetween(startTime ?? '', endTime)
  if (duration === null) throw new EventError('invalid_times')
  return { ...patch, duration }
}

/**
 * Geprüft wird nur, was sich ändert: Ein vergangenes Event lässt sich sonst nicht mehr korrigieren
 * und ein laufendes nicht verlängern. Auch wer nur den ersten Tag eines laufenden übrig lässt, legt
 * es in die Vergangenheit.
 */
function assertValidDays(dbEvent: EventRow, patch: EventPatch, now: Date) {
  const saved = { date: dbEvent.date?.slice(0, 10) ?? null, endDate: dbEvent.endDate }
  const { date = saved.date, endDate = saved.endDate } = patch
  if (date === saved.date && endDate === saved.endDate) return
  if (date === null && saved.date !== null) throw new EventError('date_required')
  if (date !== saved.date && isDayPast(date, now)) throw new EventError('date_in_past')
  if (endDate !== null && !isLastDayAfterFirst(date, endDate)) throw new EventError('invalid_last_day')
  if (isEventPast({ date, endDate }, now)) throw new EventError('date_in_past')
}

/**
 * Uhrzeiten und letzter Tag schließen sich aus, das Schreiben des einen leert das andere. Geprüft ist
 * nur gegen den gelesenen Stand: Zwei gleichzeitige Änderungen ergäben sonst beides.
 */
function clearedSchedule({ startTime, duration, endDate }: Partial<EventInsert>): Partial<EventInsert> {
  if (endDate) return { startTime: null, duration: null }
  return startTime || duration ? { endDate: null } : {}
}

/** Alte Dauern, die nicht zu einem Tag passen, bleiben gültig, bis jemand Start oder Dauer ändert. */
function assertValidTimes(dbEvent: EventRow, patch: EventPatch) {
  const { startTime = dbEvent.startTime, duration = dbEvent.duration, endDate = dbEvent.endDate } = patch
  const isChanged = startTime !== dbEvent.startTime || duration !== dbEvent.duration || endDate !== dbEvent.endDate
  if (isChanged && endDate !== null && (startTime !== null || duration !== null)) throw new EventError('last_day_with_times')
  if (startTime === dbEvent.startTime && duration === dbEvent.duration) return
  if (!isSameDaySchedule(startTime, duration)) throw new EventError('invalid_times')
}
