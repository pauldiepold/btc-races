import type { RoomSlug } from '../types/threads'
import { isAnnouncementRoom, type Room } from './rooms'

// Rechte an Beiträgen, geteilt von Server (`server/threads/rules.ts`) und Oberfläche
// (`thread-menu.ts`, `thread-form.ts`). Durchgesetzt werden sie auf dem Server.

export type UserRole = 'member' | 'admin' | 'superuser'

export type ActorKind = 'self' | 'admin'

/** Wer eine Thread-Operation auslöst. */
export type ThreadActor = { kind: ActorKind, userId: number }

/** Admins und Superuser handeln als `admin`. */
export function actorKind(role: UserRole | null): ActorKind {
  return role === 'admin' || role === 'superuser' ? 'admin' : 'self'
}

type Post = { roomSlug: RoomSlug, createdBy: number | null, eventId: number | null, deletedAt: Date | string | null }

/** Darf der Aktor in diesem Raum einen Beitrag anlegen? Ankündigungen nur Admins, die übrigen Räume jedes Mitglied. */
export function canCreateThread(actor: Pick<ThreadActor, 'kind'>, room: Room): boolean {
  return room.allowedCreatorRoles.includes(actor.kind)
}

/**
 * Darf der Aktor diesen Beitrag bearbeiten? Nur der Autor, eine Ankündigung auch jeder Admin:
 * Sie spricht für den Verein. Gelöschte Beiträge und Event-Threads niemand.
 */
export function canEditThread(actor: ThreadActor, thread: Post): boolean {
  if (thread.eventId !== null) return false
  if (thread.deletedAt !== null) return false
  if (thread.createdBy === actor.userId) return true
  return actor.kind === 'admin' && isAnnouncementRoom(thread.roomSlug)
}

/**
 * Darf der Aktor diesen Beitrag (soft-)löschen? Nur Beiträge (`eventId === null`),
 * nicht bereits gelöscht, Autor oder Admin.
 */
export function canDeleteThread(actor: ThreadActor, thread: Post): boolean {
  if (thread.eventId !== null) return false
  if (thread.deletedAt !== null) return false
  return actor.kind === 'admin' || thread.createdBy === actor.userId
}
