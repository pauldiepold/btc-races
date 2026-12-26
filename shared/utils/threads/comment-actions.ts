import { canDeleteComment, canEditComment, canPinComment, type CommentThread, type ThreadActor } from './thread-rules'

/**
 * Aktionsliste eines Kommentars (Aktions-Sheet bzw. Dropdown). Die Rechte kommen aus
 * `thread-rules.ts`, dieselben setzt der Server durch.
 */

export type CommentActionKind = 'reply' | 'pin' | 'unpin' | 'edit' | 'copy' | 'reactions' | 'delete'

export type CommentAction = { kind: CommentActionKind, hint?: string }

export type CommentActionsInput = {
  actor: ThreadActor
  /** `null`, solange der Thread nicht geladen ist. */
  thread: CommentThread | null
  comment: { userId: number | null, deletedAt: Date | string | null, pinnedAt: Date | string | null }
  /** Ist im Thread schon ein (nicht gelöschter) Kommentar angeheftet? */
  hasPinned: boolean
  /** Hat schon jemand auf den Kommentar reagiert? */
  hasReactions: boolean
}

export function buildCommentActions({ actor, thread, comment, hasPinned, hasReactions }: CommentActionsInput): CommentAction[] {
  if (comment.deletedAt !== null) return []

  const actions: CommentAction[] = []

  if (thread && thread.deletedAt === null) actions.push({ kind: 'reply' })
  if (thread && canPinComment(actor, thread, comment)) {
    if (comment.pinnedAt !== null) {
      actions.push({ kind: 'unpin' })
    }
    else if (hasPinned) {
      actions.push({ kind: 'pin', hint: 'ersetzt den bisherigen' })
    }
    else {
      actions.push({ kind: 'pin' })
    }
  }
  if (thread && canEditComment(actor, thread, comment)) actions.push({ kind: 'edit' })
  actions.push({ kind: 'copy' })
  if (hasReactions) actions.push({ kind: 'reactions' })
  if (canDeleteComment(actor, comment)) actions.push({ kind: 'delete' })

  return actions
}

export const COMMENT_ACTION_ENTRIES: Record<CommentActionKind, { label: string, icon: string }> = {
  reply: { label: 'Antworten', icon: 'i-ph-arrow-bend-up-left' },
  pin: { label: 'Anheften', icon: 'i-ph-push-pin' },
  unpin: { label: 'Lösen', icon: 'i-ph-push-pin-slash' },
  edit: { label: 'Bearbeiten', icon: 'i-ph-pencil-simple' },
  copy: { label: 'Text kopieren', icon: 'i-ph-copy' },
  reactions: { label: 'Reaktionen ansehen', icon: 'i-ph-smiley' },
  delete: { label: 'Löschen', icon: 'i-ph-trash' },
}

export type CommentActionMenuItem = {
  kind: CommentActionKind
  label: string
  icon: string
  /** Klasse fürs Icon (Anheften/Lösen in Primary). */
  iconClass?: string
  color?: 'error'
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
      hint: a.hint,
    }
  })
}

/** Aktionen, die der Elternteil direkt ausführt (Löschen läuft über `delete`). */
export type CommentSelectKind = Exclude<CommentActionKind, 'delete'>
