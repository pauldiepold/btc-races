/**
 * Lädt Daten neu und behält den alten Stand, wenn es scheitert. Laufen mehrere Anfragen
 * zugleich, verdrängt eine ältere Antwort nie eine neuere. Liefert `false`, wenn der
 * gezeigte Stand älter als der Aufruf ist.
 */
export function createLatestLoader<T>({ load, apply }: {
  load: () => Promise<T>
  apply: (data: T) => void
}): () => Promise<boolean> {
  let started = 0
  let applied = 0

  return async () => {
    const request = ++started
    try {
      const data = await load()
      if (request > applied) {
        applied = request
        apply(data)
      }
    }
    catch {
      // Es bleibt beim alten Stand.
    }
    return applied >= request
  }
}
