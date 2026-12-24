import type { ThreadActor } from './actor'
import { ThreadError } from './errors'
import { dispatchNewCommentNotification } from './notifier'
import { findCommentById, findThreadById, insertComment, touchThreadActivity, type AppDb } from './persistence'

/** Maximale Kommentar-Länge (Zeichen, getrimmt) — serverseitiger Schutz. */
const MAX_COMMENT_LENGTH = 5000

export type CreateCommentInput = {
  threadId: number
  body: string
  /** Kommentar, auf den sich die Antwort bezieht. */
  replyToId?: number
}

export type CreateCommentDeps = {
  db: AppDb
}

export type CreateCommentResult = {
  id: number
}

/**
 * Hängt einen Kommentar an einen Thread an und hebt dessen `lastActivityAt`
 * auf die Kommentar-Zeit — der Thread wandert dadurch in der Raum-Liste nach oben.
 */
export async function createComment(
  input: CreateCommentInput,
  actor: ThreadActor,
  deps: CreateCommentDeps,
): Promise<CreateCommentResult> {
  if (input.body.trim().length > MAX_COMMENT_LENGTH) {
    throw new ThreadError('comment_too_long')
  }

  const thread = await findThreadById(deps.db, input.threadId)
  if (!thread) throw new ThreadError('thread_not_found')
  if (thread.deletedAt !== null) throw new ThreadError('thread_deleted')

  const quoted = input.replyToId === undefined ? undefined : await findCommentById(deps.db, input.replyToId)
  // Gelöscht darf er sein: Das kann während des Tippens passieren, das Zitat zeigt es dann.
  if (input.replyToId !== undefined && quoted?.threadId !== input.threadId) throw new ThreadError('reply_target_not_found')

  const comment = await insertComment(deps.db, {
    threadId: input.threadId,
    userId: actor.userId,
    body: input.body,
    replyToId: input.replyToId,
  })

  await touchThreadActivity(deps.db, input.threadId, comment.createdAt)

  await dispatchNewCommentNotification(thread, comment, quoted, actor.userId, deps.db)

  return { id: comment.id }
}
