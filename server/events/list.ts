import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { loadFixedLocationLookup } from '~~/server/locations'
import { encodeEventId } from '~~/server/utils/sqids'
import type { EventListItem, EventListPublicItem, EventListTimeRange } from '~~/shared/types/events'
import type { LadvAusschreibung } from '~~/shared/types/ladv'
import { berlinDay } from '~~/shared/utils/event/deadlines'
import { getEventTypesWith, getPublicEventTypes } from '~~/shared/utils/event/event-types/capabilities'
import { ladvTodo } from '~~/shared/utils/ladv/ladv-diff'
import { eventLocationDetails } from '~~/shared/utils/location/locations'
import { can, type Access } from '~~/shared/utils/member/permissions'
import { lastDayColumn, type AppDb } from './persistence'

/** Wer die Liste sieht; `null` ist ein Gast. */
export type EventListViewer = { userId: number } & Access | null

export interface ListEventsOptions {
  viewer: EventListViewer
  timeRange?: EventListTimeRange
  now?: Date
}

function extractLadvFields(rawLadvData: unknown) {
  const ladvData = rawLadvData as LadvAusschreibung | null
  const wettbewerbe = ladvData?.wettbewerbe ?? []
  return {
    disciplines: [...new Set(wettbewerbe.map(w => w.disziplinNew).filter(Boolean))],
    ageClasses: [...new Set(wettbewerbe.map(w => w.klasseNew).filter(Boolean))],
  }
}

export async function listEvents(
  db: AppDb,
  { viewer, timeRange = 'upcoming', now = new Date() }: ListEventsOptions,
): Promise<EventListItem[] | EventListPublicItem[]> {
  const today = berlinDay(now)

  const conditions = [
    timeRange === 'past'
      ? lt(lastDayColumn, today)
      : or(isNull(schema.events.date), gte(lastDayColumn, today)),
  ]
  // Gäste sehen nur öffentliche Event-Typen.
  if (!viewer) conditions.push(inArray(schema.events.type, getPublicEventTypes()))

  const publicColumns = {
    id: schema.events.id,
    type: schema.events.type,
    name: schema.events.name,
    date: schema.events.date,
    endDate: schema.events.endDate,
    startTime: schema.events.startTime,
    duration: schema.events.duration,
    location: schema.events.location,
    description: schema.events.description,
    registrationDeadline: schema.events.registrationDeadline,
    announcementLink: schema.events.announcementLink,
    cancelledAt: schema.events.cancelledAt,
    raceType: schema.events.raceType,
    championshipType: schema.events.championshipType,
    isWrc: schema.events.isWrc,
    priority: schema.events.priority,
    ladvId: schema.events.ladvId,
    ladvData: schema.events.ladvData,
    ladvLastSync: schema.events.ladvLastSync,
    createdAt: schema.events.createdAt,
    updatedAt: schema.events.updatedAt,
    participantCount: sql<number>`cast(count(case when ${schema.registrations.status} in ('registered', 'yes') then 1 end) as int)`,
  }

  const orderBy = [
    sql`case when ${schema.events.date} is null then 1 else 0 end`,
    timeRange === 'past' ? desc(schema.events.date) : asc(schema.events.date),
    // Innerhalb eines Tages in beiden Richtungen nach Startzeit, ohne Startzeit zuletzt
    sql`${schema.events.startTime} asc nulls last`,
    asc(schema.events.id),
  ]

  // Gäste: nichts Personenbezogenes, also auch nicht, wer das Event angelegt hat.
  const columns = viewer
    ? {
        ...publicColumns,
        createdBy: schema.events.createdBy,
        ownRegistrationStatus: sql<EventListItem['ownRegistrationStatus']>`max(case when ${schema.registrations.userId} = ${viewer.userId} then ${schema.registrations.status} end)`,
        ownRegistrationId: sql<number | null>`max(case when ${schema.registrations.userId} = ${viewer.userId} then ${schema.registrations.id} end)`,
      }
    : publicColumns

  const events = await db
    .select(columns)
    .from(schema.events)
    .leftJoin(schema.registrations, eq(schema.events.id, schema.registrations.eventId))
    .where(and(...conditions))
    .groupBy(schema.events.id)
    .orderBy(...orderBy)

  const findLocation = await loadFixedLocationLookup(db)

  const adminTodoCounts = can(viewer, 'registrations.manage')
    ? await countLadvTodos(db, and(...conditions))
    : new Map<number, number>()

  return events.map(({ ladvData, ...e }) => {
    const count = adminTodoCounts.get(e.id) ?? 0
    return {
      ...e,
      id: encodeEventId(e.id),
      ...eventLocationDetails(findLocation(e)),
      ...extractLadvFields(ladvData),
      ...(count > 0 ? { adminTodoCount: count } : {}),
    }
  })
}

/**
 * Offene LADV-Todos je Event. Grenzt die Events über die Bedingung der Liste ein
 * statt über ihre IDs: D1 erlaubt höchstens 100 Parameter je Abfrage.
 */
async function countLadvTodos(
  db: AppDb,
  eventCondition: SQL | undefined,
): Promise<Map<number, number>> {
  const counts = new Map<number, number>()

  const registrations = await db
    .select({
      eventId: schema.registrations.eventId,
      status: schema.registrations.status,
      wishDisciplines: schema.registrations.wishDisciplines,
      ladvDisciplines: schema.registrations.ladvDisciplines,
    })
    .from(schema.registrations)
    .innerJoin(schema.events, eq(schema.events.id, schema.registrations.eventId))
    .where(and(
      eventCondition,
      inArray(schema.events.type, getEventTypesWith('hasLadvStandManagement')),
      inArray(schema.registrations.status, ['registered', 'canceled']),
    ))

  for (const registration of registrations) {
    if (ladvTodo(registration)) {
      counts.set(registration.eventId, (counts.get(registration.eventId) ?? 0) + 1)
    }
  }
  return counts
}
