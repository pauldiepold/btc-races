import type { ThreadListItem } from '~~/shared/types/threads'
import { encodeEventId } from '~~/server/utils/sqids'
import { authorAvatarUrl, authorName } from './author'
import { listThreadRows, type AppDb } from './persistence'

export type ListThreadsDeps = {
  db: AppDb
}

/**
 * Liefert die Beiträge aller Räume, neueste Letzte Aktivität zuerst.
 * Sie wird aus den sichtbaren Kommentaren abgeleitet, nicht aus der gespeicherten Spalte:
 * Ein gelöschter Kommentar hält seinen Thread nicht oben. Gelöschte Beiträge und
 * Event-Threads ohne sichtbare Kommentare fehlen. Den Raum filtert der Browser.
 */
export async function listThreads({ db }: ListThreadsDeps): Promise<ThreadListItem[]> {
  const rows = await listThreadRows(db)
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
