import type { ThreadActor } from './actor'
import { ThreadError } from './errors'
import {
  clearPinnedComments,
  findCommentById,
  findPinnedCommentId,
  softDeleteComment,
  type AppDb,
} from './persistence'
import { canDeleteComment } from '~~/shared/utils/threads/thread-rules'

export type DeleteCommentInput = {
  commentId: number
}

export type DeleteCommentDeps = {
  db: AppDb
}

/**
 * Soft-Delete eines Kommentars. Body bleibt in der DB — den Tombstone
 * „Kommentar gelöscht" rendert das UI. Hebt `lastActivityAt` NICHT.
 * War er der angeheftete, werden übrige aus dem Altbestand gelöst, damit kein alter nachrückt.
 */
export async function deleteComment(
  input: DeleteCommentInput,
  actor: ThreadActor,
  deps: DeleteCommentDeps,
): Promise<void> {
  const comment = await findCommentById(deps.db, input.commentId)
  if (!comment) throw new ThreadError('comment_not_found')

  if (!canDeleteComment(actor, comment)) {
    throw new ThreadError('forbidden')
  }

  if (await findPinnedCommentId(deps.db, comment.threadId) === comment.id) {
    await clearPinnedComments(deps.db, comment.threadId, comment.id)
  }
  await softDeleteComment(deps.db, input.commentId, new Date())
}
