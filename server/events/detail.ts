import { asc, eq, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { loadFixedLocationLookup } from '~~/server/locations'
import { authorName } from '~~/server/threads/author'
import { encodeEventId } from '~~/server/utils/sqids'
import type { EventDetail, EventPublicDetail, EventPublicRegistrationCounts, EventResponse, RegistrationDetail } from '~~/shared/types/events'
import type { LadvAusschreibung } from '~~/shared/types/ladv'
import { getPublicEventTypes } from '~~/shared/utils/event/event-types/capabilities'
import { toEventLadvData } from '~~/shared/utils/ladv/ladv'
import { eventLinkPreview } from '~~/shared/utils/event/link-preview'
import { eventLocationDetails } from '~~/shared/utils/location/locations'
import { can } from '~~/shared/utils/member/permissions'
import type { EventListViewer } from './list'
import type { AppDb, EventRow } from './persistence'

/**
 * Ein Event, wie es die Person sieht: Gäste bei internen Events nur die Link-Vorschau, sonst Anmeldezahlen
 * ohne Personenbezug. Mitglieder alle Anmeldungen, den LADV-Stand anderer aber nur mit `registrations.manage`.
 */
export async function loadEventDetail(db: AppDb, event: EventRow, viewer: EventListViewer): Promise<EventResponse> {
  const id = encodeEventId(event.id)
  if (!viewer && !getPublicEventTypes().includes(event.type)) return eventLinkPreview(event, id)

  const locationDetails = eventLocationDetails((await loadFixedLocationLookup(db))(event))
  const rawLadvData = event.ladvData as LadvAusschreibung | null
  const ladvData = rawLadvData && toEventLadvData(rawLadvData)

  if (!viewer) {
    const { createdBy: _createdBy, ladvData: _ladvData, ...eventFields } = event
    const result: EventPublicDetail = {
      ...eventFields,
      ...locationDetails,
      id,
      ladvData,
      registrationCounts: await countRegistrations(db, event.id),
    }
    return result
  }

  const result: EventDetail = {
    ...event,
    ...locationDetails,
    id,
    ladvData,
    registrations: await loadRegistrations(db, event.id, viewer),
    createdByName: await loadCreatorName(db, event.createdBy),
  }
  return result
}

async function loadRegistrations(
  db: AppDb,
  eventId: number,
  viewer: NonNullable<EventListViewer>,
): Promise<RegistrationDetail[]> {
  const rows = await db
    .select({
      id: schema.registrations.id,
      userId: schema.registrations.userId,
      firstName: schema.users.firstName,
      lastName: schema.users.lastName,
      avatarSmall: schema.users.avatarSmall,
      status: schema.registrations.status,
      notes: schema.registrations.notes,
      createdAt: schema.registrations.createdAt,
      wishDisciplines: schema.registrations.wishDisciplines,
      ladvDisciplines: schema.registrations.ladvDisciplines,
    })
    .from(schema.registrations)
    .leftJoin(schema.users, eq(schema.registrations.userId, schema.users.id))
    .where(eq(schema.registrations.eventId, eventId))
    .orderBy(asc(schema.users.firstName), asc(schema.users.lastName))

  const seesAllLadv = can(viewer, 'registrations.manage')

  return rows.map(({ avatarSmall, ladvDisciplines, ...r }) => ({
    ...r,
    avatarUrl: avatarSmall ? `/api/avatar/${r.userId}` : null,
    wishDisciplines: r.wishDisciplines ?? [],
    ladvDisciplines: seesAllLadv || r.userId === viewer.userId ? ladvDisciplines : null,
  }))
}

async function loadCreatorName(db: AppDb, createdBy: number | null): Promise<string | null> {
  if (!createdBy) return null
  const creator = await db.query.users.findFirst({
    where: eq(schema.users.id, createdBy),
    columns: { firstName: true, lastName: true },
  })
  return creator ? authorName(creator) : null
}

async function countRegistrations(db: AppDb, eventId: number): Promise<EventPublicRegistrationCounts> {
  const rows = await db
    .select({
      status: schema.registrations.status,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(schema.registrations)
    .where(eq(schema.registrations.eventId, eventId))
    .groupBy(schema.registrations.status)

  const counts: EventPublicRegistrationCounts = {}
  for (const row of rows) counts[row.status] = row.count
  return counts
}
