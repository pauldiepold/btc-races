import { and, desc, eq, gte, inArray, isNull, lt } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { encodeEventId } from '~~/server/utils/sqids'
import { berlinDay, isEventPast } from '~~/shared/utils/event/deadlines'
import { formatEventDay } from '~~/shared/utils/event/events'
import { weeklyEmailState } from '~~/shared/utils/notification/notification-channels'
import { newEventTypeOf } from '~~/shared/utils/notification/new-event-type'
import { overviewEventsFor } from '~~/shared/utils/notification/weekly-overview'
import { EVENT_CATEGORIES, type EventCategory } from '~~/shared/utils/registration/registration'
import { eventDateFields } from './payload-helpers'
import { channelChoices, choiceTypes, type StoredChoice } from './preferences'
import type { NotificationRecipient } from './recipients'
import { notify, type NotifyDb } from './service'

const FIRST_PERIOD_MS = 7 * 86_400_000

export interface WeeklyOverviewResult {
  /** `null`, wenn nichts verschickt wird: nichts Neues, niemand möchte es, oder heute ging schon eine raus. */
  jobId: number | null
  events: number
  recipients: number
}

/** Legt die Wochenübersicht der neuen Events in die Queue, höchstens eine je Kalendertag in Berlin. */
export async function sendWeeklyOverview(
  db: NotifyDb,
  { now = new Date(), siteUrl }: { now?: Date, siteUrl: string },
): Promise<WeeklyOverviewResult> {
  const from = await startOfPeriod(db, now)
  const events = await loadNewEvents(db, from, now, siteUrl)
  if (events.length === 0) return { jobId: null, events: 0, recipients: 0 }

  const recipients = (await loadMembers(db)).filter(member => overviewEventsFor(events, member).length > 0)
  const { jobId } = await notify({
    type: 'weekly_overview',
    recipients,
    payload: {
      period: { from: from.toISOString(), to: now.toISOString() },
      events,
      eventsLink: `${siteUrl}/`,
    },
    onceKey: berlinDay(now),
  }, db)
  return { jobId, events: events.length, recipients: recipients.length }
}

/**
 * Schließt an den letzten Versand an. Läufe, bei denen keiner entstand, lassen so nichts aus. Hat
 * der letzte niemanden erreicht, deckt der nächste seinen Zeitraum mit ab.
 */
async function startOfPeriod(db: NotifyDb, now: Date): Promise<Date> {
  const jobs = schema.notificationJobs
  const [last] = await db.select({ status: jobs.status, payload: jobs.payload })
    .from(jobs)
    .where(eq(jobs.type, 'weekly_overview'))
    .orderBy(desc(jobs.id))
    .limit(1)
  if (!last) return new Date(now.getTime() - FIRST_PERIOD_MS)

  const { period } = JSON.parse(last.payload) as { period: { from: string, to: string } }
  return new Date(last.status === 'failed' ? period.from : period.to)
}

async function loadNewEvents(db: NotifyDb, from: Date, to: Date, siteUrl: string) {
  const { events } = schema
  const rows = await db.select()
    .from(events)
    .where(and(gte(events.createdAt, from), lt(events.createdAt, to), isNull(events.cancelledAt)))
    // Ohne Datum zuletzt
    .orderBy(isNull(events.date), events.date, events.id)

  return rows
    .filter(event => !isEventPast(event, to))
    .map((event) => {
      const { eventDate, eventStart } = eventDateFields(event)
      return {
        eventName: event.name,
        eventType: event.type,
        eventDate,
        eventStart,
        eventLocation: event.location ?? undefined,
        registrationDeadline: formatEventDay(event.registrationDeadline) ?? undefined,
        eventLink: `${siteUrl}/${encodeEventId(event.id)}`,
        createdBy: event.createdBy,
      }
    })
}

/** Alle Mitglieder mit den Event-Arten, für die sie E-Mail an haben. Inaktive nimmt erst die Queue heraus (ADR-0003). */
async function loadMembers(db: NotifyDb): Promise<(NotificationRecipient & { eventCategories: EventCategory[] })[]> {
  const { users, pushSubscriptions, notificationPreferences: prefs } = schema
  const [members, devices, choices] = await Promise.all([
    db.select({ userId: users.id, email: users.email, firstName: users.firstName, lastLoginAt: users.lastLoginAt }).from(users),
    db.selectDistinct({ userId: pushSubscriptions.userId }).from(pushSubscriptions),
    db.select().from(prefs).where(and(
      eq(prefs.channel, 'email'),
      inArray(prefs.notificationType, EVENT_CATEGORIES.flatMap(category => choiceTypes(newEventTypeOf(category)))),
    )),
  ])
  const withDevice = new Set(devices.map(({ userId }) => userId))
  const choicesByUser = new Map<number, StoredChoice[]>()
  for (const choice of choices) choicesByUser.set(choice.userId, [...choicesByUser.get(choice.userId) ?? [], choice])

  return members.map(({ userId, email, firstName, lastLoginAt }) => {
    const member = { hasPushDevice: withDevice.has(userId), hasLoggedIn: !!lastLoginAt }
    return {
      userId,
      email,
      firstName: firstName ?? undefined,
      eventCategories: EVENT_CATEGORIES.filter(category =>
        weeklyEmailState(channelChoices(newEventTypeOf(category), choicesByUser.get(userId) ?? []), member).enabled),
    }
  })
}
