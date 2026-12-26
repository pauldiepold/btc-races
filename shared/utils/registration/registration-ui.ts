import type { RegistrationDisciplinePair } from '../../types/db'
import { getLadvLineState, getLadvRemovals } from '../ladv/ladv-diff'
import { ladvAgeClassLabel } from '../ladv/ladv-labels'
import type { EventType, RegistrationStatus } from './registration'
import { eventTypeCapabilities, getValidInitialStatuses } from '../event/event-types/capabilities'

/** Anzeige-Label des aktuellen Status (Badge, Übersicht) */
export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  registered: 'Angemeldet',
  canceled: 'Abgemeldet',
  maybe: 'Vielleicht',
  yes: 'Ja',
  no: 'Nein',
}

/** Status in Listen, ohne die Frage dazu: „Dabei“ statt „Ja“. */
export const REGISTRATION_LIST_LABELS: Record<RegistrationStatus, string> = {
  ...REGISTRATION_STATUS_LABELS,
  yes: 'Dabei',
  no: 'Nicht dabei',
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

/** Der Status, der als Zusage zählt: „Ja“ oder „Angemeldet“. */
export function getComingStatus(eventType: EventType): RegistrationStatus {
  return getDisplayedStatuses(eventType)[0]
}

/**
 * Coach-Ansicht: was für eine Disziplin bei LADV zu tun oder schon erledigt ist; `null`, wenn
 * nichts zu sagen ist. Ohne Altersklasse ist die Disziplin nicht gewählt.
 */
export function ladvLineHint(
  { discipline, ageClass }: { discipline: string, ageClass: string | null },
  wanted: RegistrationDisciplinePair[],
  ladv: RegistrationDisciplinePair[] | null,
): { label: string, icon: string, class: string } | null {
  if (ageClass === null) {
    return getLadvRemovals(wanted, ladv).some(d => d.discipline === discipline)
      ? { label: 'In LADV abmelden', icon: 'i-ph-x-circle-fill', class: 'text-(--status-negative)' }
      : null
  }
  const state = getLadvLineState({ discipline, ageClass }, ladv)
  switch (state.type) {
    case 'ok':
      return { label: 'In LADV gemeldet', icon: 'i-ph-check-circle-fill', class: 'text-(--status-positive)' }
    case 'update':
      return {
        label: `Altersklasse in LADV ändern (war: ${ladvAgeClassLabel(state.previousAgeClass)})`,
        icon: 'i-ph-warning-circle-fill',
        class: 'text-(--status-tentative)',
      }
    default:
      return { label: 'In LADV anmelden', icon: 'i-ph-plus-circle-fill', class: 'text-(--status-tentative)' }
  }
}
