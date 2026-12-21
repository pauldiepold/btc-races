import { inArray } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import type { CommentWithAuthor } from '~~/shared/types/threads'
import { listComments, type ListCommentsDeps, type ListCommentsInput } from './list-comments'

/** „Vorname N." — abgeleiteter Anzeigename, analog zur Event-Detailseite. */
function displayName(user: { firstName: string | null, lastName: string | null }): string | null {
  return [user.firstName, user.lastName ? `${user.lastName[0]}.` : null]
    .filter(Boolean)
    .join(' ') || null
}

/**
 * Wie `listComments`, aber mit aufgelösten Autor-Daten (Anzeigename, Avatar-URL,
 * Admin-Flag). Gilt identisch für das `since`-Delta.
 */
export async function listCommentsWithAuthors(
  input: ListCommentsInput,
  deps: ListCommentsDeps,
): Promise<CommentWithAuthor[]> {
  const comments = await listComments(input, deps)

  const authorIds = [...new Set(
    comments.map(c => c.userId).filter((x): x is number => x !== null),
  )]
  const authors = authorIds.length
    ? await deps.db.query.users.findMany({
        where: inArray(schema.users.id, authorIds),
        columns: { id: true, firstName: true, lastName: true, role: true, avatarSmall: true },
      })
    : []
  const byId = new Map(authors.map(a => [a.id, a]))

  return comments.map((c) => {
    const author = c.userId !== null ? byId.get(c.userId) : undefined
    return {
      ...c,
      authorName: author ? displayName(author) : null,
      authorAvatarUrl: author?.avatarSmall ? `/api/avatar/${author.id}` : null,
      authorIsAdmin: author?.role === 'admin' || author?.role === 'superuser',
    }
  })
}
