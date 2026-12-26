import type { ThreadActor } from './actor'
import { ThreadError } from './errors'
import {
  clearPinnedComments,
  findCommentById,
  findPinnedCommentId,
  findThreadById,
  replacePinnedComment,
  type AppDb,
} from './persistence'
import { canPinComment } from '~~/shared/utils/threads/thread-rules'

export type PinCommentInput = {
  commentId: number
}

export type PinCommentDeps = {
  db: AppDb
}

/**
 * Heftet einen Kommentar an und ersetzt damit den bisherigen des Threads. In
 * einem gelöschten Beitrag ist der Pin-Stand eingefroren (`thread_deleted`).
 * Gilt der Kommentar schon als angeheftet, bleibt sein `pinnedAt`; übrige Pins
 * aus dem Altbestand werden trotzdem gelöst.
 */
export async function pinComment(
  input: PinCommentInput,
  actor: ThreadActor,
  deps: PinCommentDeps,
): Promise<void> {
  const comment = await findCommentById(deps.db, input.commentId)
  if (!comment) throw new ThreadError('comment_not_found')

  const thread = await findThreadById(deps.db, comment.threadId)
  if (!thread) throw new ThreadError('thread_not_found')
  if (thread.deletedAt !== null) throw new ThreadError('thread_deleted')

  if (!canPinComment(actor, thread, comment)) throw new ThreadError('forbidden')

  if (await findPinnedCommentId(deps.db, comment.threadId) === comment.id) {
    await clearPinnedComments(deps.db, comment.threadId, comment.id)
    return
  }

  await replacePinnedComment(deps.db, comment.threadId, comment.id, { at: new Date(), by: actor.userId })
}

/**
 * Hebt das Anheften wieder auf. Nur Coach, Vorstand oder Thread-Autor. Löst alle Pins des
 * Threads, damit kein alter nachrückt. Über die ID eines Kommentars aus dem
 * Altbestand, der nicht mehr gilt, werden nur die nicht geltenden gelöst.
 * Bei nicht angeheftetem Kommentar passiert nichts.
 */
export async function unpinComment(
  input: PinCommentInput,
  actor: ThreadActor,
  deps: PinCommentDeps,
): Promise<void> {
  const comment = await findCommentById(deps.db, input.commentId)
  if (!comment) throw new ThreadError('comment_not_found')

  const thread = await findThreadById(deps.db, comment.threadId)
  if (!thread) throw new ThreadError('thread_not_found')
  if (thread.deletedAt !== null) throw new ThreadError('thread_deleted')

  if (comment.pinnedAt === null) return // nichts zu tun

  if (!canPinComment(actor, thread, comment)) throw new ThreadError('forbidden')

  const pinnedId = await findPinnedCommentId(deps.db, comment.threadId)
  await clearPinnedComments(deps.db, comment.threadId, pinnedId === comment.id ? null : pinnedId)
}
