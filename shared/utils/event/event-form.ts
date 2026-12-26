import type { EventDetail, RegistrationDetail } from '../../types/events'
import { isDayPast, isEventPast } from './deadlines'
import { diffEventCoreFields, toEventCoreSnapshot } from './diff-event-core-fields'
import { isLastDayAfterFirst, moveFirstDay, type EventDayInputs } from './event-days'
import { durationBetween, endFromDuration, type EventTimes } from './event-times'
import { eventTypeCapabilities } from './event-types/capabilities'
import { firstQueryValue, type QueryValue } from '../filter-query'
import { NOTIFIED_STATUSES, type EventCategory, type EventType } from '../registration/registration'

/** Typen, die man von Hand anlegt. */
export type ManualEventType = Extract<EventType, 'competition' | 'training' | 'social'>

/**
 * Eingaben im Event-Formular. Leere Felder sind '', nicht gewählte Möglichkeiten `null`. Mit
 * `multiDay` sind die Uhrzeiten leer, sonst der letzte Tag.
 */
export interface EventFormValues extends EventDayInputs, EventTimes {
  name: string
  multiDay: boolean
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
  | 'type' | 'name' | 'date' | 'endDate' | 'startTime' | 'duration' | 'location' | 'description' | 'registrationDeadline'
  | 'announcementLink' | 'raceType' | 'championshipType' | 'priority' | 'cancelledAt'
>

export function emptyEventForm(): EventFormValues {
  return {
    name: '',
    date: '',
    multiDay: false,
    endDate: '',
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
  return withOneSchedule({
    name: event.name,
    date: event.date?.slice(0, 10) ?? '',
    multiDay: !!event.endDate,
    endDate: event.endDate ?? '',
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
  })
}

/** Uhrzeiten oder letzter Tag, nie beides: Was zur anderen Seite von `multiDay` gehört, entfällt, ebenso ein Ende ohne Start. */
function withOneSchedule(values: EventFormValues): EventFormValues {
  if (values.multiDay) return { ...values, startTime: '', endTime: '' }
  return { ...values, endDate: '', endTime: values.startTime && values.endTime }
}

/** Eigene Uhrzeiten oder ein eigener letzter Tag, die das Umschalten ausgeblendet hat. */
export type HiddenInput = Partial<Pick<EventFormValues, 'startTime' | 'endTime' | 'endDate'>>

/**
 * Schaltet zwischen Uhrzeiten und letztem Tag um. Wer versehentlich umschaltet, bekommt mit `hidden`
 * vom letzten Mal die eigenen Eingaben zurück. Alles andere kommt vom gespeicherten Stand `saved`,
 * sonst machte das Umschalten rückgängig, was andere inzwischen geändert haben.
 */
export function switchMultiDay(
  values: EventFormValues,
  multiDay: boolean,
  saved: EventFormValues,
  hidden: HiddenInput = {},
): { values: EventFormValues, hidden: HiddenInput } {
  const { date } = values
  const { startTime, endTime, endDate } = withChanges(saved, { ...hidden, date, multiDay })
  return {
    values: { ...values, multiDay, startTime, endTime, endDate: isLastDayAfterFirst(date, endDate) ? endDate : '' },
    hidden: values.multiDay ? ownLastDay(values, saved) : ownTimes(values, saved),
  }
}

function ownTimes({ startTime, endTime }: EventFormValues, saved: EventFormValues): HiddenInput {
  if (startTime !== saved.startTime) return { startTime, endTime }
  return endTime !== saved.endTime ? { endTime } : {}
}

/** Ein letzter Tag, der nur mit dem ersten mitgewandert ist, zählt nicht als eigener. */
function ownLastDay({ date, endDate }: EventFormValues, saved: EventFormValues): HiddenInput {
  return endDate !== moveFirstDay(saved, date).endDate ? { endDate } : {}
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
  const { name, startTime, endTime, announcementLink } = values
  if (!name.trim()) return 'Name fehlt'
  const dayProblem = daysProblem(values, now, saved)
  if (dayProblem) return dayProblem
  // „HH:MM“ lässt sich als Text vergleichen.
  if (startTime && endTime && endTime < startTime) return 'Ende liegt vor dem Start'
  const hasNewLink = hasOwnLink(type) && announcementLink.trim() && announcementLink !== saved?.announcementLink
  if (hasNewLink && !completeLink(announcementLink)) return 'Link stimmt nicht'
  return null
}

/** Letzter Tag, beim eintägigen Event der einzige. */
const lastDay = ({ date, endDate }: EventDayInputs) => endDate || date

function daysProblem(values: EventFormValues, now: Date, saved?: EventFormValues): string | null {
  const { date, endDate, multiDay } = values
  const firstDay = multiDay ? 'Erster Tag' : 'Datum'
  if (!date && (multiDay || date !== saved?.date)) return `${firstDay} fehlt`
  if (date !== saved?.date && isDayPast(date, now)) return `${firstDay} liegt zurück`
  if (multiDay && !endDate) return 'Letzter Tag fehlt'
  if (multiDay && !isLastDayAfterFirst(date, endDate)) return 'Letzter Tag liegt zu früh'
  // Auch wer von einem laufenden Event nur den ersten Tag übrig lässt, legt es in die Vergangenheit.
  const isMoved = !!saved && lastDay(values) !== lastDay(saved)
  return isMoved && isDayPast(lastDay(values), now) ? `${multiDay ? 'Letzter Tag' : 'Datum'} liegt zurück` : null
}

/** Bei LADV-Events kommt der Link aus der Ausschreibung. */
export function hasOwnLink(type: EventType): boolean {
  return eventTypeCapabilities[type].source !== 'ladv'
}

/** Der Meldeschluss liegt nach dem Wettkampf. Darauf weist das Formular nur hin. */
export function isDeadlineAfterEvent({ registrationDeadline, ...days }: EventFormValues): boolean {
  return !!lastDay(days) && registrationDeadline > lastDay(days)
}

/** Angaben für den Server. Leeres als `null`, sonst nur, was der Typ kennt und die Person setzen darf. */
function eventFields(values: EventFormValues, type: EventType, { canSetPriority }: { canSetPriority: boolean }) {
  return {
    name: values.name.trim(),
    date: values.date || null,
    endDate: values.endDate || null,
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
 * überschriebe das Formular, was andere oder der LADV-Sync inzwischen geändert haben.
 */
export function eventPatch(values: EventFormValues, event: EditableEvent, options: { canSetPriority: boolean }): EventFormPatch {
  const saved = eventFormValues(event)
  const before = {
    ...eventFields(saved, event.type, options),
    // Eine Dauer, die das Formular nicht zeigen kann, geht erst mit einer neuen Uhrzeit oder einem letzten Tag verloren.
    ...(!isSameSchedule(values, saved) && { duration: event.duration }),
  }
  const after = eventFields(values, event.type, options)
  const changed = Object.entries(after).filter(([field, value]) => value !== before[field as keyof typeof before])
  const patch: EventFormPatch = Object.fromEntries(changed)
  if (!patch.duration || 'startTime' in patch) return patch
  const { duration: _, ...others } = patch
  return { ...others, endTime: values.endTime }
}

function isSameSchedule(a: EventFormValues, b: EventFormValues): boolean {
  return a.multiDay === b.multiDay && a.startTime === b.startTime && a.endTime === b.endTime
}

/**
 * Legt eigene Änderungen auf den gespeicherten Stand. Ein eigener erster Tag ohne letzten verschiebt
 * den gespeicherten letzten um gleich viele Tage.
 */
export function withChanges(saved: EventFormValues, changes: Partial<EventFormValues>): EventFormValues {
  return withOneSchedule({ ...saved, ...moveFirstDay(saved, changes.date ?? saved.date), ...changes })
}

/**
 * Formular, nachdem das Event neu geladen ist: Die eigenen Änderungen gegenüber `before` bleiben,
 * alles andere folgt dem neuen Stand `after`. Ein eigener Start behält das Ende, das dabeistand,
 * ein eigener erster Tag den letzten. Ein eigenes Ende allein folgt dem neuen Start, ohne Start
 * entfällt es. Ob das Event mehrtägig ist, entscheidet, wer es umgeschaltet hat: Eigene Uhrzeiten
 * oder ein eigener letzter Tag, die dazu nicht mehr passen, entfallen.
 */
export function followEvent(values: EventFormValues, before: EventFormValues, after: EventFormValues): EventFormValues {
  const changed = Object.entries(values).filter(([field, value]) => value !== before[field as keyof EventFormValues])
  return withChanges(after, {
    ...Object.fromEntries(changed),
    ...(values.startTime !== before.startTime && { endTime: values.endTime }),
    ...(values.multiDay && values.date !== before.date && { endDate: values.endDate }),
  })
}

/** Wie viele andere Angemeldete das Speichern benachrichtigt. 0, wenn der Server nichts verschickt: `notifyEventChanged` und `notify` entscheiden getrennt, immer alle ändern. */
export function notifiedCount(
  values: EventFormValues,
  event: EditableEvent & { registrations: Pick<RegistrationDetail, 'status' | 'userId'>[] },
  editorId: number | undefined,
  now: Date,
): number {
  // Dieselbe Entscheidung trifft der Server in `notifyEventChanged`.
  if (event.cancelledAt || isEventPast({ date: values.date, endDate: values.endDate || null }, now)) return 0
  if (!diffEventCoreFields(toEventCoreSnapshot(event), toEventCoreSnapshot(values)).length) return 0
  return event.registrations.filter(({ status, userId }) => NOTIFIED_STATUSES.includes(status) && userId !== editorId).length
}

export function notifiedLabel(count: number): string {
  return count === 1 ? '1 Angemeldeter wird benachrichtigt.' : `${count} Angemeldete werden benachrichtigt.`
}
