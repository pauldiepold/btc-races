import type { EventDetail, RegistrationDetail } from '../types/events'
import { isEventPast } from './deadlines'
import { diffEventCoreFields, toEventCoreSnapshot } from './diff-event-core-fields'
import { durationBetween, endFromDuration, type EventTimes } from './event-times'
import { eventTypeCapabilities } from './event-types/capabilities'
import { firstQueryValue, type QueryValue } from './filter-query'
import { NOTIFIED_STATUSES, type EventCategory, type EventType } from './registration'

/** Typen, die man von Hand anlegt. */
export type ManualEventType = Extract<EventType, 'competition' | 'training' | 'social'>

/** Eingaben im Event-Formular. Leere Felder sind '', nicht gewählte Möglichkeiten `null`. */
export interface EventFormValues extends EventTimes {
  name: string
  date: string
  location: string
  registrationDeadline: string
  raceType: 'track' | 'road' | 'trail' | null
  championshipType: 'bbm' | 'ndm' | 'dm' | null
  priority: 'A' | 'B' | 'C' | null
  description: string
  announcementLink: string
}

/** Was das Formular vom gespeicherten Event braucht. */
export type EditableEvent = Pick<
  EventDetail,
  | 'type' | 'name' | 'date' | 'startTime' | 'duration' | 'location' | 'description' | 'registrationDeadline'
  | 'announcementLink' | 'raceType' | 'championshipType' | 'priority' | 'cancelledAt'
>

export function emptyEventForm(): EventFormValues {
  return {
    name: '',
    date: '',
    startTime: '',
    endTime: '',
    location: '',
    registrationDeadline: '',
    raceType: null,
    championshipType: null,
    priority: null,
    description: '',
    announcementLink: '',
  }
}

/**
 * Formular zum gespeicherten Event. Eine Dauer, die nicht auf den Tag passt oder keinen Start hat,
 * zeigt es nicht: Das Ende ist dann leer.
 */
export function eventFormValues(event: EditableEvent): EventFormValues {
  return {
    name: event.name,
    date: event.date?.slice(0, 10) ?? '',
    startTime: event.startTime ?? '',
    endTime: endFromDuration(event.startTime, event.duration) ?? '',
    location: event.location ?? '',
    registrationDeadline: event.registrationDeadline?.slice(0, 10) ?? '',
    raceType: event.raceType,
    // „Keine“ steht in der Datenbank mal als `null`, mal als 'none'.
    championshipType: event.championshipType === 'none' ? null : event.championshipType,
    priority: event.priority,
    description: event.description ?? '',
    announcementLink: event.announcementLink ?? '',
  }
}

/** Typ aus `type` in der Adresse. Fehlt er oder ist er unbekannt, gilt Training. */
export function eventFormType(value: QueryValue): ManualEventType {
  const type = firstQueryValue(value)
  return type === 'competition' || type === 'social' ? type : 'training'
}

interface EventFormTexts {
  createTitle: string
  createLabel: string
  createdTitle: string
  editTitle: string
  namePlaceholder: string
  locationPlaceholder: string
  linkLabel: string
}

const TEXTS: Record<EventCategory, EventFormTexts> = {
  training: {
    createTitle: 'Neues Training',
    createLabel: 'Training erstellen',
    createdTitle: 'Training erstellt',
    editTitle: 'Training bearbeiten',
    namePlaceholder: 'z. B. Bahntraining',
    locationPlaceholder: 'z. B. Stadion am Park',
    linkLabel: 'Link',
  },
  competition: {
    createTitle: 'Neuer Wettkampf',
    createLabel: 'Wettkampf erstellen',
    createdTitle: 'Wettkampf erstellt',
    editTitle: 'Wettkampf bearbeiten',
    namePlaceholder: 'z. B. Berlin-Marathon',
    locationPlaceholder: 'z. B. Stadion am Park',
    linkLabel: 'Ausschreibung',
  },
  social: {
    createTitle: 'Neues Social-Event',
    createLabel: 'Social-Event erstellen',
    createdTitle: 'Social-Event erstellt',
    editTitle: 'Social-Event bearbeiten',
    namePlaceholder: 'z. B. Sommerfest',
    locationPlaceholder: 'z. B. Vereinsheim',
    linkLabel: 'Link',
  },
}

/** Titel und Beschriftungen je Art. */
export function eventFormTexts(type: EventType): EventFormTexts {
  return TEXTS[eventTypeCapabilities[type].category]
}

/** Adresse einer Webseite, ohne `https://` am Anfang ergänzt. `null`, wenn es keine ist. */
export function completeLink(link: string): string | null {
  const text = link.trim()
  const address = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`
  try {
    const { protocol, hostname, username } = new URL(address)
    const isWebsite = /^https?:$/.test(protocol) && /[^.]\.[^.]/.test(hostname) && !username
    return isWebsite ? address : null
  }
  catch {
    return null
  }
}

/** Seite zum Bearbeiten eines Events. */
export function editEventPath(eventId: string): string {
  return `/events/${eventId}/bearbeiten`
}

/** Gespeicherter Stand beim Bearbeiten. */
export interface EventEdit {
  event: EditableEvent
  canSetPriority: boolean
}

/** Hauptbutton: Er sagt, was noch fehlt, der erste zutreffende Fall gilt. `edit` nur beim Bearbeiten. */
export function eventFormAction(
  values: EventFormValues,
  type: EventType,
  now: Date,
  edit?: EventEdit,
): { label: string, disabled: boolean } {
  const problem = formProblem(values, type, now, edit && eventFormValues(edit.event))
  if (problem) return { label: problem, disabled: true }
  if (!edit) return { label: eventFormTexts(type).createLabel, disabled: false }
  return { label: 'Änderungen speichern', disabled: Object.keys(eventPatch(values, edit.event, edit)).length === 0 }
}

/** Was schon so gespeichert ist, darf bleiben: ein vergangenes oder fehlendes Datum, ein alter Link. */
function formProblem(values: EventFormValues, type: EventType, now: Date, saved?: EventFormValues): string | null {
  const { name, date, startTime, endTime, announcementLink } = values
  if (!name.trim()) return 'Name fehlt'
  if (date !== saved?.date) {
    if (!date) return 'Datum fehlt'
    if (isEventPast(date, now)) return 'Datum liegt zurück'
  }
  // „HH:MM“ lässt sich als Text vergleichen.
  if (startTime && endTime && endTime < startTime) return 'Ende liegt vor dem Start'
  const hasNewLink = hasOwnLink(type) && announcementLink.trim() && announcementLink !== saved?.announcementLink
  if (hasNewLink && !completeLink(announcementLink)) return 'Link stimmt nicht'
  return null
}

/** Bei LADV-Events kommt der Link aus der Ausschreibung. */
export function hasOwnLink(type: EventType): boolean {
  return eventTypeCapabilities[type].source !== 'ladv'
}

/** Der Meldeschluss liegt nach dem Wettkampf. Darauf weist das Formular nur hin. */
export function isDeadlineAfterEvent({ date, registrationDeadline }: EventFormValues): boolean {
  return !!date && !!registrationDeadline && registrationDeadline > date
}

/** Angaben für den Server. Leeres als `null`, sonst nur, was der Typ kennt und die Person setzen darf. */
function eventFields(values: EventFormValues, type: EventType, { canSetPriority }: { canSetPriority: boolean }) {
  return {
    name: values.name.trim(),
    date: values.date || null,
    startTime: values.startTime || null,
    duration: durationBetween(values.startTime, values.endTime),
    location: values.location.trim() || null,
    description: values.description.trim() || null,
    ...(hasOwnLink(type) && {
      announcementLink: completeLink(values.announcementLink) ?? (values.announcementLink.trim() || null),
    }),
    ...(eventTypeCapabilities[type].hasCompetitionMetadata && {
      registrationDeadline: values.registrationDeadline || null,
      raceType: values.raceType,
      championshipType: values.championshipType,
      ...(canSetPriority && { priority: values.priority }),
    }),
  }
}

/** Was beim Anlegen an den Server geht. */
export function createEventBody(values: EventFormValues, type: ManualEventType, options: { canSetPriority: boolean }) {
  return { type, ...eventFields(values, type, options) }
}

/** Ein neues Ende ohne neuen Start geht als Uhrzeit hinaus: Die Dauer rechnet der Server vom aktuellen Start aus. */
export type EventFormPatch = Partial<ReturnType<typeof eventFields>> & { endTime?: string }

/**
 * Was sich gegenüber dem gespeicherten Event geändert hat. Nur das geht an den Server, sonst
 * überschriebe das Formular, was andere oder der LADV-Abgleich inzwischen geändert haben.
 */
export function eventPatch(values: EventFormValues, event: EditableEvent, options: { canSetPriority: boolean }): EventFormPatch {
  const saved = eventFormValues(event)
  const before = {
    ...eventFields(saved, event.type, options),
    // Eine Dauer, die das Formular nicht zeigen kann, geht erst mit einer neuen Uhrzeit verloren.
    ...(!isSameTimes(values, saved) && { duration: event.duration }),
  }
  const after = eventFields(values, event.type, options)
  const changed = Object.entries(after).filter(([field, value]) => value !== before[field as keyof typeof before])
  const patch: EventFormPatch = Object.fromEntries(changed)
  if (!patch.duration || 'startTime' in patch) return patch
  const { duration: _, ...others } = patch
  return { ...others, endTime: values.endTime }
}

function isSameTimes(a: EventTimes, b: EventTimes): boolean {
  return a.startTime === b.startTime && a.endTime === b.endTime
}

/**
 * Formular, nachdem das Event neu geladen ist: Die eigenen Änderungen gegenüber `before` bleiben,
 * alles andere folgt dem neuen Stand `after`. Ein eigener Start behält das Ende, das dabeistand.
 * Ein eigenes Ende allein folgt dem neuen Start, ohne Start entfällt es.
 */
export function followEvent(values: EventFormValues, before: EventFormValues, after: EventFormValues): EventFormValues {
  const changed = Object.entries(values).filter(([field, value]) => value !== before[field as keyof EventFormValues])
  const followed: EventFormValues = { ...after, ...Object.fromEntries(changed) }
  if (values.startTime !== before.startTime) return { ...followed, endTime: values.endTime }
  return { ...followed, endTime: followed.startTime && followed.endTime }
}

/** Wie viele Angemeldete das Speichern benachrichtigt. 0, wenn der Server nichts verschickt. */
export function notifiedCount(
  values: EventFormValues,
  event: EditableEvent & { registrations: Pick<RegistrationDetail, 'status'>[] },
  now: Date,
): number {
  if (event.cancelledAt || isEventPast(values.date, now)) return 0
  if (!diffEventCoreFields(toEventCoreSnapshot(event), toEventCoreSnapshot(values)).length) return 0
  return event.registrations.filter(({ status }) => NOTIFIED_STATUSES.includes(status)).length
}

export function notifiedLabel(count: number): string {
  return count === 1 ? '1 Angemeldeter wird benachrichtigt.' : `${count} Angemeldete werden benachrichtigt.`
}
