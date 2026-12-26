import { classifyPath, EDIT_THREAD_SEGMENT, EVENT_COMMENTS_SEGMENT } from '../route-class'

/** Kommentar-Seite eines Events (ADR 0008). `eventId` ist die Sqid aus der URL. */
export function eventCommentsPath(eventId: string): string {
  return `/${eventId}/${EVENT_COMMENTS_SEGMENT}`
}

/** Öffnet einen Beitrag beim neuesten Kommentar statt am Anfang (`/beitraege/12#neueste`). */
export const NEWEST_COMMENT_HASH = '#neueste'

/**
 * Wo ein Beitrag beim Öffnen steht. `returning`: mit Zurück wieder hier. `saved`: gerade bearbeitet,
 * dann zählt der neue Text. `previous` ist die Stelle, an der man ihn verlassen hat.
 */
export function postStart({ hash, returning, saved }: { hash: string, returning: boolean, saved: boolean }): 'beginning' | 'end' | 'previous' {
  if (saved) return 'beginning'
  if (returning) return 'previous'
  return hash === NEWEST_COMMENT_HASH ? 'end' : 'beginning'
}

/** Ältere E-Mails und Pushes verlinken `/:id#kommentare`: der heutige Pfad, bei anderen Links `null`. */
export function legacyEventCommentsPath({ pathname, hash }: { pathname: string, hash: string }): string | null {
  if (hash !== '#kommentare' || classifyPath(pathname).kind !== 'event-detail') return null
  return eventCommentsPath(pathname.replaceAll('/', ''))
}

/** Detailseite eines Beitrags. */
export function postPath(id: number | string): string {
  return `/beitraege/${id}`
}

/** Ziel-Pfad eines Threads: Event-Threads → Kommentar-Seite des Events, Beiträge → Detailseite. */
export function threadPath(thread: { id: number | string, event: { id: string } | null }): string {
  return thread.event
    ? eventCommentsPath(thread.event.id)
    : postPath(thread.id)
}

/** Seite zum Bearbeiten eines Beitrags. */
export function editThreadPath(id: number | string): string {
  return `${postPath(id)}/${EDIT_THREAD_SEGMENT}`
}
