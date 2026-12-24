import { db, schema } from 'hub:db'
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { notify } from '~~/server/notifications/service'
import { recipients } from '~~/server/notifications/recipients'
import { buildEventPayload, formatDisciplineLabels } from '~~/server/notifications/payload-helpers'
import { requireCronAuth } from '~~/server/utils/cron-auth'
import { addDaysToIsoDate, todayIsoDate } from '~~/shared/utils/reminder-dates'
import { getEventTypesWith } from '~~/shared/utils/event-types/capabilities'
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

async function getAdminParticipantList(eventId: number): Promise<Array<{ name: string, disciplines?: string[] }>> {
  const rows = await db.select({
    firstName: schema.users.firstName,
    lastName: schema.users.lastName,
    wishDisciplines: schema.registrations.wishDisciplines,
  })
    .from(schema.registrations)
    .innerJoin(schema.users, eq(schema.registrations.userId, schema.users.id))
    .where(
      and(
        eq(schema.registrations.eventId, eventId),
        inArray(schema.registrations.status, ['registered', 'yes']),
        // Inaktive Mitglieder gehören nicht in die Teilnehmerliste — der
        // Coach soll sie nicht mehr bei LADV melden.
        eq(schema.users.membershipStatus, 'active'),
      ),
    )

  return rows
    .sort((a, b) => (a.firstName ?? '').localeCompare(b.firstName ?? '', 'de'))
    .map((row) => {
      const name = `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim()
      const wish = (row.wishDisciplines as RegistrationDisciplinePair[] | null) ?? []
      const labels = formatDisciplineLabels(wish)
      return { name, disciplines: labels.length > 0 ? labels : undefined }
    })
}

export default defineEventHandler(async (event) => {
  requireCronAuth(event)

  const today = todayIsoDate()
  const siteUrl = useRuntimeConfig(event).public.siteUrl
  const results: ReminderResult[] = []

  // -----------------------------------------------------------------------
  // Meldefrist in 5 Tagen → angemeldete Mitglieder
  // Meldefrist in 3 Tagen → Admins (inkl. Teilnehmerliste)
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
          const participants = await getAdminParticipantList(dbEvent.id)
          await notify({
            type,
            recipients: await recipients.allAdmins(),
            payload: { ...payload, participants },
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
