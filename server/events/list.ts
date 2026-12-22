import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { isAdminOrSuperuser } from '~~/server/utils/auth'
import { encodeEventId } from '~~/server/utils/sqids'
import type { EventListItem, EventListPublicItem } from '~~/shared/types/events'
import type { LadvAusschreibung } from '~~/shared/types/ladv'
import { getEventTypesByCategory, getEventTypesWith, getPublicEventTypes } from '~~/shared/utils/event-types/capabilities'
import { ladvTodo } from '~~/shared/utils/ladv-diff'
import type { EventCategory } from '~~/shared/utils/registration'
import type { AppDb } from './persistence'

/** Wer die Liste sieht; `null` ist ein Gast. */
export type EventListViewer = { userId: number, role: 'member' | 'admin' | 'superuser' } | null

export interface ListEventsOptions {
  viewer: EventListViewer
  timeRange?: 'upcoming' | 'past' | 'all'
  category?: EventCategory
  now?: Date
}

const berlinDateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' })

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
  { viewer, timeRange = 'upcoming', category, now = new Date() }: ListEventsOptions,
): Promise<EventListItem[] | EventListPublicItem[]> {
  const today = berlinDateFormatter.format(now)

  const conditions = []

  if (viewer) {
    if (category) {
      conditions.push(inArray(schema.events.type, getEventTypesByCategory(category)))
    }
  }
  else {
    // Ohne Auth: immer auf öffentliche Event-Typen beschränken
    conditions.push(inArray(schema.events.type, getPublicEventTypes()))
  }

  if (timeRange === 'past') {
    conditions.push(and(isNotNull(schema.events.date), lt(schema.events.date, today)))
  }
  else if (timeRange === 'upcoming') {
    conditions.push(or(isNull(schema.events.date), gte(schema.events.date, today)))
  }

  const publicColumns = {
    id: schema.events.id,
    type: schema.events.type,
    name: schema.events.name,
    date: schema.events.date,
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

  if (!viewer) {
    const events = await db
      .select(publicColumns)
      .from(schema.events)
      .leftJoin(schema.registrations, eq(schema.events.id, schema.registrations.eventId))
      .where(and(...conditions))
      .groupBy(schema.events.id)
      .orderBy(...orderBy)

    return events.map(({ ladvData, ...e }) => ({ ...e, id: encodeEventId(e.id), ...extractLadvFields(ladvData) }))
  }

  const events = await db
    .select({
      ...publicColumns,
      createdBy: schema.events.createdBy,
      ownRegistrationStatus: sql<EventListItem['ownRegistrationStatus']>`max(case when ${schema.registrations.userId} = ${viewer.userId} then ${schema.registrations.status} end)`,
      ownRegistrationId: sql<number | null>`max(case when ${schema.registrations.userId} = ${viewer.userId} then ${schema.registrations.id} end)`,
    })
    .from(schema.events)
    .leftJoin(schema.registrations, eq(schema.events.id, schema.registrations.eventId))
    .where(conditions.length ? and(...conditions) : undefined)
    .groupBy(schema.events.id)
    .orderBy(...orderBy)

  const adminTodoCounts = isAdminOrSuperuser(viewer.role)
    ? await countLadvTodos(db, events)
    : new Map<number, number>()

  return events.map(({ ladvData, ...e }) => {
    const count = adminTodoCounts.get(e.id) ?? 0
    return {
      ...e,
      id: encodeEventId(e.id),
      ...extractLadvFields(ladvData),
      ...(count > 0 ? { adminTodoCount: count } : {}),
    }
  })
}

/** Offene LADV-Todos je Event. */
async function countLadvTodos(
  db: AppDb,
  events: { id: number, type: EventListItem['type'] }[],
): Promise<Map<number, number>> {
  const counts = new Map<number, number>()
  const ladvTypes = getEventTypesWith('hasLadvStandManagement')
  const ladvEventIds = events.filter(e => ladvTypes.includes(e.type)).map(e => e.id)
  if (ladvEventIds.length === 0) return counts

  const registrations = await db
    .select({
      eventId: schema.registrations.eventId,
      status: schema.registrations.status,
      wishDisciplines: schema.registrations.wishDisciplines,
      ladvDisciplines: schema.registrations.ladvDisciplines,
    })
    .from(schema.registrations)
    .where(and(
      inArray(schema.registrations.eventId, ladvEventIds),
      inArray(schema.registrations.status, ['registered', 'canceled']),
    ))

  for (const registration of registrations) {
    if (ladvTodo(registration)) {
      counts.set(registration.eventId, (counts.get(registration.eventId) ?? 0) + 1)
    }
  }
  return counts
}
