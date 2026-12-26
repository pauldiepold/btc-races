import { z } from 'zod'
import { eventPeriodSuffix } from '~~/shared/utils/event/events'
import { EVENT_TYPES } from '~~/shared/utils/registration/registration'
import type { DisciplineItem } from '~~/shared/utils/ladv/ladv-diff'
import type { LadvPerson } from '~~/shared/utils/ladv/ladv-todos'

// Gescheiterte Aufträge bleiben liegen und lassen sich jederzeit erneut senden. Eine Angabe, die
// ältere nicht kennen, ist deshalb freiwillig oder hat einen Standard: Den verlangt der Typecheck
// beim Anlegen trotzdem.

/** Disziplinen in jeder Nachricht. Aufträge von vor #502 enthalten zum Teil nur die Bezeichnungen. */
export const disciplinesPayload: z.ZodType<DisciplineItem[]> = z.array(z.union([
  z.string().transform(label => ({ label })),
  z.object({ label: z.string(), ladvPending: z.boolean().optional() }),
]))

/** Eine Person mit dem, was für sie in LADV zu tun ist: „Anmelden: 100 m, Männer“ */
export const ladvPersonPayload: z.ZodType<LadvPerson> = z.object({ name: z.string(), lines: z.array(z.string()) })

/** Angaben zum Event in jeder Event-Nachricht, meist gefüllt von `buildEventPayload`. */
export const eventPayload = z.object({
  eventName: z.string(),
  /** Fehlt in Aufträgen von vor Mai 2026. */
  eventType: z.enum(EVENT_TYPES).default('competition'),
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

/** Die Angaben für `EmailEvent` und den Knopf, gleich in allen Vorlagen zu einem Event. */
export function emailEventProps(payload: z.output<typeof eventPayload>) {
  return {
    eventName: payload.eventName,
    eventDate: payload.eventDate,
    eventStart: payload.eventStart,
    eventLocation: payload.eventLocation,
    eventAddress: payload.eventAddress,
    eventMapsUrl: payload.eventMapsUrl,
    eventLink: payload.eventLink,
  }
}

/** Event-Name für Pushes, beim mehrtägigen mit Zeitraum: „Trainingslager (1.–5. Mai 2026)“. */
export function eventNameWithPeriod({ eventName, eventPeriod }: { eventName: string, eventPeriod?: string }): string {
  return `${eventName}${eventPeriodSuffix(eventPeriod)}`
}

/** Wie `eventNameWithPeriod`, für die Mitte eines Satzes: „Trainingslager“ in Anführungszeichen, danach der Zeitraum. */
export function quotedEventName({ eventName, eventPeriod }: { eventName: string, eventPeriod?: string }): string {
  return `„${eventName}“${eventPeriodSuffix(eventPeriod)}`
}

/** Tag oder Zeitraum und Ort als Text eines Pushs: „Fr, 1. Mai 2026 · Stadion“. Leer, wenn beides fehlt. */
export function eventDateAndPlace({ eventDate, eventLocation }: { eventDate?: string, eventLocation?: string }): string {
  return [eventDate, eventLocation].filter(Boolean).join(' · ')
}
