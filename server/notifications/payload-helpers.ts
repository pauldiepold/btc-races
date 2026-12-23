import { encodeEventId } from '~~/server/utils/sqids'
import { formatEventDate, formatEventDays, formatEventPeriod } from '~~/shared/utils/events'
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

/**
 * Standard-Felder, die in fast allen Event-bezogenen Notification-Payloads gleich aussehen.
 */
export function buildEventPayload(dbEvent: EventPayloadInput, siteUrl: string) {
  return {
    eventName: dbEvent.name,
    eventType: dbEvent.type,
    eventDate: formatEventDays(dbEvent) ?? undefined,
    // Nur beim mehrtägigen Event. Pushes nennen sonst kein Datum.
    eventPeriod: formatEventPeriod(dbEvent) ?? undefined,
    eventLocation: dbEvent.location ?? undefined,
    registrationDeadline: formatEventDate(dbEvent.registrationDeadline) ?? undefined,
    eventLink: `${siteUrl}/${encodeEventId(dbEvent.id)}`,
  }
}

export function formatDisciplineLabels(disciplines: RegistrationDisciplinePair[]): string[] {
  return disciplines.map(d => `${ladvDisciplineLabel(d.discipline)} (${ladvAgeClassLabel(d.ageClass)})`)
}
