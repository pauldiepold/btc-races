import type { RoomSlug, ThreadListItem } from '~~/shared/types/threads'
import { encodeEventId } from '~~/server/utils/sqids'
import { authorAvatarUrl, authorName } from './author'
import { listThreadRows, type AppDb } from './persistence'

export type ListThreadsFilter = {
  roomSlug?: RoomSlug
}

export type ListThreadsDeps = {
  db: AppDb
}

/**
 * Liefert die Beiträge eines Raums (oder aller Räume), neueste Letzte Aktivität zuerst.
 * Sie wird aus den sichtbaren Kommentaren abgeleitet, nicht aus der gespeicherten Spalte:
 * Ein gelöschter Kommentar hält seinen Thread nicht oben. Gelöschte Beiträge und
 * Event-Threads ohne sichtbare Kommentare fehlen.
 */
export async function listThreads(
  filter: ListThreadsFilter,
  deps: ListThreadsDeps,
): Promise<ThreadListItem[]> {
  const rows = await listThreadRows(deps.db, filter)
  return rows.map(({ thread, author, latestComment, latestCommentAuthor, commentCount, event }) => ({
    ...thread,
    lastActivityAt: latestComment?.createdAt ?? thread.createdAt,
    // Wer ein Event angelegt hat, ist nicht Autor seiner Kommentare.
    author: author && !event ? { name: authorName(author), avatarUrl: authorAvatarUrl(author) } : null,
    latestComment: latestComment && {
      ...latestComment,
      authorFirstName: latestCommentAuthor && (latestCommentAuthor.firstName || authorName(latestCommentAuthor)),
    },
    commentCount,
    event: event && {
      // Nach außen nur die Sqid — Event-URLs sind `/:sqid`.
      id: encodeEventId(event.id),
      name: event.name,
      date: event.date,
      location: event.location,
      cancelled: event.cancelledAt !== null,
    },
  }))
}
