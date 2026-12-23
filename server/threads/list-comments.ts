import type { Comment } from '~~/shared/types/threads'
import { findPinnedCommentId, listCommentRows, type AppDb, type CommentRow } from './persistence'

export type ListCommentsInput = {
  threadId: number
  /** Nur Kommentare, die nach diesem Zeitpunkt erstellt wurden (Delta-Polling). */
  since?: Date
}

export type ListCommentsDeps = {
  db: AppDb
}

/**
 * Liefert die Kommentare eines Threads in Chat-Reihenfolge (älteste zuerst).
 * Mit `since` nur die seither hinzugekommenen — für späteres Delta-Polling.
 *
 * Soft-gelöschte Kommentare werden als Tombstone mit leerem Body ausgeliefert —
 * der Originaltext verlässt nie den Server, „gelöscht" ist endgültig. Die DB-Row
 * behält den Body (Audit/Historie), nur das Lesemodell redigiert ihn. Von einem gelöschten
 * Beitrag kommen gar keine Kommentare mehr.
 *
 * Höchstens ein Kommentar kommt als angeheftet zurück: Bei weiteren Pins aus dem
 * Altbestand werden `pinnedAt`/`pinnedBy` ausgeblendet. Das ist die eine Stelle,
 * an der „angeheftet" fürs Lesen abgeleitet wird.
 */
export async function listComments(
  input: ListCommentsInput,
  deps: ListCommentsDeps,
): Promise<Comment[]> {
  const rows = await listCommentRows(deps.db, input.threadId, input.since)
  const pinnedId = rows.some(row => row.pinnedAt !== null)
    ? await findPinnedCommentId(deps.db, input.threadId)
    : null

  return rows.map(row => redact(row, pinnedId))
}

function redact(row: CommentRow, pinnedId: number | null): Comment {
  const comment = row.id === pinnedId ? row : { ...row, pinnedAt: null, pinnedBy: null }
  return row.deletedAt !== null ? { ...comment, body: '' } : comment
}
