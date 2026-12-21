/** Anker-ID des Kommentarbereichs auf der Event-Detailseite (ohne `#`). */
export const EVENT_COMMENTS_ANCHOR_ID = 'kommentare'

/** Hängt den Kommentar-Anker an einen Event-Seiten-Link/-Pfad an (z. B. für Benachrichtigungen, Beitrags-Liste). */
export function withEventCommentsAnchor(eventUrl: string): string {
  return `${eventUrl.replace(/#.*$/, '')}#${EVENT_COMMENTS_ANCHOR_ID}`
}
