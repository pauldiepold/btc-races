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

export const COMMENT_ACTION_ENTRIES: Record<CommentActionKind, { label: string, icon: string }> = {
  pin: { label: 'Anheften', icon: 'i-ph-push-pin' },
  unpin: { label: 'Lösen', icon: 'i-ph-push-pin-slash' },
  edit: { label: 'Bearbeiten', icon: 'i-ph-pencil-simple' },
  copy: { label: 'Text kopieren', icon: 'i-ph-copy' },
  delete: { label: 'Löschen', icon: 'i-ph-trash' },
}

export type CommentActionMenuItem = {
  kind: CommentActionKind
  label: string
  icon: string
  /** Klasse fürs Icon (Anheften/Lösen in Primary). */
  iconClass?: string
  color?: 'error'
  disabled: boolean
  hint?: string
}

/** Darstellungsdaten der Aktionsliste, geteilt von Sheet und Dropdown. */
export function commentActionMenuItems(actions: CommentAction[]): CommentActionMenuItem[] {
  return actions.map((a) => {
    const entry = COMMENT_ACTION_ENTRIES[a.kind]
    return {
      kind: a.kind,
      ...entry,
      iconClass: a.kind === 'pin' || a.kind === 'unpin' ? 'text-primary' : undefined,
      color: a.kind === 'delete' ? 'error' : undefined,
      disabled: !!a.disabledHint,
      hint: a.disabledHint,
    }
  })
}

/** Aktionen, die der Elternteil direkt ausführt (Löschen läuft über `delete`). */
export type CommentSelectKind = Exclude<CommentActionKind, 'delete'>
