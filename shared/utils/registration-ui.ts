import type { EventType, RegistrationStatus } from './registration'
import { eventTypeCapabilities, getValidInitialStatuses } from './event-types/capabilities'

export type BadgeColor = 'success' | 'error' | 'warning' | 'neutral' | 'info' | 'primary' | 'secondary'

/** Anzeige-Label des aktuellen Status (Badge, Übersicht) */
export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  registered: 'Angemeldet',
  canceled: 'Abgemeldet',
  maybe: 'Vielleicht',
  yes: 'Ja',
  no: 'Nein',
}

/** Label des Buttons, der in diesen Status führt */
export const REGISTRATION_ACTION_LABELS: Record<RegistrationStatus, string> = {
  registered: 'Anmelden',
  canceled: 'Abmelden',
  maybe: 'Vielleicht',
  yes: 'Ja',
  no: 'Nein',
}

const POSITIVE = 'bg-(--status-positive-bg) text-(--status-positive)'
const TENTATIVE = 'bg-(--status-tentative-bg) text-(--status-tentative)'
const NEGATIVE = 'bg-(--status-negative-bg) text-(--status-negative)'

/** Text- und Flächenfarbe je Status; Tokens in `main.css` */
export const REGISTRATION_STATUS_CLASSES: Record<RegistrationStatus, string> = {
  registered: POSITIVE,
  yes: POSITIVE,
  maybe: TENTATIVE,
  canceled: NEGATIVE,
  no: NEGATIVE,
}

/** Status in der Reihenfolge der Anzeige; der erste heißt „kommt“. */
export function getDisplayedStatuses(eventType: EventType): [RegistrationStatus, ...RegistrationStatus[]] {
  const answers = getValidInitialStatuses(eventType)
  return eventTypeCapabilities[eventType].hasLadvStandManagement ? [...answers, 'canceled'] : answers
}
