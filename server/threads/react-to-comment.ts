import { toReactionEmoji } from '~~/shared/utils/reaction-emojis'
import type { ThreadActor } from './actor'
import { ThreadError } from './errors'
import { deleteReaction, findCommentById, findThreadById, insertReaction, type AppDb } from './persistence'

export type ReactionInput = {
  commentId: number
  emoji: string
}

export type ReactionDeps = {
  db: AppDb
}

/**
 * Setzt eine Reaktion des Mitglieds. Jedes darf reagieren, auch auf eigene Kommentare. Gibt es
 * sie schon, ändert sich nichts. Benachrichtigt niemanden und hebt `lastActivityAt` nicht.
 */
export async function addReaction(input: ReactionInput, actor: ThreadActor, deps: ReactionDeps): Promise<void> {
  const emoji = await checkReaction(input, deps)
  await insertReaction(deps.db, { commentId: input.commentId, userId: actor.userId, emoji })
}

/** Entfernt die eigene Reaktion mit diesem Emoji. Gibt es sie nicht, ändert sich nichts. */
export async function removeReaction(input: ReactionInput, actor: ThreadActor, deps: ReactionDeps): Promise<void> {
  const emoji = await checkReaction(input, deps)
  await deleteReaction(deps.db, { commentId: input.commentId, userId: actor.userId, emoji })
}

/** Prüft Emoji, Kommentar und Thread. Liefert das Emoji in einheitlicher Schreibweise. */
async function checkReaction({ commentId, emoji: input }: ReactionInput, { db }: ReactionDeps): Promise<string> {
  const emoji = toReactionEmoji(input)
  if (!emoji) throw new ThreadError('emoji_not_allowed')

  const comment = await findCommentById(db, commentId)
  if (!comment) throw new ThreadError('comment_not_found')

  const thread = await findThreadById(db, comment.threadId)
  if (!thread) throw new ThreadError('thread_not_found')
  if (thread.deletedAt !== null) throw new ThreadError('thread_deleted')
  if (comment.deletedAt !== null) throw new ThreadError('comment_deleted')

  return emoji
}
