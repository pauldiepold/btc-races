import type { schema } from 'hub:db'
import type { EventType } from '../utils/registration'

/**
 * Kanonische Raum-Slugs — SSOT für den `roomSlug`-Typ. Reihenfolge wie im
 * Raum-Filter. Die vollständige Raum-Konfiguration (Titel, Anlage-Rechte, mandatory)
 * liegt in `shared/utils/rooms.ts`.
 */
export const ROOM_SLUGS = ['announcements', 'training', 'team', 'races', 'social'] as const

export type RoomSlug = typeof ROOM_SLUGS[number]

/** Eine Thread-Row aus der DB — Beitrag (`eventId` null) oder Event-Thread. */
export type Thread = typeof schema.threads.$inferSelect

/** Eine Kommentar-Row aus der DB. */
export type Comment = typeof schema.comments.$inferSelect

/** Kommentar mit aufgelösten Autor-Daten — für die Chat-Darstellung. */
export type CommentWithAuthor = Comment & {
  authorName: string | null
  authorAvatarUrl: string | null
  /** Rolle `admin` oder `superuser`. */
  authorIsAdmin: boolean
}

/**
 * In der Liste gezeigte Event-Daten eines Event-Threads. `null` bei Beiträgen.
 * Titel/Datum/Ort stammen direkt aus dem Event (Single Source of Truth).
 */
export type ThreadListEvent = {
  /** Sqid des Events (wie in `/api/events`), direkt als Route `/:id` nutzbar. */
  id: string
  name: string
  type: EventType
  date: string | null
  endDate: string | null
  location: string | null
  cancelled: boolean
}

/** Autor eines Beitrags. `name` ist die Anzeigeform „Robin T.“. */
export type ThreadAuthor = {
  name: string | null
  avatarUrl: string | null
  /** Rolle `admin` oder `superuser`. */
  isAdmin: boolean
}

/** Ein einzelner Thread. `author` ist `null` bei Event-Threads und gelöschten Mitgliedern. */
export type ThreadWithAuthor = Thread & { author: ThreadAuthor | null }

/** Neuester nicht gelöschter Kommentar eines Threads. */
export type ThreadLatestComment = {
  body: string
  createdAt: Date
  userId: number | null
  /** `null` bei gelöschten Mitgliedern. */
  authorFirstName: string | null
}

/** Eintrag der Beitrags-Liste. `lastActivityAt` ist hier abgeleitet, nicht die gespeicherte Spalte. */
export type ThreadListItem = ThreadWithAuthor & {
  /** Ohne gelöschte. */
  commentCount: number
  latestComment: ThreadLatestComment | null
  event: ThreadListEvent | null
}

/** Eigene Einstellung zu einem Thread; `null` = automatisch, je nach Beteiligung. */
export type ThreadOverrideResponse = {
  state: 'muted' | 'following' | null
}
