import { loadFixedLocationLookup } from '~~/server/locations'
import { encodeEventId } from '~~/server/utils/sqids'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { formatEventDay, formatEventPeriod } from '~~/shared/utils/events'
import { ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'
import type { EventType } from '~~/shared/utils/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { NotifyDb } from './service'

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

/** Ort für E-Mails, beim festen Ort mit seinen Angaben. Auch in `event_changed`. */
export async function eventLocationFields(event: Pick<EventPayloadInput, 'type' | 'location'>, db: NotifyDb) {
  const isManual = eventTypeCapabilities[event.type].source === 'manual'
  const fixedLocation = event.location && isManual ? (await loadFixedLocationLookup(db))(event) : null
  return {
    eventLocation: event.location ?? undefined,
    eventAddress: fixedLocation?.address ?? undefined,
    eventMapsUrl: fixedLocation?.mapsUrl ?? undefined,
  }
}

/**
 * Standard-Felder, die in fast allen Event-bezogenen Notification-Payloads gleich aussehen.
 */
export async function buildEventPayload(dbEvent: EventPayloadInput, siteUrl: string, db: NotifyDb) {
  return {
    eventName: dbEvent.name,
    eventType: dbEvent.type,
    ...eventDateFields(dbEvent),
    ...await eventLocationFields(dbEvent, db),
    registrationDeadline: formatEventDay(dbEvent.registrationDeadline) ?? undefined,
    eventLink: `${siteUrl}/${encodeEventId(dbEvent.id)}`,
  }
}

export function formatDisciplineLabels(disciplines: RegistrationDisciplinePair[]): string[] {
  return disciplines.map(d => `${ladvDisciplineLabel(d.discipline)} (${ladvAgeClassLabel(d.ageClass)})`)
}
