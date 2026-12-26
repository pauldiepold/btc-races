import { z } from 'zod'
import { eventPeriodSuffix } from '~~/shared/utils/event/events'
import { EVENT_TYPES } from '~~/shared/utils/registration/registration'

/** Angaben zum Event in jeder Event-Nachricht, meist gefüllt von `buildEventPayload`. */
export const eventPayload = z.object({
  eventName: z.string(),
  eventType: z.enum(EVENT_TYPES),
  eventDate: z.string().optional(),
  /** Erster Tag (YYYY-MM-DD). Fehlt in Aufträgen von vor #449. */
  eventStart: z.string().optional(),
  /** Nur beim mehrtägigen Event. Fehlt auch in Aufträgen, die älter sind als die mehrtägigen Events. */
  eventPeriod: z.string().optional(),
  eventLocation: z.string().optional(),
  /** Adresse und Link nur, wenn ein fester Ort sie hat. Fehlen in Aufträgen von vor #141. */
  eventAddress: z.string().optional(),
  eventMapsUrl: z.string().optional(),
  registrationDeadline: z.string().optional(),
  eventLink: z.string(),
})

/** Event-Name für Pushes, beim mehrtägigen mit Zeitraum: „Trainingslager (1.–5. Mai 2026)“. */
export function eventNameWithPeriod({ eventName, eventPeriod }: { eventName: string, eventPeriod?: string }): string {
  return `${eventName}${eventPeriodSuffix(eventPeriod)}`
}
