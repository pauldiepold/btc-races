/**
 * Aktionsliste eines Kommentars (Aktions-Sheet bzw. Dropdown).
 *
 * Reine Funktion; Client-Mirror zu den Server-Regeln in
 * `server/threads/rules.ts` (canEditComment, canDeleteComment, canPinComment).
 * Der Server bleibt die Autorität.
 */

export const MAX_PINNED_COMMENTS = 3

export type CommentActionKind = 'pin' | 'unpin' | 'edit' | 'copy' | 'delete'

export type CommentAction = { kind: CommentActionKind, disabledHint?: string }

export type CommentActionsInput = {
  comment: { deletedAt: Date | string | null, pinnedAt: Date | string | null }
  isOwn: boolean
  isAdmin: boolean
  isThreadAuthor: boolean
  threadDeleted: boolean
  /** Anzahl angehefteter, nicht gelöschter Kommentare des Threads. */
  pinnedCount: number
}

export function buildCommentActions(input: CommentActionsInput): CommentAction[] {
  const { comment, isOwn, isAdmin, isThreadAuthor, threadDeleted, pinnedCount } = input
  if (comment.deletedAt !== null) return []

  const actions: CommentAction[] = []

  if ((isAdmin || isThreadAuthor) && !threadDeleted) {
    if (comment.pinnedAt !== null) {
      actions.push({ kind: 'unpin' })
    }
    else if (pinnedCount >= MAX_PINNED_COMMENTS) {
      actions.push({ kind: 'pin', disabledHint: `max. ${MAX_PINNED_COMMENTS} angeheftet` })
    }
    else {
      actions.push({ kind: 'pin' })
    }
  }
  if (isOwn) actions.push({ kind: 'edit' })
  actions.push({ kind: 'copy' })
  if (isOwn || isAdmin) actions.push({ kind: 'delete' })

  return actions
}
