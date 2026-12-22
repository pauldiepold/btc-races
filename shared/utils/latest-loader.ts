/**
 * Lädt Daten neu und behält den alten Stand, wenn es scheitert. Laufen mehrere Anfragen
 * zugleich, verdrängt eine ältere Antwort nie eine neuere. Liefert `false`, wenn der
 * gezeigte Stand älter als der Aufruf ist.
 *
 * `discard()` verwirft alle laufenden Anfragen, wenn die Daten dahinter weggeräumt werden:
 * Was danach zu sehen ist, wurde später geladen als sie.
 */
export function createLatestLoader<T>({ load, apply }: {
  load: () => Promise<T>
  apply: (data: T) => void
}): (() => Promise<boolean>) & { discard: () => void } {
  let started = 0
  let applied = 0

  async function reload() {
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

  return Object.assign(reload, {
    discard: () => { applied = started },
  })
}
