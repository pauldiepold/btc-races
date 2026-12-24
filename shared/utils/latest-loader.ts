/**
 * Lädt Daten neu und behält den alten Stand, wenn es scheitert. Laufen mehrere Anfragen
 * zugleich, verdrängt eine ältere Antwort nie eine neuere. Liefert `false`, wenn der
 * gezeigte Stand älter als der Aufruf ist.
 *
 * `catchUp(maxAgeMs)` lädt nur, wenn der letzte Versuch gescheitert oder mindestens so alt ist,
 * mit `0` also immer. Bis zum ersten Versuch zählt das Anlegen des Laders. Lädt es nicht,
 * liefert es das Ergebnis des letzten Versuchs, auch wenn der noch läuft.
 *
 * `discard()` verwirft alle laufenden Anfragen, wenn die Daten dahinter weggeräumt werden:
 * Was danach zu sehen ist, wurde später geladen als sie.
 */
export function createLatestLoader<T>({ load, apply }: {
  load: () => Promise<T>
  apply: (data: T) => void
}): (() => Promise<boolean>) & { catchUp: (maxAgeMs: number) => Promise<boolean>, discard: () => void } {
  let started = 0
  let applied = 0
  let failed = 0
  let startedAt = Date.now()
  let latest = Promise.resolve(true)

  async function attempt() {
    const request = ++started
    startedAt = Date.now()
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

  function reload() {
    latest = attempt()
    return latest
  }

  return Object.assign(reload, {
    catchUp: (maxAgeMs: number) => {
      // Der jüngste Versuch ist gescheitert, es läuft also auch keiner, der ihn ersetzt.
      const hasFailed = failed > applied && failed === started
      return hasFailed || Date.now() - startedAt >= maxAgeMs ? reload() : latest
    },
    discard: () => {
      applied = started
      latest = Promise.resolve(true)
    },
  })
}
