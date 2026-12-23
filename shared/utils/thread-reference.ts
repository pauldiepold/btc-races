import { classifyPath, EDIT_THREAD_SEGMENT, EVENT_COMMENTS_SEGMENT } from './route-class'

/** Ein Event-Thread ist kein eigener Beitrag, sondern ein Verweis auf die Kommentare eines Events. */
export function isEventThread(thread: { event: unknown | null }): boolean {
  return thread.event !== null
}

/** Kommentar-Seite eines Events (ADR 0008). `eventId` ist die Sqid aus der URL. */
export function eventCommentsPath(eventId: string): string {
  return `/${eventId}/${EVENT_COMMENTS_SEGMENT}`
}

/** Öffnet einen Beitrag beim neuesten Kommentar statt am Anfang (`/beitraege/12#neueste`). */
export const NEWEST_COMMENT_HASH = '#neueste'

/** Ältere E-Mails und Pushes verlinken `/:id#kommentare`: der heutige Pfad, bei anderen Links `null`. */
export function legacyEventCommentsPath({ pathname, hash }: { pathname: string, hash: string }): string | null {
  if (hash !== '#kommentare' || classifyPath(pathname).kind !== 'event-detail') return null
  return eventCommentsPath(pathname.replaceAll('/', ''))
}

/** Ziel-Pfad eines Threads: Event-Threads → Kommentar-Seite des Events, Beiträge → Detailseite. */
export function threadPath(thread: { id: number | string, event: { id: string } | null }): string {
  return thread.event
    ? eventCommentsPath(thread.event.id)
    : `/beitraege/${thread.id}`
}

/** Seite zum Bearbeiten eines Beitrags. */
export function editThreadPath(id: number | string): string {
  return `${threadPath({ id, event: null })}/${EDIT_THREAD_SEGMENT}`
}
