/** Minimal-Form, die Cursor- und Merge-Logik benötigen — Date oder JSON-String. */
type CommentLike = { id: number, createdAt: Date | string, updatedAt: Date | string }

/**
 * Führt frisch gepollte Kommentare in die vorhandene Liste ein: ersetzt per `id`
 * bereits vorhandene (Edit/Soft-Delete/Pin propagiert in den View), hängt neue an
 * und sortiert nach `createdAt` aufsteigend (Chat-Reihenfolge — Edits/Pins
 * verschieben einen Kommentar nicht). Ein älterer Stand ersetzt keinen neueren: Eine
 * langsame Antwort kann nach einer jüngeren ankommen.
 */
export function mergeComments<T extends CommentLike>(existing: T[], incoming: T[]): T[] {
  const byId = new Map(existing.map(c => [c.id, c]))
  for (const c of incoming) {
    const known = byId.get(c.id)
    // Gleich alt zählt als neuer, `updatedAt` ist nur auf die Sekunde genau.
    if (!known || new Date(c.updatedAt) >= new Date(known.updatedAt)) byId.set(c.id, c)
  }
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
}

/**
 * Spätestes `updatedAt` der Kommentare — Basis für den `since`-Parameter beim
 * Delta-Polling. `updatedAt` („Row zuletzt berührt") fängt neue *und* geänderte
 * Kommentare in einem Delta ein. `undefined` bei leerer Liste (kein Cursor →
 * Vollabruf).
 */
export function commentCursor(comments: CommentLike[]): Date | undefined {
  let latest: Date | undefined
  for (const c of comments) {
    const at = new Date(c.updatedAt)
    if (!latest || at > latest) latest = at
  }
  return latest
}

/**
 * Ist zwischen zwei Ständen ein Kommentar von jemand anderem dazugekommen? Änderungen an
 * bekannten Kommentaren zählen nicht, und eigene auch nicht: Sie führen ohnehin ans Ende.
 */
export function hasNewComment(
  before: { id: number }[],
  after: { id: number, userId: number | null, deletedAt: Date | string | null }[],
  ownUserId: number | null,
): boolean {
  const known = new Set(before.map(c => c.id))
  return after.some(c => !known.has(c.id) && !c.deletedAt && (c.userId === null || c.userId !== ownUserId))
}
