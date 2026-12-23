import { isEventPast } from './deadlines'
import { durationBetween, type EventTimes } from './event-times'
import { eventTypeCapabilities } from './event-types/capabilities'
import { firstQueryValue, type QueryValue } from './filter-query'
import type { EventCategory, EventType } from './registration'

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

/** Typ aus `type` in der Adresse. Fehlt er oder ist er unbekannt, gilt Training. */
export function eventFormType(value: QueryValue): ManualEventType {
  const type = firstQueryValue(value)
  return type === 'competition' || type === 'social' ? type : 'training'
}

interface EventFormTexts {
  createTitle: string
  createLabel: string
  createdTitle: string
  namePlaceholder: string
  locationPlaceholder: string
  linkLabel: string
}

const TEXTS: Record<EventCategory, EventFormTexts> = {
  training: {
    createTitle: 'Neues Training',
    createLabel: 'Training erstellen',
    createdTitle: 'Training erstellt',
    namePlaceholder: 'z. B. Bahntraining',
    locationPlaceholder: 'z. B. Stadion am Park',
    linkLabel: 'Link',
  },
  competition: {
    createTitle: 'Neuer Wettkampf',
    createLabel: 'Wettkampf erstellen',
    createdTitle: 'Wettkampf erstellt',
    namePlaceholder: 'z. B. Berlin-Marathon',
    locationPlaceholder: 'z. B. Stadion am Park',
    linkLabel: 'Ausschreibung',
  },
  social: {
    createTitle: 'Neues Social-Event',
    createLabel: 'Social-Event erstellen',
    createdTitle: 'Social-Event erstellt',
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

/** Hauptbutton: Er sagt, was noch fehlt, der erste zutreffende Fall gilt. */
export function eventFormAction(values: EventFormValues, type: EventType, now: Date): { label: string, disabled: boolean } {
  const problem = formProblem(values, now)
  return problem ? { label: problem, disabled: true } : { label: eventFormTexts(type).createLabel, disabled: false }
}

function formProblem({ name, date, startTime, endTime, announcementLink }: EventFormValues, now: Date): string | null {
  if (!name.trim()) return 'Name fehlt'
  if (!date) return 'Datum fehlt'
  if (isEventPast(date, now)) return 'Datum liegt zurück'
  // „HH:MM“ lässt sich als Text vergleichen.
  if (startTime && endTime && endTime < startTime) return 'Ende liegt vor dem Start'
  if (announcementLink.trim() && !completeLink(announcementLink)) return 'Link stimmt nicht'
  return null
}

/** Der Meldeschluss liegt nach dem Wettkampf. Darauf weist das Formular nur hin. */
export function isDeadlineAfterEvent({ date, registrationDeadline }: EventFormValues): boolean {
  return !!date && !!registrationDeadline && registrationDeadline > date
}

/** Was beim Anlegen an den Server geht. Leeres als `null`, Wettkampf-Angaben nur, wenn der Typ sie kennt. */
export function createEventBody(values: EventFormValues, type: ManualEventType, { canSetPriority }: { canSetPriority: boolean }) {
  const { hasCompetitionMetadata } = eventTypeCapabilities[type]
  return {
    type,
    name: values.name.trim(),
    date: values.date,
    startTime: values.startTime || null,
    duration: durationBetween(values.startTime, values.endTime),
    location: values.location.trim() || null,
    description: values.description.trim() || null,
    announcementLink: completeLink(values.announcementLink),
    ...(hasCompetitionMetadata && {
      registrationDeadline: values.registrationDeadline || null,
      raceType: values.raceType,
      championshipType: values.championshipType,
      ...(canSetPriority && { priority: values.priority }),
    }),
  }
}
