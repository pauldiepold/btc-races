// Gemeinsamer Ablauf von Sheet und Dropdown der Kommentar-Aktionen:
// Lösch-Bestätigung und Fokus-Rückgabe an die Blase.
export function useCommentActionFlow(anchor: () => HTMLElement | null) {
  const confirming = ref(false)
  let skipFocusReturn = false

  /** Fokus nicht zurückgeben (Bearbeiten, Löschen: Blase wird ersetzt; Reaktionen: das nächste Sheet hat ihn; Antworten: das Eingabefeld). */
  function skipNextFocusReturn() {
    skipFocusReturn = true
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

  return { confirming, skipNextFocusReturn, reset, returnFocus }
}
