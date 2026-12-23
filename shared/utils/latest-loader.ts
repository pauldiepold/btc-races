/**
 * Lädt Daten neu und behält den alten Stand, wenn es scheitert. Laufen mehrere Anfragen
 * zugleich, verdrängt eine ältere Antwort nie eine neuere. Liefert `false`, wenn der
 * gezeigte Stand älter als der Aufruf ist.
 *
 * `retry()` lädt noch einmal, falls der letzte Versuch gescheitert ist und noch kein neuer läuft.
 *
 * `discard()` verwirft alle laufenden Anfragen, wenn die Daten dahinter weggeräumt werden:
 * Was danach zu sehen ist, wurde später geladen als sie.
 */
export function createLatestLoader<T>({ load, apply }: {
  load: () => Promise<T>
  apply: (data: T) => void
}): (() => Promise<boolean>) & { retry: () => Promise<void>, discard: () => void } {
  let started = 0
  let applied = 0
  let failed = 0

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
      failed = Math.max(failed, request)
    }
    return applied >= request
  }

  return Object.assign(reload, {
    retry: async () => {
      // Der jüngste Versuch ist gescheitert, es läuft also auch keiner, der ihn ersetzt.
      if (failed > applied && failed === started) await reload()
    },
    discard: () => { applied = started },
  })
}
