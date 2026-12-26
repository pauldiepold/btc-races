import type { RoomSlug } from '../../types/threads'
import { can, type Access } from '../member/permissions'
import { isAnnouncementRoom, type Room } from './rooms'

// Rechte an Beiträgen und Kommentaren, geteilt von Server und Oberfläche (`thread-menu.ts`,
// `thread-form.ts`, `comment-actions.ts`). Durchgesetzt werden sie auf dem Server.

/** Längster Kommentar in Zeichen, ohne Leerraum am Rand. */
export const COMMENT_MAX_LENGTH = 5000

/** Wer eine Thread-Operation auslöst. */
export type ThreadActor = { userId: number } & Access

/** Was die Regeln vom Thread eines Kommentars brauchen. Bei Event-Threads ist `createdBy`, wer das Event angelegt hat. */
export type CommentThread = { createdBy: number | null, deletedAt: Date | string | null }

type OwnedComment = { userId: number | null, deletedAt: Date | string | null }

type Post = { roomSlug: RoomSlug, createdBy: number | null, eventId: number | null, deletedAt: Date | string | null }

/** Darf der Aktor in diesem Raum einen Beitrag anlegen? Ankündigungen nur der Vorstand, die übrigen Räume jedes Mitglied. */
export function canCreateThread(actor: Access, room: Room): boolean {
  return !isAnnouncementRoom(room.slug) || can(actor, 'announcements.write')
}

/**
 * Darf der Aktor diesen Beitrag bearbeiten? Nur der Autor, eine Ankündigung auch der ganze Vorstand:
 * Sie spricht für den Verein. Gelöschte Beiträge und Event-Threads niemand.
 */
export function canEditThread(actor: ThreadActor, thread: Post): boolean {
  if (thread.eventId !== null) return false
  if (thread.deletedAt !== null) return false
  if (thread.createdBy === actor.userId) return true
  return isAnnouncementRoom(thread.roomSlug) && can(actor, 'announcements.write')
}

/**
 * Darf der Aktor diesen Beitrag (soft-)löschen? Nur Beiträge (`eventId === null`),
 * nicht bereits gelöscht, Autor oder `threads.moderate`.
 */
export function canDeleteThread(actor: ThreadActor, thread: Post): boolean {
  if (thread.eventId !== null) return false
  if (thread.deletedAt !== null) return false
  return thread.createdBy === actor.userId || can(actor, 'threads.moderate')
}

/**
 * Darf der Aktor diesen Kommentar bearbeiten? Nur der Autor: Der Vorstand löscht fremde Kommentare,
 * legt aber niemandem Worte in den Mund. Nicht, wenn Kommentar oder Thread gelöscht ist.
 */
export function canEditComment(actor: ThreadActor, thread: CommentThread, comment: OwnedComment): boolean {
  if (thread.deletedAt !== null || comment.deletedAt !== null) return false
  return comment.userId === actor.userId
}

/** Darf der Aktor diesen Kommentar (soft-)löschen? Autor oder `threads.moderate`, auch in einem gelöschten Thread. */
export function canDeleteComment(actor: ThreadActor, comment: OwnedComment): boolean {
  if (comment.deletedAt !== null) return false
  return comment.userId === actor.userId || can(actor, 'threads.moderate')
}

/** Darf der Aktor diesen Kommentar anheften und lösen? `comments.pin` oder Thread-Autor, nicht bei Gelöschtem. */
export function canPinComment(actor: ThreadActor, thread: CommentThread, comment: Pick<OwnedComment, 'deletedAt'>): boolean {
  if (thread.deletedAt !== null || comment.deletedAt !== null) return false
  return thread.createdBy === actor.userId || can(actor, 'comments.pin')
}
