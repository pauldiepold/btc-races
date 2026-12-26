import { commentAuthorLabel } from './comment-preview'
import { markdownToLine } from '../markdown'

export type QuotableComment = {
  id: number
  userId: number | null
  authorName: string | null
  body: string
  deletedAt: Date | string | null
}

export type CommentQuote = {
  commentId: number
  /** „Du“, Name oder „Unbekannt“; `null` bei gelöschten Kommentaren. */
  author: string | null
  /** Eine Zeile ohne Markdown. */
  text: string
  deleted: boolean
}

/** Was ein Zitat von einem Kommentar zeigt, immer nach dessen aktuellem Stand. */
export function quoteComment(comment: QuotableComment, ownUserId: number | null): CommentQuote {
  if (comment.deletedAt !== null) {
    return { commentId: comment.id, author: null, text: 'Kommentar gelöscht', deleted: true }
  }
  return {
    commentId: comment.id,
    author: commentAuthorLabel(comment.userId, comment.authorName, ownUserId),
    text: markdownToLine(comment.body),
    deleted: false,
  }
}
