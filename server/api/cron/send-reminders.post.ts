import { db, schema } from 'hub:db'
import { and, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm'
import { notify } from '~~/server/notifications/service'
import { recipients } from '~~/server/notifications/recipients'
import { buildEventPayload } from '~~/server/notifications/payload-helpers'
import { requireCronAuth } from '~~/server/utils/cron-auth'
import { addDaysToIsoDate, todayIsoDate } from '~~/shared/utils/reminder-dates'
import { getEventTypesWith } from '~~/shared/utils/event-types/capabilities'
import { ladvReportingOverview } from '~~/shared/utils/ladv-todos'
import type { NotificationType } from '~~/shared/types/notifications'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'

interface ReminderResult {
  type: NotificationType
  eventId: number
  eventName: string
  status: 'created' | 'skipped' | 'error'
  error?: string
}

/**
 * Prüft, ob für diesen Event + Typ bereits ein Job existiert (nicht `failed`).
 * `failed` ist erlaubt, damit ein fehlgeschlagener Versand beim nächsten Tag neu versucht wird.
 */
async function hasExistingJob(type: NotificationType, eventId: number): Promise<boolean> {
  const rows = await db.select({ id: schema.notificationJobs.id })
    .from(schema.notificationJobs)
    .where(
      and(
        eq(schema.notificationJobs.type, type),
        sql`json_extract(${schema.notificationJobs.payload}, '$.eventId') = ${eventId}`,
        inArray(schema.notificationJobs.status, ['pending', 'processing', 'done']),
      ),
    )
    .limit(1)
  return rows.length > 0
}

async function getLadvReportingOverview(eventId: number) {
  const rows = await db.select({
    firstName: schema.users.firstName,
    lastName: schema.users.lastName,
    status: schema.registrations.status,
    wishDisciplines: schema.registrations.wishDisciplines,
    ladvDisciplines: schema.registrations.ladvDisciplines,
  })
    .from(schema.registrations)
    .innerJoin(schema.users, eq(schema.registrations.userId, schema.users.id))
    .where(
      and(
        eq(schema.registrations.eventId, eventId),
        or(
          // Inaktive Mitglieder soll der Coach nicht mehr bei LADV melden, …
          and(eq(schema.registrations.status, 'registered'), eq(schema.users.membershipStatus, 'active')),
          // … eine alte Meldung muss er aber auch bei ihnen zurückziehen.
          and(eq(schema.registrations.status, 'canceled'), isNotNull(schema.registrations.ladvDisciplines)),
        ),
      ),
    )

  return ladvReportingOverview(rows.map(row => ({
    name: `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
    status: row.status,
    wishDisciplines: (row.wishDisciplines as RegistrationDisciplinePair[] | null) ?? [],
    ladvDisciplines: row.ladvDisciplines as RegistrationDisciplinePair[] | null,
  })))
}

export default defineEventHandler(async (event) => {
  requireCronAuth(event)

  const today = todayIsoDate()
  const siteUrl = useRuntimeConfig(event).public.siteUrl
  const results: ReminderResult[] = []

  // -----------------------------------------------------------------------
  // Meldefrist in 5 Tagen → angemeldete Mitglieder
  // Meldefrist in 3 Tagen → Admins (inkl. Stand der LADV-Meldungen)
  // -----------------------------------------------------------------------
  const deadlineReminders = [
    { days: 5, type: 'reminder_deadline_athlete' as const },
    { days: 3, type: 'reminder_deadline_admin' as const },
  ]

  for (const { days, type } of deadlineReminders) {
    const targetDate = addDaysToIsoDate(today, days)
    const events = await db.select()
      .from(schema.events)
      .where(
        and(
          eq(schema.events.registrationDeadline, targetDate),
          inArray(schema.events.type, getEventTypesWith('hasLadvStandManagement')),
          isNull(schema.events.cancelledAt),
        ),
      )

    for (const dbEvent of events) {
      try {
        if (await hasExistingJob(type, dbEvent.id)) {
          results.push({ type, eventId: dbEvent.id, eventName: dbEvent.name, status: 'skipped' })
          continue
        }

        const payload = buildEventPayload(dbEvent, siteUrl)

        if (type === 'reminder_deadline_athlete') {
          const registered = await recipients.registeredFor(dbEvent.id, { withDisciplines: true })
          if (registered.length === 0) {
            results.push({ type, eventId: dbEvent.id, eventName: dbEvent.name, status: 'skipped' })
            continue
          }
          await notify({
            type,
            recipients: registered,
            payload,
            eventId: dbEvent.id,
          })
        }
        else {
          const overview = await getLadvReportingOverview(dbEvent.id)
          await notify({
            type,
            recipients: await recipients.allAdmins(),
            payload: { ...payload, ...overview, ladvTodosLink: `${siteUrl}/admin/ladv-todos` },
            eventId: dbEvent.id,
          })
        }

        results.push({ type, eventId: dbEvent.id, eventName: dbEvent.name, status: 'created' })
      }
      catch (err) {
        results.push({
          type,
          eventId: dbEvent.id,
          eventName: dbEvent.name,
          status: 'error',
          error: err instanceof Error ? err.message : String(err),
        })
      }
    }
  }

  // -----------------------------------------------------------------------
  // Event in 2 Tagen (bei mehrtägigen zählt der erste) → angemeldete Mitglieder
  // -----------------------------------------------------------------------
  {
    const type = 'reminder_event' as const
    const targetDate = addDaysToIsoDate(today, 2)
    const events = await db.select()
      .from(schema.events)
      .where(
        and(
          eq(schema.events.date, targetDate),
          inArray(schema.events.type, getEventTypesWith('hasLadvStandManagement')),
          isNull(schema.events.cancelledAt),
          isNotNull(schema.events.date),
        ),
      )

    for (const dbEvent of events) {
      try {
        if (await hasExistingJob(type, dbEvent.id)) {
          results.push({ type, eventId: dbEvent.id, eventName: dbEvent.name, status: 'skipped' })
          continue
        }

        const registered = await recipients.registeredFor(dbEvent.id, { withDisciplines: true })
        if (registered.length === 0) {
          results.push({ type, eventId: dbEvent.id, eventName: dbEvent.name, status: 'skipped' })
          continue
        }

        await notify({
          type,
          recipients: registered,
          payload: buildEventPayload(dbEvent, siteUrl),
          eventId: dbEvent.id,
        })

        results.push({ type, eventId: dbEvent.id, eventName: dbEvent.name, status: 'created' })
      }
      catch (err) {
        results.push({
          type,
          eventId: dbEvent.id,
          eventName: dbEvent.name,
          status: 'error',
          error: err instanceof Error ? err.message : String(err),
        })
      }
    }
  }

  return {
    date: today,
    results,
    summary: {
      total: results.length,
      created: results.filter(r => r.status === 'created').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      errors: results.filter(r => r.status === 'error').length,
    },
  }
})
