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
