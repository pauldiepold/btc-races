export type ReactionChange = {
  commentId: number
  emoji: string
  /** Setzen oder entfernen. */
  active: boolean
}

/**
 * Schickt eigene Reaktionen an den Server. Je Kommentar und Emoji läuft höchstens eine Anfrage:
 * Setzen und gleich wieder Entfernen könnten sich sonst überholen. Was währenddessen dazukommt,
 * folgt nach der Antwort, es zählt nur der letzte Wunsch.
 */
export function createReactionSender(options: {
  send: (change: ReactionChange) => Promise<unknown>
  /** Änderungen, die der Server noch nicht bestätigt hat. Sie gelten schon in der Anzeige. */
  onPending: (changes: ReactionChange[]) => void
  /** Der Server hat die Änderung. Läuft, bevor sie aus `onPending` verschwindet oder ihre Umkehr losgeht. */
  onSaved: (change: ReactionChange) => void
  onFailed: (change: ReactionChange, error: unknown) => void
}) {
  const wishes = new Map<string, ReactionChange>()

  async function run(key: string, change: ReactionChange) {
    let failure: { error: unknown } | null = null
    try {
      await options.send(change)
    }
    catch (error) {
      failure = { error }
    }

    // Auch wenn schon die Umkehr wartet: Scheitert sie, gilt dieser Stand.
    if (!failure) options.onSaved(change)

    const latest = wishes.get(key)!
    if (latest.active !== change.active) return run(key, latest)

    wishes.delete(key)
    options.onPending([...wishes.values()])
    if (failure) options.onFailed(change, failure.error)
  }

  return function change(wish: ReactionChange) {
    const key = `${wish.commentId} ${wish.emoji}`
    const running = wishes.has(key)
    wishes.set(key, wish)
    options.onPending([...wishes.values()])
    if (!running) run(key, wish)
  }
}
