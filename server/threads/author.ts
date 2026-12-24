import type { ThreadAuthor } from '~~/shared/types/threads'
import { actorKind } from '~~/shared/utils/thread-rules'
import type { AuthorRow } from './persistence'

/** „Vorname N.“, die Namensform für Autoren von Beiträgen und Kommentaren. */
export function authorName(user: Pick<AuthorRow, 'firstName' | 'lastName'>): string | null {
  return [user.firstName, user.lastName ? `${user.lastName[0]}.` : null]
    .filter(Boolean)
    .join(' ') || null
}

export function authorAvatarUrl(user: Pick<AuthorRow, 'id' | 'hasAvatar'>): string | null {
  return user.hasAvatar ? `/api/avatar/${user.id}` : null
}

export function isAdminAuthor(user: Pick<AuthorRow, 'role'>): boolean {
  return actorKind(user.role) === 'admin'
}

/** Autor eines Beitrags. `null` bei Event-Threads: Wer ein Event angelegt hat, ist nicht Autor seiner Kommentare. */
export function threadAuthor(thread: { eventId: number | null }, user: AuthorRow | null): ThreadAuthor | null {
  if (!user || thread.eventId !== null) return null
  return { name: authorName(user), avatarUrl: authorAvatarUrl(user), isAdmin: isAdminAuthor(user) }
}
