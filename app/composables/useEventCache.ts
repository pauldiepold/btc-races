import type { NuxtApp } from '#app'
import { isSamePath } from '~~/shared/utils/back-link'
import { createLatestLoader } from '~~/shared/utils/latest-loader'

/** Je Schlüssel ein Lader für alle Seiten: So verdrängt auch über einen Seitenwechsel hinweg keine ältere Antwort eine neuere. */
const reloads = new Map<string, () => Promise<boolean>>()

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
    if (!isSamePath(path, `/${eventId}`) && !isSamePath(path, eventCommentsPath(eventId))) clearNuxtData(key)
  })

  /** Lädt neu. Anders als `refresh` behält das bei einem Fehler (Funkloch) den alten Stand. */
  function createReload(load: () => Promise<T>): () => Promise<boolean> {
    const reload = reloads.get(key) ?? createLatestLoader({
      load,
      apply: (fresh) => {
        // Ist das Event inzwischen verlassen, bleibt der Cache leer.
        const entry = nuxtApp._asyncData[key]
        if (entry && read(nuxtApp) !== undefined) entry.data.value = fresh
      },
    })
    if (import.meta.client) reloads.set(key, reload)
    return reload
  }

  return {
    fromCache,
    createReload,
    getCachedData: (_key: string, app: NuxtApp, { cause }: { cause: string }) =>
      app.isHydrating || cause === 'initial' ? read(app) : undefined,
  }
}
