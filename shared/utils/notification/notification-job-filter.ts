import type { NotificationJobStateFilter, StoredNotificationType } from '../../types/notifications'
import { compactQuery, firstQueryValue, type QueryValue } from '../filter-query'
import { STORED_NOTIFICATION_TYPE_LABELS } from './notification-job-list'

/** Filter der Seite „Versand“, je Filter ein Wert, beide gelten zusammen. Gefiltert wird auf dem Server. */
export interface NotificationJobFilter {
  state: NotificationJobStateFilter | null
  type: StoredNotificationType | null
}

export const emptyNotificationJobFilter: Readonly<NotificationJobFilter> = { state: null, type: null }

export type NotificationJobFilterKey = keyof NotificationJobFilter

interface FilterOption<T> {
  value: T
  /** Wert in der Adresse */
  name: string
  label: string
}

/** Schnellfilter, im Sheet derselbe Filter. */
export const NOTIFICATION_JOB_STATES: readonly FilterOption<NotificationJobStateFilter>[] = [
  { value: 'waiting', name: 'wartet', label: 'Wartet' },
  { value: 'failed', name: 'fehlgeschlagen', label: 'Fehlgeschlagen' },
]

const TYPE_NAMES: Readonly<Record<StoredNotificationType, string>> = {
  new_competition: 'neuer-wettkampf',
  new_training: 'neues-training',
  new_social: 'neues-social',
  weekly_overview: 'wochenuebersicht',
  event_changed: 'event-geaendert',
  event_canceled: 'event-abgesagt',
  event_uncanceled: 'event-findet-statt',
  thread_announcement: 'ankuendigung',
  thread_new_comment: 'neuer-kommentar',
  admin_registered_member: 'anmeldung-durch-admin',
  admin_changed_member_registration: 'aenderung-durch-admin',
  ladv_registered: 'ladv-gemeldet',
  ladv_canceled: 'ladv-abgemeldet',
  reminder_event: 'erinnerung',
  reminder_deadline_athlete: 'meldeschluss-mitglieder',
  daily_ladv_todos: 'taegliche-ladv-todos',
  urgent_ladv_todo: 'eiliges-ladv-todo',
  // Entfallen
  registration_confirmation: 'anmeldebestaetigung',
  new_event: 'neues-event',
  reminder_deadline_admin: 'meldeschluss-admins',
  admin_late_registration: 'spaete-anmeldung',
  athlete_changed_after_ladv: 'disziplinen-geaendert',
  athlete_canceled_after_ladv: 'abmeldung-nach-ladv',
}

/** Alle Filter mit ihren Werten, in der Reihenfolge des Sheets. `param` ist der Query-Parameter. */
export const NOTIFICATION_JOB_FILTERS: readonly {
  key: NotificationJobFilterKey
  title: string
  param: string
  options: readonly FilterOption<NotificationJobStateFilter | StoredNotificationType>[]
}[] = [
  { key: 'state', title: 'Stand', param: 'stand', options: NOTIFICATION_JOB_STATES },
  { key: 'type', title: 'Art', param: 'art', options: (Object.keys(STORED_NOTIFICATION_TYPE_LABELS) as StoredNotificationType[])
    .map(type => ({ value: type, name: TYPE_NAMES[type], label: STORED_NOTIFICATION_TYPE_LABELS[type] })) },
]

/** Tipp auf einen Wert: setzt ihn, auf den gesetzten hebt er den Filter auf. */
export function toggleNotificationJobFilter<K extends NotificationJobFilterKey>(
  filter: NotificationJobFilter,
  key: K,
  value: NonNullable<NotificationJobFilter[K]>,
): NotificationJobFilter {
  return { ...filter, [key]: filter[key] === value ? null : value }
}

/** Gesetzte Filter mit Text, in der Reihenfolge des Sheets. */
export function activeNotificationJobFilters(filter: NotificationJobFilter): { key: NotificationJobFilterKey, label: string }[] {
  return NOTIFICATION_JOB_FILTERS.flatMap(({ key, options }) => {
    const active = options.find(({ value }) => value === filter[key])
    return active ? [{ key, label: active.label }] : []
  })
}

/** Filter aus den Query-Parametern der Adresse. Unbekanntes entfällt. */
export function parseNotificationJobFilter(query: Record<string, QueryValue>): NotificationJobFilter {
  return Object.fromEntries(NOTIFICATION_JOB_FILTERS.map(({ key, param, options }) =>
    [key, options.find(({ name }) => name === firstQueryValue(query[param]))?.value ?? null],
  )) as unknown as NotificationJobFilter
}

/** Query-Parameter, nur für das, was gesetzt ist. Gegenstück zu `parseNotificationJobFilter`. */
export function notificationJobFilterQuery(filter: NotificationJobFilter): Record<string, string> {
  return compactQuery(Object.fromEntries(NOTIFICATION_JOB_FILTERS.map(({ key, param, options }) =>
    [param, options.find(({ value }) => value === filter[key])?.name],
  )))
}
