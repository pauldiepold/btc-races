import { db, schema } from 'hub:db'
import { asc, eq, sql } from 'drizzle-orm'
import { loadFixedLocationLookup } from '~~/server/locations'
import { authorName } from '~~/server/threads/author'
import { loadEventOrThrow } from '~~/server/utils/load-entity'
import { requireEventIdParam } from '~~/server/utils/route-params'
import type { LadvAusschreibung } from '~~/shared/types/ladv'
import { isRunningDiscipline } from '~~/shared/utils/ladv-labels'
import type { EventDetail, EventPublicDetail, EventResponse, RegistrationDetail } from '~~/shared/types/events'
import type { RegistrationStatus } from '~~/shared/utils/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import { eventLinkPreview } from '~~/shared/utils/link-preview'
import { eventLocationDetails } from '~~/shared/utils/locations'
import { getPublicEventTypes } from '~~/shared/utils/event-types/capabilities'

export default defineEventHandler(async (event): Promise<EventResponse> => {
  const session = await getUserSession(event)
  const isAuthenticated = !!session.user
  const id = requireEventIdParam(event)
  const dbEvent = await loadEventOrThrow(id)
  const sqid = encodeEventId(id)
  const locationDetails = eventLocationDetails((await loadFixedLocationLookup(db))(dbEvent))

  if (!isAuthenticated) {
    if (!getPublicEventTypes().includes(dbEvent.type)) return eventLinkPreview(dbEvent, sqid)

    const countRows = await db
      .select({
        status: schema.registrations.status,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(schema.registrations)
      .where(eq(schema.registrations.eventId, id))
      .groupBy(schema.registrations.status)

    const registrationCounts: Partial<Record<RegistrationStatus, number>> = {}
    for (const row of countRows) {
      registrationCounts[row.status as RegistrationStatus] = row.count
    }

    const rawLadvData = dbEvent.ladvData as LadvAusschreibung | null
    const ladvData = rawLadvData
      ? {
          ...rawLadvData,
          wettbewerbe: (rawLadvData.wettbewerbe ?? []).filter(w => isRunningDiscipline(w.disziplinNew)),
        }
      : null

    const { createdBy: _createdBy, ladvData: _ladvData, ...eventFields } = dbEvent
    const result: EventPublicDetail = {
      ...eventFields,
      ...locationDetails,
      id: sqid,
      ladvData,
      registrationCounts,
    }

    return result
  }

  const regs = await db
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
    .where(eq(schema.registrations.eventId, id))
    .orderBy(asc(schema.users.firstName), asc(schema.users.lastName))

  const isAdmin = session.user!.role === 'admin' || session.user!.role === 'superuser'
  const userId = session.user!.id

  const registrations: RegistrationDetail[] = regs.map((r) => {
    const showLadv = isAdmin || r.userId === userId
    return {
      id: r.id,
      userId: r.userId!,
      firstName: r.firstName,
      lastName: r.lastName,
      avatarUrl: r.avatarSmall ? `/api/avatar/${r.userId}` : null,
      status: r.status,
      notes: r.notes,
      createdAt: r.createdAt,
      wishDisciplines: (r.wishDisciplines as RegistrationDisciplinePair[] | null) ?? [],
      ladvDisciplines: showLadv ? (r.ladvDisciplines as RegistrationDisciplinePair[] | null) : null,
    }
  })

  const rawLadvData = dbEvent.ladvData as LadvAusschreibung | null
  const ladvData = rawLadvData
    ? {
        ...rawLadvData,
        wettbewerbe: (rawLadvData.wettbewerbe ?? []).filter(w => isRunningDiscipline(w.disziplinNew)),
      }
    : null

  const creator = dbEvent.createdBy
    ? await db.query.users.findFirst({
        where: eq(schema.users.id, dbEvent.createdBy),
        columns: { firstName: true, lastName: true },
      })
    : null
  const createdByName = creator ? authorName(creator) : null

  const result: EventDetail = {
    ...dbEvent,
    ...locationDetails,
    id: sqid,
    ladvData,
    registrations,
    createdByName,
  }

  return result
})
