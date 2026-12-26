import type { LadvPreview } from '../../types/ladv'
import { isDayPast } from '../event/deadlines'
import { parseLadvLink } from './ladv'

/** Meldeweg eines Wettkampfs aus LADV, zugleich sein Event-Typ. */
export type LadvEventType = 'ladv' | 'ladv_external'

/** Ergebnis der Vorschau zu einem Link. */
export type LadvLookup
  = | { status: 'loaded', preview: LadvPreview }
    | { status: 'not_found' }
    | { status: 'unreachable' }

export const LADV_ERRORS = {
  invalidLink: 'Das ist kein Link zu einer Ausschreibung. Er beginnt mit ladv.de/ausschreibung/detail/.',
  notFound: 'Diese Ausschreibung gibt es in LADV nicht.',
  unreachable: 'LADV ist gerade nicht erreichbar.',
}

export interface LadvImportInput {
  link: string
  /** `null`, solange die Vorschau zum Link noch lädt. */
  lookup: LadvLookup | null
  eventType: LadvEventType | null
}

export interface LadvImportState {
  /** Beschriftung des Hauptbuttons. Sie sagt, was noch fehlt. */
  label: string
  /** Was der Hauptbutton tut, `null` gesperrt. */
  action: 'create' | 'open' | 'retry' | null
  /** Fehler unter dem Link */
  error: string | null
  /** Fragt „Wie wird gemeldet?“ */
  asksEventType: boolean
  /** Zeile „Mitglieder werden benachrichtigt.“ */
  notifies: boolean
}

/** Zustand des Imports, der erste zutreffende Fall gilt. */
export function ladvImportState({ link, lookup, eventType }: LadvImportInput, now: Date): LadvImportState {
  const base = { action: null, error: null, asksEventType: false, notifies: true }

  if (!link.trim()) return { ...base, label: 'Link fehlt' }
  if (parseLadvLink(link) === null) return { ...base, label: 'Link stimmt nicht', error: LADV_ERRORS.invalidLink }
  if (!lookup) return { ...base, label: 'Ausschreibung lädt …' }
  if (lookup.status === 'not_found') return { ...base, label: 'Link stimmt nicht', error: LADV_ERRORS.notFound }
  if (lookup.status === 'unreachable') {
    return { ...base, label: 'Erneut versuchen', action: 'retry', error: LADV_ERRORS.unreachable, notifies: false }
  }

  const { existingEventId, isCancelled, date } = lookup.preview
  if (existingEventId) return { ...base, label: 'Zum Wettkampf', action: 'open', notifies: false }
  if (isCancelled) return { ...base, label: 'In LADV abgesagt', notifies: false }
  if (isDayPast(date, now)) return { ...base, label: 'Wettkampf ist vorbei', notifies: false }
  if (!eventType) return { ...base, label: 'Meldeweg fehlt', asksEventType: true }
  return { ...base, label: 'Wettkampf erstellen', action: 'create', asksEventType: true }
}
