import { emptyEventForm, followEvent, withOneSchedule, type EventFormValues, type ManualEventType } from './event-form'
import { draftStorageKey, readStoredDraft, type DraftRules, type DraftState } from './form-draft'

/** Entwurf auf dem Gerät (Glossar). */
export interface EventDraft {
  /** Zeitpunkt der letzten Eingabe (ISO). */
  savedAt: string
  /**
   * Nur, was vom gespeicherten Event bzw. vom leeren Formular abweicht. Ein neuer Start steht immer
   * mit dem Ende da, ein neuer erster Tag mit dem letzten, wenn es einen gibt.
   */
  changes: Partial<EventFormValues>
}

/** Ablage je Mitglied, getrennt je Art eines neuen und je bearbeitetem Event. */
export function eventDraftKey(userId: number, subject: { type: ManualEventType } | { eventId: string }): string {
  return draftStorageKey('event', userId, 'type' in subject ? `new:${subject.type}` : subject.eventId)
}

const isText = (value: unknown) => typeof value === 'string'
const isDay = (value: unknown) => value === '' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value))
const isTime = (value: unknown) => value === '' || (typeof value === 'string' && /^\d{2}:\d{2}$/.test(value))
const isOneOf = (...options: unknown[]) => (value: unknown) => options.includes(value)

/** Was das Formular je Feld versteht. Ein Entwurf kann von einer anderen Fassung der App stammen. */
const FIELD_CHECKS: Record<keyof EventFormValues, (value: unknown) => boolean> = {
  name: isText,
  date: isDay,
  multiDay: isOneOf(true, false),
  endDate: isDay,
  startTime: isTime,
  endTime: isTime,
  location: isText,
  registrationDeadline: isDay,
  raceType: isOneOf('track', 'road', 'trail', null),
  championshipType: isOneOf('bbm', 'ndm', 'dm', null),
  priority: isOneOf('A', 'B', 'C', null),
  description: isText,
  announcementLink: isText,
}

const FIELDS = Object.keys(FIELD_CHECKS) as (keyof EventFormValues)[]

function pick(values: Partial<EventFormValues>, isPicked: (field: keyof EventFormValues) => boolean): Partial<EventFormValues> {
  return Object.fromEntries(FIELDS.filter(isPicked).map(field => [field, values[field]]))
}

const isTimeField = (field: keyof EventFormValues) => field === 'startTime' || field === 'endTime'
const trimmed = (value: EventFormValues[keyof EventFormValues]) => typeof value === 'string' ? value.trim() : value

/** Leerraum am Rand zählt nicht, er wird beim Speichern abgeschnitten. */
function changedValues(values: EventFormValues, saved: EventFormValues): Partial<EventFormValues> {
  const isChanged = (field: keyof EventFormValues) => trimmed(values[field]) !== trimmed(saved[field])
  return pick(values, field => isChanged(field)
    || (field === 'endTime' && isChanged('startTime'))
    || (field === 'endDate' && values.multiDay && isChanged('date')))
}

const isSame = (values: EventFormValues, saved: EventFormValues) => !Object.keys(changedValues(values, saved)).length

/** `null` ohne Entwurf und bei einem unlesbaren. Einzelne unverständliche Felder entfallen. */
function read(storage: Storage, key: string): EventDraft | null {
  const stored = readStoredDraft<EventDraft>(storage, key)
  const changes = stored?.changes
  if (!changes || typeof changes !== 'object') return null
  const isReadable = (field: keyof EventFormValues) => field in changes && FIELD_CHECKS[field](changes[field])
  const hasTimes = isReadable('endTime') && (isReadable('startTime') || !('startTime' in changes))
  const readable = pick(changes, field => isTimeField(field) ? hasTimes && field in changes : isReadable(field))
  return Object.keys(readable).length ? { savedAt: stored.savedAt, changes: readable } : null
}

function withDraftTime(values: EventFormValues, saved: EventFormValues, shownAt: string | null): DraftState<EventFormValues> {
  return { values, base: saved, shownAt: isSame(values, saved) ? null : shownAt }
}

/** Die eigenen Änderungen liegen immer auf dem aktuellen Stand, fremde an anderen Feldern bleiben ohne Warnung. */
export const eventDraftRules: DraftRules<EventFormValues, EventFormValues, EventDraft> = {
  empty: emptyEventForm,
  isSame,
  fresh: saved => ({ values: { ...saved }, base: saved, shownAt: null }),
  follow: ({ values, base, shownAt }, saved) =>
    withDraftTime(base ? followEvent(values, base, saved) : { ...saved }, saved, shownAt),
  read,
  resume: (_, { changes, savedAt }, saved) =>
    withDraftTime(withOneSchedule({ ...saved, ...changes }), saved, savedAt),
  record: (form, saved, now) => ({
    form,
    draft: isSame(form.values, saved) ? null : { savedAt: now.toISOString(), changes: changedValues(form.values, saved) },
  }),
}
