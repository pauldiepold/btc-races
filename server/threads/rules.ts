import type { Comment, Thread } from '~~/shared/types/threads'
import type { ThreadActor } from './actor'
import { ROOMS } from './rooms'
import { can } from '~~/shared/utils/member/permissions'
import { canCreateThread } from '~~/shared/utils/threads/thread-rules'

// Dieselben Regeln nutzt die Oberfläche.
export { canCreateThread, canDeleteThread, canEditThread } from '~~/shared/utils/threads/thread-rules'

/** Darf der Aktor in mindestens einem Raum anlegen? Steuert die „Neuer Beitrag"-Sichtbarkeit. */
export function canCreateInAnyRoom(actor: ThreadActor): boolean {
  return ROOMS.some(room => canCreateThread(actor, room))
}

/**
 * Darf der Aktor diesen Kommentar editieren? Nur der Autor — der Vorstand kann
 * fremde Kommentare löschen, aber nicht editieren (kein „Worte in den Mund
 * legen"). Ausgenommen sind soft-gelöschte Kommentare.
 */
export function canEditComment(actor: ThreadActor, comment: Comment): boolean {
  if (comment.deletedAt !== null) return false
  return comment.userId === actor.userId
}

/**
 * Darf der Aktor diesen Kommentar (soft-)löschen? Autor oder `threads.moderate`,
 * außer bereits gelöscht.
 */
export function canDeleteComment(actor: ThreadActor, comment: Comment): boolean {
  if (comment.deletedAt !== null) return false
  return comment.userId === actor.userId || can(actor, 'threads.moderate')
}

/**
 * Darf der Aktor diesen Kommentar an-/abheften? `comments.pin` oder Thread-Autor (bei
 * Event-Threads ist `thread.createdBy` der Event-Autor). Nicht bei
 * soft-gelöschten Kommentaren.
 */
export function canPinComment(
  actor: ThreadActor,
  thread: Thread,
  comment: Comment,
): boolean {
  if (comment.deletedAt !== null) return false
  if (can(actor, 'comments.pin')) return true
  return thread.createdBy !== null && thread.createdBy === actor.userId
}
