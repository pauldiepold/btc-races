import type { CommentReaction, CommentWithAuthor } from '~~/shared/types/threads'
import { authorAvatarUrl, authorName, authorRoleLabel } from './author'
import { listComments, type ListCommentsDeps, type ListCommentsInput } from './list-comments'
import { listCommentAuthors, listReactionRows, type AppDb } from './persistence'

/**
 * Wie `listComments`, aber mit aufgelösten Autor-Daten (Anzeigename, Avatar-URL,
 * Rolle) und Reaktionen. Gilt identisch für das `since`-Delta.
 */
export async function listCommentsWithAuthors(
  input: ListCommentsInput,
  deps: ListCommentsDeps,
): Promise<CommentWithAuthor[]> {
  const comments = await listComments(input, deps)

  const authors = comments.length ? await listCommentAuthors(deps.db, input.threadId) : []
  const byId = new Map(authors.map(a => [a.id, a]))
  const reactions = comments.length ? await reactionsByComment(input, deps.db) : new Map<number, CommentReaction[]>()

  return comments.map((c) => {
    const author = c.userId !== null ? byId.get(c.userId) : undefined
    return {
      ...c,
      authorName: author ? authorName(author) : null,
      authorAvatarUrl: author ? authorAvatarUrl(author) : null,
      authorRoleLabel: author ? authorRoleLabel(author) : null,
      reactions: reactions.get(c.id) ?? [],
    }
  })
}

async function reactionsByComment({ threadId, since }: ListCommentsInput, db: AppDb): Promise<Map<number, CommentReaction[]>> {
  const byComment = new Map<number, CommentReaction[]>()
  for (const { commentId, userId, emoji, ...user } of await listReactionRows(db, threadId, since)) {
    const reactions = byComment.get(commentId) ?? []
    byComment.set(commentId, reactions)
    const member = { userId, name: authorName(user) }
    const reaction = reactions.find(r => r.emoji === emoji)
    if (reaction) reaction.members.push(member)
    else reactions.push({ emoji, members: [member] })
  }
  return byComment
}
