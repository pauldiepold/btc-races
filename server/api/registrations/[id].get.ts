import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { requirePermission } from '~~/server/utils/auth'
import { requireNumericIdParam } from '~~/server/utils/route-params'
import { isRunningDiscipline } from '~~/shared/utils/ladv/ladv-labels'
import type { RegistrationCoachView } from '~~/shared/types/events'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { LadvAusschreibung, LadvWettbewerb } from '~~/shared/types/ladv'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'registrations.manage')
  const id = requireNumericIdParam(event, 'Anmeldungs-ID')

  const [row] = await db
    .select({
      regId: schema.registrations.id,
      status: schema.registrations.status,
      notes: schema.registrations.notes,
      wishDisciplines: schema.registrations.wishDisciplines,
      ladvDisciplines: schema.registrations.ladvDisciplines,
      userId: schema.users.id,
      membershipStatus: schema.users.membershipStatus,
      firstName: schema.users.firstName,
      lastName: schema.users.lastName,
      avatarSmall: schema.users.avatarSmall,
      birthday: schema.users.birthday,
      gender: schema.users.gender,
      eventId: schema.events.id,
      eventName: schema.events.name,
      eventDate: schema.events.date,
      ladvId: schema.events.ladvId,
      ladvData: schema.events.ladvData,
    })
    .from(schema.registrations)
    .innerJoin(schema.users, eq(schema.registrations.userId, schema.users.id))
    .innerJoin(schema.events, eq(schema.registrations.eventId, schema.events.id))
    .where(eq(schema.registrations.id, id))

  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Anmeldung nicht gefunden' })
  }

  const ladvData = row.ladvData as LadvAusschreibung | null
  const wettbewerbe: LadvWettbewerb[] = (ladvData?.wettbewerbe ?? []).filter(w =>
    isRunningDiscipline(w.disziplinNew),
  )

  return {
    id: row.regId,
    status: row.status,
    notes: row.notes,
    userId: row.userId,
    isActiveMember: row.membershipStatus === 'active',
    firstName: row.firstName,
    lastName: row.lastName,
    avatarUrl: row.avatarSmall ? `/api/avatar/${row.userId}` : null,
    birthYear: row.birthday ? new Date(row.birthday).getFullYear() : null,
    gender: row.gender,
    wishDisciplines: (row.wishDisciplines as RegistrationDisciplinePair[] | null) ?? [],
    ladvDisciplines: row.ladvDisciplines as RegistrationDisciplinePair[] | null,
    event: {
      id: encodeEventId(row.eventId),
      name: row.eventName,
      date: row.eventDate,
      ladvId: row.ladvId,
      wettbewerbe,
    },
  } satisfies RegistrationCoachView
})
