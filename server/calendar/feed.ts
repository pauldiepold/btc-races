import { and, asc, eq, gte, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { lastDayColumn } from '~~/server/events/persistence'
import { loadFixedLocationLookup, type FixedLocationLookup } from '~~/server/locations'
import { encodeEventId } from '~~/server/utils/sqids'
import { oneYearBefore } from '~~/shared/utils/calendar-day'
import { isInCalendar } from '~~/shared/utils/calendar/calendar-settings'
import { berlinDay, isEventPast } from '~~/shared/utils/event/deadlines'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { formatEventDay } from '~~/shared/utils/event/events'
import { locationLine } from '~~/shared/utils/location/locations'
import { isAttending, type RegistrationStatus } from '~~/shared/utils/registration/registration'
import { berlinInstant } from './berlin-time'
import { toICalendar, type CalendarEntry, type CalendarTime } from './icalendar'
import { findCalendarOwner, type AppDb } from './subscription'

const CALENDAR_NAME = 'Berlin Track Club'
const MINUTE = 60_000
/** Angenommene Länge, wenn nur der Start bekannt ist. */
const ASSUMED_DURATION = 120

const OWN_ANSWER: Record<RegistrationStatus, string> = {
  registered: 'Du bist angemeldet',
  yes: 'Du bist dabei',
  maybe: 'Deine Antwort: Vielleicht',
  no: 'Du bist nicht dabei',
  canceled: 'Du bist abgemeldet',
}

export interface RenderCalendarOptions {
  token: string
  now: Date
  /** Adresse der App für die Links zu den Events, ohne Schrägstrich am Ende. */
  baseUrl: string
}

/** Nur was ein Termin braucht: `ladvData` ist groß. */
function loadEvents(db: AppDb, userId: number, now: Date) {
  const { events, registrations } = schema
  return db
    .select({
      id: events.id,
      type: events.type,
      name: events.name,
      date: sql<string>`${events.date}`, // nie leer, siehe unten
      endDate: events.endDate,
      startTime: events.startTime,
      duration: events.duration,
      location: events.location,
      description: events.description,
      registrationDeadline: events.registrationDeadline,
      cancelledAt: events.cancelledAt,
      cancelReason: events.cancelReason,
      updatedAt: events.updatedAt,
      status: registrations.status,
      answeredAt: registrations.updatedAt,
    })
    .from(events)
    .leftJoin(registrations, and(eq(registrations.eventId, events.id), eq(registrations.userId, userId)))
    // Events ohne Datum fallen hier heraus: Sie haben keinen letzten Tag.
    .where(gte(lastDayColumn, oneYearBefore(berlinDay(now))))
    .orderBy(asc(events.date), asc(events.id))
}

type CalendarEvent = Awaited<ReturnType<typeof loadEvents>>[number]

function entryTime({ date, endDate, startTime, duration }: CalendarEvent): CalendarTime {
  if (endDate || !startTime) return { firstDay: date, lastDay: endDate ?? date }
  const start = berlinInstant(date, startTime)
  return { start, end: new Date(start.getTime() + (duration || ASSUMED_DURATION) * MINUTE) }
}

function entryTitle({ name, cancelledAt, status }: CalendarEvent): string {
  if (cancelledAt) return `Abgesagt: ${name}`
  return status === 'maybe' ? `Vielleicht: ${name}` : name
}

function entryDescription(event: CalendarEvent, link: string, now: Date): string {
  const canAnswer = !event.cancelledAt && !isEventPast(event, now)
  const hasAssumedEnd = event.startTime && !event.duration && !event.endDate
  return [
    event.status ? OWN_ANSWER[event.status] : canAnswer && 'Noch keine Antwort',
    hasAssumedEnd && 'Ende nicht angegeben',
    event.registrationDeadline && `Meldeschluss: ${formatEventDay(event.registrationDeadline)}`,
    event.cancelledAt && event.cancelReason && `Absage-Grund: ${event.cancelReason}`,
    event.description?.trim(),
    link,
  ].filter(Boolean).join('\n')
}

function toEntry(
  event: CalendarEvent,
  blocksTime: boolean,
  findLocation: FixedLocationLookup,
  { now, baseUrl }: RenderCalendarOptions,
): CalendarEntry {
  const fixedLocation = findLocation(event)
  const changes = [event.updatedAt, event.answeredAt, fixedLocation?.updatedAt].map(at => at?.getTime() ?? 0)
  return {
    // Nicht die Adresse der App: Zieht sie um, stünde sonst jeder Termin doppelt da.
    uid: `event-${event.id}@berlin-track-club.de`,
    title: entryTitle(event),
    time: entryTime(event),
    location: locationLine(event.location, fixedLocation?.address),
    description: entryDescription(event, `${baseUrl}/${encodeEventId(event.id)}`, now),
    // Abgesagte Events bekommen nicht den Status `CANCELLED`: Manche Apps blenden den Termin dann aus.
    busy: blocksTime && !event.cancelledAt && !!event.status && isAttending(event.status),
    changedAt: new Date(Math.max(...changes)),
  }
}

/** Der Kalender hinter einem Link, `null` bei unbekanntem Link. Ohne aktive Mitgliedschaft ist er leer. */
export async function renderCalendar(db: AppDb, options: RenderCalendarOptions): Promise<string | null> {
  const owner = await findCalendarOwner(db, options.token)
  if (!owner) return null
  const [events, findLocation] = owner.isActive
    ? await Promise.all([loadEvents(db, owner.userId, options.now), loadFixedLocationLookup(db)])
    : [[], () => null]
  return toICalendar(CALENDAR_NAME, events
    .filter(event => isInCalendar(owner.settings[eventTypeCapabilities[event.type].category], event.status))
    .map(event => toEntry(event, owner.settings.blocksTime, findLocation, options)))
}
