/**
 * Rechte an Beiträgen, geteilt von Server (`server/threads/rules.ts`) und Oberfläche
 * (`thread-menu.ts`). Durchgesetzt werden sie auf dem Server.
 */
type Actor = { kind: 'self' | 'admin', userId: number }

type Post = { createdBy: number | null, eventId: number | null, deletedAt: Date | string | null }

/**
 * Darf der Aktor diesen Beitrag (soft-)löschen? Nur Beiträge (`eventId === null`),
 * nicht bereits gelöscht, Autor oder Admin.
 */
export function canDeleteThread(actor: Actor, thread: Post): boolean {
  if (thread.eventId !== null) return false
  if (thread.deletedAt !== null) return false
  return actor.kind === 'admin' || thread.createdBy === actor.userId
}
