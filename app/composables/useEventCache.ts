import type { NuxtApp } from '#app'
import { isSamePath } from '~~/shared/utils/back-link'
import { createLatestLoader } from '~~/shared/utils/latest-loader'

/** Je Schlüssel ein Lader für alle Seiten: So verdrängt auch über einen Seitenwechsel hinweg keine ältere Antwort eine neuere. */
const loaders = new Map<string, ReturnType<typeof createLatestLoader>>()

/**
 * Hält Daten eines Events im Cache, solange man zwischen seinen Seiten (Detail, Kommentare)
 * wechselt. Von sich aus wirft Nuxt sie weg, sobald keine Seite sie mehr nutzt: Beim
 * schnellen Zurück aus einem noch ladenden Chat stünde die Event-Seite leer da.
 * Verlässt man das Event, wird aufgeräumt; der nächste Besuch (vielleicht nach einem
 * Login-Wechsel) lädt neu.
 */
export function useEventCache<T>(eventId: string, key: string) {
  const nuxtApp = useNuxtApp()
  const router = useRouter()

  // `payload` kennt nur, was `useAsyncData` selbst geladen hat, nicht die Änderungen danach.
  const read = (app: NuxtApp) => (app._asyncData[key]?.data.value ?? app.payload.data[key]) as T | undefined

  /** Die Daten stammen vom vorigen Seitenbesuch. Die Seite lädt sie nach dem Einhängen mit `reload` neu. */
  const fromCache = import.meta.client && !nuxtApp.isHydrating && read(nuxtApp) !== undefined

  onScopeDispose(() => {
    if (import.meta.server) return
    const { path } = router.currentRoute.value
    if (!isSamePath(path, `/${eventId}`) && !isSamePath(path, eventCommentsPath(eventId))) {
      // Eine noch laufende Antwort darf beim nächsten Besuch keinen neueren Stand ersetzen.
      loaders.get(key)?.discard()
      loaders.delete(key)
      clearNuxtData(key)
    }
  })

  /** Lädt neu. Anders als `refresh` behält das bei einem Fehler (Funkloch) den alten Stand. */
  function createReload(load: () => Promise<T>): () => Promise<boolean> {
    if (import.meta.client && !loaders.has(key)) {
      loaders.set(key, createLatestLoader({
        load,
        apply: (fresh) => {
          const entry = nuxtApp._asyncData[key]
          if (entry && read(nuxtApp) !== undefined) entry.data.value = fresh
        },
      }))
    }
    // Erst beim Aufruf nachsehen: Ein Speichern kann das Verlassen des Events überdauern.
    // Ist es dann nicht wieder offen, gibt es nichts neu zu laden und nichts Veraltetes.
    return async () => await loaders.get(key)?.() ?? true
  }

  return {
    fromCache,
    createReload,
    getCachedData: (_key: string, app: NuxtApp, { cause }: { cause: string }) =>
      app.isHydrating || cause === 'initial' ? read(app) : undefined,
  }
}
