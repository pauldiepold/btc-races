type PreviewComment = {
  userId: number | null
  authorName: string | null
  pinnedAt: Date | string | null
  deletedAt: Date | string | null
}

/** Gelöschte Kommentare stehen noch im Strom, zählen aber nicht mit. */
const isVisible = (comment: Pick<PreviewComment, 'deletedAt'>) => !comment.deletedAt

export function countComments(comments: readonly Pick<PreviewComment, 'deletedAt'>[]): number {
  return comments.filter(isVisible).length
}

/**
 * Vorschau „Kommentare“ der Event-Seite: angehefteter und neuester Kommentar, dazu die
 * Anzahl. Ist der neueste zugleich der angeheftete, steht er
 * nur einmal da. `comments` aufsteigend, älteste zuerst.
 */
export function commentPreview<T extends PreviewComment>({ comments, ownUserId }: {
  comments: readonly T[]
  ownUserId: number | null
}): { pinned: T | null, latest: { comment: T, author: string } | null, count: number } {
  const pinned = comments.find(c => isVisible(c) && c.pinnedAt) ?? null
  const newest = comments.findLast(isVisible) ?? null

  return {
    pinned,
    latest: newest && newest !== pinned ? { comment: newest, author: commentAuthorLabel(newest.userId, newest.authorName, ownUserId) } : null,
    count: countComments(comments),
  }
}

/** Autor vor einer Vorschau: „Du“, der Name in der Form des Aufrufers oder „Unbekannt“. */
export function commentAuthorLabel(userId: number | null, name: string | null, ownUserId: number | null): string {
  if (userId !== null && userId === ownUserId) return 'Du'
  return name ?? 'Unbekannt'
}
