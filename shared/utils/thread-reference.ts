import { withEventCommentsAnchor } from './thread-anchors'

/** Label des Event-Verweises in Beitrags-Liste und Startseiten-Block. */
export const EVENT_THREAD_LABEL = 'Kommentare zum Event'

/** Ein Event-Thread ist kein eigener Beitrag, sondern ein Verweis auf die Kommentare eines Events. */
export function isEventThread(thread: { event: unknown | null }): boolean {
  return thread.event !== null
}

/** Ziel-Pfad eines Threads in Listen: Event-Threads → Event-Seite mit Kommentar-Anker, Beiträge → Detailseite. */
export function threadPath(thread: { id: number, event: { id: string } | null }): string {
  return thread.event
    ? withEventCommentsAnchor(`/${thread.event.id}`)
    : `/beitraege/${thread.id}`
}
