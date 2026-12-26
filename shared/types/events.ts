import type { Event, RegistrationDisciplinePair } from './db'
import type { EventLocationDetails } from './locations'
import type { EventLadvData, LadvWettbewerb } from './ladv'
import type { EventType, RegistrationStatus } from '../utils/registration/registration'
import type { LadvRegistrationDiffEntry } from '../utils/ladv/ladv-diff'

// Event-IDs werden in der API als Sqid-Strings zurückgegeben (enkodierter Integer)
// cancelReason wird nur in der Detail-Ansicht angezeigt, nicht in der Liste.
export type EventListItem = Omit<Event, 'ladvData' | 'id' | 'cancelReason'> & EventLocationDetails & {
  id: string
  participantCount: number
  ownRegistrationStatus: 'registered' | 'canceled' | 'maybe' | 'yes' | 'no' | null
  ownRegistrationId: number | null
  disciplines: string[]
  ageClasses: string[]
  adminTodoCount?: number
}

export type RegistrationDetail = {
  id: number
  userId: number
  firstName: string | null
  lastName: string | null
  avatarUrl: string | null
  status: 'registered' | 'canceled' | 'maybe' | 'yes' | 'no'
  notes: string | null
  createdAt: Date
  wishDisciplines: RegistrationDisciplinePair[]
  ladvDisciplines: RegistrationDisciplinePair[] | null
}

/** Zusage im Verlauf der Kommentare: wer dabei ist und seit wann. */
export type Commitment = Pick<RegistrationDetail, 'userId' | 'firstName' | 'lastName'> & { committedAt: Date }

export type EventDetail = Omit<Event, 'ladvData' | 'id'> & EventLocationDetails & {
  id: string
  ladvData: EventLadvData | null
  registrations: RegistrationDetail[]
  createdByName: string | null
}

/** Was Eventliste und Detailseite gemeinsam haben; dient der Detailseite als Startwert. */
export type EventBasics = Pick<
  EventDetail & EventListItem,
  | 'id' | 'type' | 'name' | 'date' | 'endDate' | 'startTime' | 'duration' | 'location' | 'locationAddress' | 'locationMapsUrl' | 'description'
  | 'registrationDeadline' | 'cancelledAt' | 'raceType' | 'championshipType' | 'isWrc' | 'priority'
>

export type EventPublicRegistrationCounts = Partial<Record<RegistrationStatus, number>>

export type EventPublicDetail = Omit<Event, 'ladvData' | 'createdBy' | 'id'> & EventLocationDetails & {
  id: string
  ladvData: EventLadvData | null
  registrationCounts: EventPublicRegistrationCounts
}

export type EventListPublicItem = Omit<EventListItem, 'ownRegistrationStatus' | 'ownRegistrationId' | 'createdBy'>

/**
 * Internes Event für Gäste: nur, was die Link-Vorschau zeigen darf (GLOSSARY.md). `location` fehlt, wo der
 * Ort intern bleibt. Entsteht nur in `eventLinkPreview`, erkannt wird es mit `isEventLinkPreview`.
 */
export type EventLinkPreview = Pick<Event, 'type' | 'name' | 'date' | 'endDate' | 'cancelledAt'> & {
  id: string
  location?: string | null
  registrations?: never
  registrationCounts?: never
}

/** Event, das man ansehen darf: als Mitglied oder als Gast ein öffentliches. */
export type ViewableEvent = EventDetail | EventPublicDetail
export type EventResponse = ViewableEvent | EventLinkPreview
/** Kommende oder vergangene Events, jede Liste für sich. */
export type EventListTimeRange = 'upcoming' | 'past'
/** Zeile der Eventliste, für Mitglieder oder Gäste. */
export type EventListEntry = EventListItem | EventListPublicItem
export type EventListResponse = EventListItem[] | EventListPublicItem[]

export type LadvTodo = {
  type: 'register' | 'cancel'
  eventId: string // Sqid — wird für URL-Navigation genutzt
  eventName: string
  eventDate: string | null
  registrationDeadline: string | null
  ladvId: number | null
  registrationId: number
  diff: LadvRegistrationDiffEntry[]
  wishDisciplines: RegistrationDisciplinePair[]
  userId: number
  firstName: string | null
  lastName: string | null
  avatarUrl: string | null
}

export type RegistrationCoachView = {
  id: number
  status: RegistrationStatus
  notes: string | null
  userId: number
  /** Inaktive Mitglieder bekommen keine Mitteilungen. */
  isActiveMember: boolean
  firstName: string | null
  lastName: string | null
  avatarUrl: string | null
  birthYear: number | null
  gender: 'm' | 'w' | null
  wishDisciplines: RegistrationDisciplinePair[]
  ladvDisciplines: RegistrationDisciplinePair[] | null
  event: {
    id: string
    name: string
    date: string | null
    ladvId: number | null
    wettbewerbe: LadvWettbewerb[]
  }
}

export type MyRegistration = {
  id: number
  status: RegistrationStatus
  notes: string | null
  createdAt: Date
  event: {
    id: string // Sqid — wird für URL-Navigation genutzt
    name: string
    date: string | null
    endDate: string | null
    startTime: string | null
    location: string | null
    type: EventType
    cancelledAt: Date | null
    registrationDeadline: string | null
  }
  wishDisciplines: RegistrationDisciplinePair[]
  ladvDisciplines: RegistrationDisciplinePair[] | null
}
