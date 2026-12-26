import { and, eq, gte, inArray, isNotNull, isNull, or } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { lastDayColumn } from '~~/server/events/persistence'
import { encodeEventId } from '~~/server/utils/sqids'
import { berlinDay, daysUntilDeadline } from '~~/shared/utils/event/deadlines'
import { getEventTypesWith } from '~~/shared/utils/event/event-types/capabilities'
import { formatEventDay } from '~~/shared/utils/event/events'
import { ladvTodo } from '~~/shared/utils/ladv/ladv-diff'
import { ladvTodoSteps } from '~~/shared/utils/ladv/ladv-todos'
import { personName } from '~~/shared/utils/member/person-name'
import { atNoon, dayMonthLabel } from '~~/shared/utils/calendar-day'
import { eventDateFields } from './payload-helpers'
import { recipients } from './recipients'
import { notify, type NotifyDb } from './service'

/** So viele Tage vor Meldeschluss steht ein Todo in der täglichen Nachricht. */
const DAYS_BEFORE_DEADLINE = 5

export interface DailyLadvTodosResult {
  /** `null`, wenn nichts verschickt wird: nichts mit naher Frist offen, kein Coach da, oder heute ging schon eine raus. */
  jobId: number | null
  /** Todos mit naher Frist */
  todos: number
}

/** Legt die täglichen LADV-Todos für alle Coaches in die Queue, höchstens einen Versand je Kalendertag in Berlin. */
export async function sendDailyLadvTodos(
  db: NotifyDb,
  { now = new Date(), siteUrl }: { now?: Date, siteUrl: string },
): Promise<DailyLadvTodosResult> {
  const events = await loadEventsWithTodos(db, now)
  const near = events.filter(({ daysLeft }) => daysLeft !== null && daysLeft >= 0 && daysLeft <= DAYS_BEFORE_DEADLINE)
  const expired = events.filter(({ daysLeft }) => daysLeft !== null && daysLeft < 0)
  if (near.length === 0) return { jobId: null, todos: 0 }

  const toPayload = ({ event, people }: EventWithTodos) => {
    const { eventDate, eventStart } = eventDateFields(event)
    return {
      eventName: event.name,
      eventDate,
      eventStart,
      eventLocation: event.location ?? undefined,
      // Nur Events mit Meldeschluss kommen hier an.
      registrationDeadline: formatEventDay(event.registrationDeadline)!,
      eventLink: `${siteUrl}/${encodeEventId(event.id)}`,
      people,
    }
  }
  const { jobId } = await notify({
    type: 'daily_ladv_todos',
    recipients: await recipients.coaches(db),
    payload: {
      nextDeadline: dayMonthLabel(atNoon(near[0]!.event.registrationDeadline!)),
      near: near.map(toPayload),
      expired: expired.map(toPayload),
      laterCount: countTodos(events) - countTodos(near) - countTodos(expired),
      ladvTodosLink: `${siteUrl}/admin/ladv-todos`,
    },
    onceKey: berlinDay(now),
  }, db)
  return { jobId, todos: countTodos(near) }
}

type EventWithTodos = Awaited<ReturnType<typeof loadEventsWithTodos>>[number]

const countTodos = (events: readonly EventWithTodos[]) => events.reduce((count, { people }) => count + people.length, 0)

/** Weder abgesagte noch vergangene Events mit ihren LADV-Todos, nächster Meldeschluss zuerst. */
async function loadEventsWithTodos(db: NotifyDb, now: Date) {
  const { events, registrations, users } = schema
  const rows = await db.select({
    event: {
      id: events.id,
      name: events.name,
      date: events.date,
      endDate: events.endDate,
      location: events.location,
      registrationDeadline: events.registrationDeadline,
    },
    member: { firstName: users.firstName, lastName: users.lastName },
    registration: {
      status: registrations.status,
      wishDisciplines: registrations.wishDisciplines,
      ladvDisciplines: registrations.ladvDisciplines,
    },
  })
    .from(registrations)
    .innerJoin(events, eq(registrations.eventId, events.id))
    .innerJoin(users, eq(registrations.userId, users.id))
    .where(and(
      inArray(events.type, getEventTypesWith('hasLadvStandManagement')),
      isNull(events.cancelledAt),
      or(isNull(events.date), gte(lastDayColumn, berlinDay(now))),
      or(
        // Inaktive Mitglieder soll der Coach nicht mehr bei LADV melden, …
        and(eq(registrations.status, 'registered'), eq(users.membershipStatus, 'active')),
        // … eine alte Meldung muss er aber auch bei ihnen zurückziehen.
        and(eq(registrations.status, 'canceled'), isNotNull(registrations.ladvDisciplines)),
      ),
    ))
    .orderBy(isNull(events.registrationDeadline), events.registrationDeadline, events.date, events.id)

  const todos = rows.flatMap(({ event, member, registration }) => {
    const todo = ladvTodo(registration)
    if (!todo) return []
    return [{ event, person: { name: personName(member), lines: ladvTodoSteps(todo.diff).map(step => `${step.action}: ${step.text}`) } }]
  })
  return [...Map.groupBy(todos, ({ event }) => event.id).values()].map(group => ({
    event: group[0]!.event,
    daysLeft: daysUntilDeadline(group[0]!.event.registrationDeadline, now),
    people: group.map(({ person }) => person).toSorted((a, b) => a.name.localeCompare(b.name, 'de')),
  }))
}
