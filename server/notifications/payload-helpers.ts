import { encodeEventId } from '~~/server/utils/sqids'
import { formatEventDay, formatEventPeriod } from '~~/shared/utils/events'
import { ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'
import type { EventType } from '~~/shared/utils/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'

interface EventPayloadInput {
  id: number
  name: string
  type: EventType
  date: string | null
  endDate: string | null
  location: string | null
  registrationDeadline: string | null
}

/** Termin für E-Mails und Pushes, auch in `event_changed`. */
export function eventDateFields(event: Pick<EventPayloadInput, 'date' | 'endDate'>) {
  const period = formatEventPeriod(event) ?? undefined
  return {
    eventDate: period ?? formatEventDay(event.date) ?? undefined,
    // Für das Datumsblatt in der E-Mail
    eventStart: event.date ?? undefined,
    // Nur beim mehrtägigen Event. Pushes nennen sonst kein Datum.
    eventPeriod: period,
  }
}

/**
 * Standard-Felder, die in fast allen Event-bezogenen Notification-Payloads gleich aussehen.
 */
export function buildEventPayload(dbEvent: EventPayloadInput, siteUrl: string) {
  return {
    eventName: dbEvent.name,
    eventType: dbEvent.type,
    ...eventDateFields(dbEvent),
    eventLocation: dbEvent.location ?? undefined,
    registrationDeadline: formatEventDay(dbEvent.registrationDeadline) ?? undefined,
    eventLink: `${siteUrl}/${encodeEventId(dbEvent.id)}`,
  }
}

export function formatDisciplineLabels(disciplines: RegistrationDisciplinePair[]): string[] {
  return disciplines.map(d => `${ladvDisciplineLabel(d.discipline)} (${ladvAgeClassLabel(d.ageClass)})`)
}
