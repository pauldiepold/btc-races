import { and, between, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { addDaysToIsoDate } from '~~/shared/utils/notification/reminder-dates'
import { atNoon, dayMonthLabel } from '~~/shared/utils/calendar-day'
import { berlinDay } from '~~/shared/utils/event/deadlines'
import { formatEventDay } from '~~/shared/utils/event/events'
import { getEventTypesOf, getEventTypesWith } from '~~/shared/utils/event/event-types/capabilities'
import { ladvReportingOverview } from '~~/shared/utils/ladv/ladv-todos'
import type { NotificationType } from '~~/shared/types/notifications'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import { buildEventPayload } from './payload-helpers'
import { recipients } from './recipients'
import { notify, type NotifyDb } from './service'

type EventRow = typeof schema.events.$inferSelect

/** So viele Tage wird eine Erinnerung nachgeholt, wenn ein Lauf ausfiel. */
const CATCH_UP_DAYS = 1

/**
 * Wann welche Erinnerung rausgeht: `days` Tage vor dem Tag in `field`, beim mehrtägigen Event vor dem ersten.
 * Zum Meldeschluss nur, wo Coaches in LADV melden: Nur dort zahlt der Verein das Startgeld.
 * `enqueue` meldet `false`, wenn es niemanden zu erinnern gibt.
 */
const REMINDERS = [
  { type: 'reminder_deadline_athlete', field: 'registrationDeadline', days: 7, eventTypes: getEventTypesWith('hasLadvStandManagement'), enqueue: askRegistered },
  { type: 'reminder_deadline_admin', field: 'registrationDeadline', days: 3, eventTypes: getEventTypesWith('hasLadvStandManagement'), enqueue: remindAdmins },
  { type: 'reminder_event', field: 'date', days: 2, eventTypes: getEventTypesOf('competition'), enqueue: remindOfStart },
] as const

type ReminderType = typeof REMINDERS[number]['type']

export interface ReminderResult {
  type: ReminderType
  eventId: number
  eventName: string
  status: 'created' | 'skipped' | 'error'
  error?: string
}

/** Legt alle heute fälligen Erinnerungen in die Queue. Ein Fehler bei einem Event hält die anderen nicht auf. */
export async function sendDueReminders(
  db: NotifyDb,
  { now = new Date(), siteUrl }: { now?: Date, siteUrl: string },
): Promise<ReminderResult[]> {
  const today = berlinDay(now)
  const results: ReminderResult[] = []

  for (const { type, field, days, eventTypes, enqueue } of REMINDERS) {
    const events = await db.select()
      .from(schema.events)
      .where(and(
        between(schema.events[field], addDaysToIsoDate(today, days - CATCH_UP_DAYS), addDaysToIsoDate(today, days)),
        inArray(schema.events.type, eventTypes),
        isNull(schema.events.cancelledAt),
      ))

    for (const event of events) {
      const result = { type, eventId: event.id, eventName: event.name }
      try {
        // Ausgewählt nach diesem Tag, also hat das Event ihn.
        const dueDay = addDaysToIsoDate(event[field]!, -days)
        const created = !await wasRemindedSince(db, type, event.id, dueDay) && await enqueue(db, event, siteUrl)
        results.push({ ...result, status: created ? 'created' : 'skipped' })
      }
      catch (err) {
        results.push({ ...result, status: 'error', error: err instanceof Error ? err.message : String(err) })
      }
    }
  }
  return results
}

/**
 * Gibt es zu diesem Event seit `dueDay`, dem Tag der Fälligkeit in Berlin, schon eine solche
 * Erinnerung? Eine frühere galt einem anderen Termin: Das Event oder sein Meldeschluss wurde danach
 * verschoben. Ein Job mit `failed` zählt nicht: Er hat niemanden erreicht und startet am nächsten Tag
 * neu, solange nachgeholt wird (`CATCH_UP_DAYS`).
 */
async function wasRemindedSince(db: NotifyDb, type: NotificationType, eventId: number, dueDay: string): Promise<boolean> {
  const jobs = await db.select({ createdAt: schema.notificationJobs.createdAt })
    .from(schema.notificationJobs)
    .where(and(
      eq(schema.notificationJobs.type, type),
      sql`json_extract(${schema.notificationJobs.payload}, '$.eventId') = ${eventId}`,
      inArray(schema.notificationJobs.status, ['pending', 'processing', 'done']),
    ))
  return jobs.some(({ createdAt }) => berlinDay(createdAt) >= dueDay)
}

/** Fragt Angemeldete, ob sie wirklich starten. */
async function askRegistered(db: NotifyDb, event: EventRow, siteUrl: string): Promise<boolean> {
  const { jobId } = await notify({
    type: 'reminder_deadline_athlete',
    recipients: await recipients.registeredFor(event.id, { withDisciplines: true }, db),
    payload: {
      ...await buildEventPayload(event, siteUrl, db),
      // Ausgewählt nach dem Meldeschluss, also hat das Event einen. Steht mitten im Satz, daher ohne Wochentag und Jahr.
      registrationDeadline: dayMonthLabel(atNoon(event.registrationDeadline!)),
    },
    eventId: event.id,
  }, db)
  return jobId !== null
}

async function remindOfStart(db: NotifyDb, event: EventRow, siteUrl: string): Promise<boolean> {
  const { jobId } = await notify({
    type: 'reminder_event',
    recipients: await recipients.registeredFor(event.id, { withDisciplines: true }, db),
    payload: await buildEventPayload(event, siteUrl, db),
    eventId: event.id,
  }, db)
  return jobId !== null
}

async function remindAdmins(db: NotifyDb, event: EventRow, siteUrl: string): Promise<boolean> {
  const { jobId } = await notify({
    type: 'reminder_deadline_admin',
    recipients: await recipients.coaches(db),
    payload: {
      ...await buildEventPayload(event, siteUrl, db),
      // Ausgewählt nach dem Meldeschluss, also hat das Event einen.
      registrationDeadline: formatEventDay(event.registrationDeadline)!,
      ...await getLadvReportingOverview(db, event.id),
      ladvTodosLink: `${siteUrl}/admin/ladv-todos`,
    },
    eventId: event.id,
  }, db)
  return jobId !== null
}

async function getLadvReportingOverview(db: NotifyDb, eventId: number) {
  const rows = await db.select({
    firstName: schema.users.firstName,
    lastName: schema.users.lastName,
    status: schema.registrations.status,
    wishDisciplines: schema.registrations.wishDisciplines,
    ladvDisciplines: schema.registrations.ladvDisciplines,
  })
    .from(schema.registrations)
    .innerJoin(schema.users, eq(schema.registrations.userId, schema.users.id))
    .where(and(
      eq(schema.registrations.eventId, eventId),
      or(
        // Inaktive Mitglieder soll der Coach nicht mehr bei LADV melden, …
        and(eq(schema.registrations.status, 'registered'), eq(schema.users.membershipStatus, 'active')),
        // … eine alte Meldung muss er aber auch bei ihnen zurückziehen.
        and(eq(schema.registrations.status, 'canceled'), isNotNull(schema.registrations.ladvDisciplines)),
      ),
    ))

  return ladvReportingOverview(rows.map(row => ({
    name: `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
    status: row.status,
    wishDisciplines: (row.wishDisciplines as RegistrationDisciplinePair[] | null) ?? [],
    ladvDisciplines: row.ladvDisciplines as RegistrationDisciplinePair[] | null,
  })))
}
