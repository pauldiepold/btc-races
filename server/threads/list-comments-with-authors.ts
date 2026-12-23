import type { CommentWithAuthor } from '~~/shared/types/threads'
import { authorAvatarUrl, authorName } from './author'
import { listComments, type ListCommentsDeps, type ListCommentsInput } from './list-comments'
import { listCommentAuthors } from './persistence'

/**
 * Wie `listComments`, aber mit aufgelösten Autor-Daten (Anzeigename, Avatar-URL,
 * Admin-Flag). Gilt identisch für das `since`-Delta.
 */
export async function listCommentsWithAuthors(
  input: ListCommentsInput,
  deps: ListCommentsDeps,
): Promise<CommentWithAuthor[]> {
  const comments = await listComments(input, deps)

  const authors = comments.length ? await listCommentAuthors(deps.db, input.threadId) : []
  const byId = new Map(authors.map(a => [a.id, a]))

  return comments.map((c) => {
    const author = c.userId !== null ? byId.get(c.userId) : undefined
    return {
      ...c,
      authorName: author ? authorName(author) : null,
      authorAvatarUrl: author ? authorAvatarUrl(author) : null,
      authorIsAdmin: author?.role === 'admin' || author?.role === 'superuser',
    }
  })
}
