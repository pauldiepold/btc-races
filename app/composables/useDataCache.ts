import type { NuxtApp } from '#app'
import { createLatestLoader } from '~~/shared/utils/latest-loader'

/** Je Schlüssel ein Lader für alle Seiten: So verdrängt auch über einen Seitenwechsel hinweg keine ältere Antwort eine neuere. */
const loaders = new Map<string, ReturnType<typeof createLatestLoader>>()

/** Letzter Stand unter einem Schlüssel. `payload` kennt nur, was `useAsyncData` selbst geladen hat, nicht die Änderungen danach. */
export function readCachedData<T>(app: NuxtApp, key: string): T | undefined {
  return (app._asyncData[key]?.data.value ?? app.payload.data[key]) as T | undefined
}

/** Ändert den letzten Stand, falls es einen gibt. Eine noch laufende Antwort macht das nicht rückgängig. */
export function changeCachedData<T>(app: NuxtApp, key: string, change: (data: T) => T) {
  const data = readCachedData<T>(app, key)
  if (data === undefined || data === null) return
  loaders.get(key)?.discard()
  const changed = change(data)
  const entry = app._asyncData[key]
  if (entry) entry.data.value = changed
  else app.payload.data[key] = changed
}

/** Räumt Daten weg. Eine noch laufende Antwort darf danach keinen neueren Stand ersetzen. */
export function dropCachedData(key: string) {
  loaders.get(key)?.discard()
  loaders.delete(key)
  clearNuxtData(key)
}

/**
 * Hält Daten über das Verlassen der Seite hinaus im Speicher. Von sich aus wirft Nuxt sie
 * weg, sobald keine Seite sie mehr nutzt. Wer das hier nutzt, entscheidet selbst, wann
 * `dropCachedData` aufräumt, und lädt nach dem Einhängen mit `reload` neu.
 */
export function useDataCache<T>(key: string) {
  const nuxtApp = useNuxtApp()

  /** Die Daten stammen vom vorigen Seitenbesuch. Die Seite lädt sie nach dem Einhängen mit `reload` neu. */
  const fromCache = import.meta.client && !nuxtApp.isHydrating && readCachedData(nuxtApp, key) !== undefined

  /**
   * Lädt neu. Anders als `refresh` behält das bei einem Fehler (Funkloch) den alten Stand.
   * `catchUp` lädt nur nach einem Fehler oder wenn der Stand zu alt ist (`createLatestLoader`).
   */
  function createReload(load: () => Promise<T>): (() => Promise<boolean>) & { catchUp: (maxAgeMs: number) => Promise<boolean> } {
    if (import.meta.client && !loaders.has(key)) {
      loaders.set(key, createLatestLoader({
        load,
        apply: (fresh) => {
          const entry = nuxtApp._asyncData[key]
          if (entry && readCachedData(nuxtApp, key) !== undefined) entry.data.value = fresh
        },
      }))
    }
    // Erst beim Aufruf nachsehen: Ein Speichern kann das Aufräumen überdauern.
    // Sind die Daten dann nicht wieder da, gibt es nichts neu zu laden und nichts Veraltetes.
    return Object.assign(
      async () => await loaders.get(key)?.() ?? true,
      { catchUp: async (maxAgeMs: number) => await loaders.get(key)?.catchUp(maxAgeMs) ?? true },
    )
  }

  return {
    fromCache,
    createReload,
    getCachedData: (_key: string, app: NuxtApp, { cause }: { cause: string }) =>
      app.isHydrating || cause === 'initial' ? readCachedData<T>(app, key) : undefined,
  }
}
