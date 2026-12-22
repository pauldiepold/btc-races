import { classifyPath, EVENT_COMMENTS_SEGMENT } from './route-class'

/** Label des Event-Verweises in Beitrags-Liste und Startseiten-Block. */
export const EVENT_THREAD_LABEL = 'Kommentare zum Event'

/** Ein Event-Thread ist kein eigener Beitrag, sondern ein Verweis auf die Kommentare eines Events. */
export function isEventThread(thread: { event: unknown | null }): boolean {
  return thread.event !== null
}

/** Kommentar-Seite eines Events (ADR 0008). `eventId` ist die Sqid aus der URL. */
export function eventCommentsPath(eventId: string): string {
  return `/${eventId}/${EVENT_COMMENTS_SEGMENT}`
}

/** Ältere E-Mails und Pushes verlinken `/:id#kommentare`: der heutige Pfad, bei anderen Links `null`. */
export function legacyEventCommentsPath({ pathname, hash }: { pathname: string, hash: string }): string | null {
  if (hash !== '#kommentare' || classifyPath(pathname).kind !== 'event-detail') return null
  return eventCommentsPath(pathname.replaceAll('/', ''))
}

/** Ziel-Pfad eines Threads: Event-Threads → Kommentar-Seite des Events, Beiträge → Detailseite. */
export function threadPath(thread: { id: number, event: { id: string } | null }): string {
  return thread.event
    ? eventCommentsPath(thread.event.id)
    : `/beitraege/${thread.id}`
}
