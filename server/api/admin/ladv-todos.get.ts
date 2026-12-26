import { db, schema } from 'hub:db'
import { eq, and, or, inArray, isNotNull, sql, asc } from 'drizzle-orm'
import { requirePermission } from '~~/server/utils/auth'
import { ladvTodo } from '~~/shared/utils/ladv/ladv-diff'
import { getEventTypesWith } from '~~/shared/utils/event/event-types/capabilities'
import type { LadvTodo } from '~~/shared/types/events'

const typeOrder = sql<number>`CASE WHEN ${schema.registrations.status} = 'registered' THEN 0 ELSE 1 END`
const deadlineNullsLast = sql`CASE WHEN ${schema.events.registrationDeadline} IS NULL THEN 1 ELSE 0 END`

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'registrations.manage')

  const rows = await db
    .select({
      registrationId: schema.registrations.id,
      status: schema.registrations.status,
      wishDisciplines: schema.registrations.wishDisciplines,
      ladvDisciplines: schema.registrations.ladvDisciplines,
      eventId: schema.events.id,
      eventName: schema.events.name,
      eventDate: schema.events.date,
      registrationDeadline: schema.events.registrationDeadline,
      ladvId: schema.events.ladvId,
      userId: schema.users.id,
      firstName: schema.users.firstName,
      lastName: schema.users.lastName,
      avatarSmall: schema.users.avatarSmall,
      _typeOrder: typeOrder,
    })
    .from(schema.registrations)
    .innerJoin(
      schema.events,
      and(
        eq(schema.registrations.eventId, schema.events.id),
        inArray(schema.events.type, getEventTypesWith('hasLadvStandManagement')),
      ),
    )
    .innerJoin(schema.users, eq(schema.registrations.userId, schema.users.id))
    .where(
      or(
        eq(schema.registrations.status, 'registered'),
        and(
          eq(schema.registrations.status, 'canceled'),
          isNotNull(schema.registrations.ladvDisciplines),
        ),
      ),
    )
    .orderBy(
      deadlineNullsLast,
      asc(schema.events.registrationDeadline),
      asc(schema.events.date),
      asc(typeOrder),
      asc(schema.users.lastName),
    )

  const todos: LadvTodo[] = []

  for (const row of rows) {
    const wishDisciplines = (row.wishDisciplines as { discipline: string, ageClass: string }[] | null) ?? []
    const ladvDisciplines = row.ladvDisciplines as { discipline: string, ageClass: string }[] | null

    const todo = ladvTodo({ status: row.status, wishDisciplines, ladvDisciplines })
    if (!todo) continue

    todos.push({
      ...todo,
      eventId: encodeEventId(row.eventId),
      eventName: row.eventName,
      eventDate: row.eventDate,
      registrationDeadline: row.registrationDeadline,
      ladvId: row.ladvId,
      registrationId: row.registrationId,
      wishDisciplines,
      userId: row.userId,
      firstName: row.firstName,
      lastName: row.lastName,
      avatarUrl: row.avatarSmall ? `/api/avatar/${row.userId}` : null,
    })
  }

  return todos satisfies LadvTodo[]
})
