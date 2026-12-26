import type { RegistrationDisciplinePair } from '../../types/db'
import type { EventType, RegistrationStatus } from './registration'
import { collectWishFilterOptions, filterRegistrationsByWish } from './registration-discipline-filter'
import { getDisplayedStatuses, REGISTRATION_STATUS_LABELS } from './registration-ui'

/** Die eigene Anmeldung zuerst, sonst bleibt die Reihenfolge. */
export function ownFirst<T extends { userId: number }>(registrations: readonly T[], ownUserId: number | null): T[] {
  return [
    ...registrations.filter(r => r.userId === ownUserId),
    ...registrations.filter(r => r.userId !== ownUserId),
  ]
}

/**
 * Was das Anmeldungen-Sheet zeigt. Reiter und Filter kommen als Wunsch herein und gültig
 * zurück: Die Anmeldungen können sich ändern, während das Sheet offen ist. Ein Filter,
 * dessen Wert oder Auswahl dabei verschwindet, wirkt nicht mehr.
 */
export function registrationListView<
  T extends { userId: number, status: RegistrationStatus, wishDisciplines: RegistrationDisciplinePair[] },
>({ eventType, registrations, ownUserId, status, discipline, ageClass }: {
  eventType: EventType
  registrations: readonly T[]
  ownUserId: number | null
  /** Gewählter Reiter; `null` für den ersten, in dem jemand steht. */
  status: RegistrationStatus | null
  discipline?: string
  ageClass?: string
}) {
  const statuses = getDisplayedStatuses(eventType)
  const inStatus = (wanted: RegistrationStatus) => registrations.filter(r => r.status === wanted)

  const activeStatus = status ?? statuses.find(s => inStatus(s).length) ?? statuses[0]
  const people = ownFirst(inStatus(activeStatus), ownUserId)

  const options = collectWishFilterOptions(people)
  // Ein Filter lohnt erst ab zwei verschiedenen Werten.
  const filters = {
    disciplines: options.disciplines.length > 1 ? options.disciplines : [],
    ageClasses: options.ageClasses.length > 1 ? options.ageClasses : [],
  }
  const active = {
    discipline: filters.disciplines.find(d => d === discipline),
    ageClass: filters.ageClasses.find(a => a === ageClass),
  }

  return {
    tabs: statuses.map(s => ({ status: s, label: REGISTRATION_STATUS_LABELS[s], count: inStatus(s).length })),
    status: activeStatus,
    filters,
    ...active,
    visible: filterRegistrationsByWish(people, active),
  }
}
