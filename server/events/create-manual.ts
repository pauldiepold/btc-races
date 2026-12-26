import { isDayPast } from '~~/shared/utils/event/deadlines'
import { isLastDayAfterFirst } from '~~/shared/utils/event/event-days'
import { isSameDaySchedule } from '~~/shared/utils/event/event-times'
import type { EventType } from '~~/shared/utils/registration/registration'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { newEventTypeOf } from '~~/shared/utils/notification/new-event-type'
import { ensureEventThread } from '~~/server/threads'
import type { EventActor } from './actor'
import { EventError } from './errors'
import { dispatchEventNotification } from './notifier'
import { insertEvent, type AppDb, type EventInsert } from './persistence'
import { canSetPriority } from './rules'

export type CreateManualEventInput = {
  type: EventType
  name: string
  date: string
  /** Letzter Tag eines mehrtägigen Events. Es hat dann keine Uhrzeiten. */
  endDate?: string | null
  startTime?: string | null
  duration?: number | null
  location?: string | null
  description?: string | null
  registrationDeadline?: string | null
  announcementLink?: string | null
  raceType?: 'track' | 'road' | 'trail' | null
  championshipType?: 'none' | 'bbm' | 'ndm' | 'dm' | null
  priority?: 'A' | 'B' | 'C' | null
}

export type CreateManualEventDeps = {
  db: AppDb
  now?: Date
}

export type CreateManualEventResult = {
  id: number
}

export async function createManualEvent(
  input: CreateManualEventInput,
  actor: EventActor,
  deps: CreateManualEventDeps,
): Promise<CreateManualEventResult> {
  const { db, now = new Date() } = deps

  if (input.priority != null && !canSetPriority(actor, input.type)) {
    throw new EventError('priority_not_allowed')
  }

  if (isDayPast(input.date, now)) throw new EventError('date_in_past')
  if (input.endDate) {
    if (!isLastDayAfterFirst(input.date, input.endDate)) throw new EventError('invalid_last_day')
    if (input.startTime || input.duration) throw new EventError('last_day_with_times')
  }
  if (!isSameDaySchedule(input.startTime ?? null, input.duration ?? null)) throw new EventError('invalid_times')

  const values: EventInsert = {
    type: input.type,
    name: input.name,
    date: input.date,
    endDate: input.endDate ?? null,
    startTime: input.startTime ?? null,
    duration: input.duration ?? null,
    location: input.location ?? null,
    description: input.description ?? null,
    registrationDeadline: input.registrationDeadline ?? null,
    announcementLink: input.announcementLink ?? null,
    raceType: input.raceType ?? null,
    championshipType: input.championshipType ?? null,
    priority: input.priority ?? null,
    createdBy: actor.userId,
    createdAt: now,
    updatedAt: now,
  }

  const dbEvent = await insertEvent(db, values)

  await ensureEventThread({ eventId: dbEvent.id }, { db })

  const type = newEventTypeOf(eventTypeCapabilities[dbEvent.type].category)
  await dispatchEventNotification({ type, actorUserId: actor.userId }, dbEvent, db)

  return { id: dbEvent.id }
}
