import type { RoomSlug } from '../../types/threads'
import { can, type Access } from '../member/permissions'
import { isAnnouncementRoom, type Room } from './rooms'

// Rechte an Beiträgen, geteilt von Server (`server/threads/rules.ts`) und Oberfläche
// (`thread-menu.ts`, `thread-form.ts`). Durchgesetzt werden sie auf dem Server.

/** Wer eine Thread-Operation auslöst. */
export type ThreadActor = { userId: number } & Access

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
