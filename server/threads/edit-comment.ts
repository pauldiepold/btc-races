import type { ThreadActor } from './actor'
import { ThreadError } from './errors'
import { findCommentById, findThreadById, updateCommentBody, type AppDb } from './persistence'
import { canEditComment, COMMENT_MAX_LENGTH } from '~~/shared/utils/threads/thread-rules'

export type EditCommentInput = {
  commentId: number
  body: string
}

export type EditCommentDeps = {
  db: AppDb
}

/**
 * Editiert den Body eines Kommentars. Nur der Autor; nicht bei soft-gelöschtem
 * Kommentar oder soft-gelöschtem Thread.
 * `updatedAt` zieht Drizzle automatisch nach (`(bearbeitet)`-Label im UI).
 * Hebt `lastActivityAt` des Threads NICHT.
 */
export async function editComment(
  input: EditCommentInput,
  actor: ThreadActor,
  deps: EditCommentDeps,
): Promise<void> {
  const comment = await findCommentById(deps.db, input.commentId)
  if (!comment) throw new ThreadError('comment_not_found')

  const thread = await findThreadById(deps.db, comment.threadId)
  if (!thread) throw new ThreadError('thread_not_found')
  if (thread.deletedAt !== null) throw new ThreadError('thread_deleted')

  if (!canEditComment(actor, thread, comment)) {
    throw new ThreadError('forbidden')
  }

  if (input.body.trim().length > COMMENT_MAX_LENGTH) {
    throw new ThreadError('comment_too_long')
  }

  await updateCommentBody(deps.db, input.commentId, input.body)
}
