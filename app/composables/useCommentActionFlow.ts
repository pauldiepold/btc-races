import type { CommentActionKind } from '~~/shared/utils/threads/comment-actions'

/** Bearbeiten, Löschen: Die Blase wird ersetzt. Reaktionen: Das nächste Sheet hat den Fokus. Antworten: das Eingabefeld. */
const MOVES_FOCUS = new Set<CommentActionKind>(['reply', 'edit', 'reactions', 'delete'])

// Gemeinsamer Ablauf von Sheet und Dropdown der Kommentar-Aktionen:
// Lösch-Bestätigung und Fokus-Rückgabe an die Blase.
export function useCommentActionFlow(anchor: () => HTMLElement | null) {
  const confirming = ref(false)
  let skipFocusReturn = false

  /** Nach diesen Aktionen geht der Fokus woandershin als zurück an die Blase. */
  function skipFocusReturnAfter(kind: CommentActionKind) {
    if (MOVES_FOCUS.has(kind)) skipFocusReturn = true
  }

  function reset() {
    confirming.value = false
    skipFocusReturn = false
  }

  function returnFocus() {
    if (skipFocusReturn) {
      skipFocusReturn = false
      return
    }
    const el = anchor()
    // Nach Löschen/Edit ist die Blase evtl. durch Tombstone/Editor ersetzt.
    if (el?.isConnected) el.focus({ preventScroll: true })
  }

  return { confirming, skipFocusReturnAfter, reset, returnFocus }
}
