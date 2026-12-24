import type { AsyncData } from '#app'
import type { FetchError } from 'ofetch'

/** Alle Listen, die im Speicher liegen können. */
const listKeys = new Set<string>()

/** Wenn die Session ohne Neuladen der App wechselt: Die Listen der vorigen dürfen nicht mehr erscheinen. */
export function dropCachedLists() {
  listKeys.forEach(dropCachedData)
}

interface CachedListOptions {
  /** Fest, damit auch andere Seiten die Liste im Speicher finden. */
  key: string
  url: string
  /**
   * Als Funktion, wenn sie sich ändern kann. Neu geladen wird dadurch nicht, das macht der Aufrufer.
   * Sie darf nur lesen, was über den Seitenbesuch hinaus lebt (`useState`): Der Lader zu `key` bleibt der vom ersten Besuch.
   */
  query?: Record<string, string> | (() => Record<string, string>)
  /** Titel des Toasts, wenn das Neuladen scheitert. Ohne gibt es keinen: für Stellen, an denen die Liste nur Zusatz ist (`outdated`). */
  staleTitle?: string
  /** Auch neu laden, wenn die App wieder nach vorn kommt. Sonst wird dann nur ein gescheiterter Versuch nachgeholt. */
  reloadOnForeground?: boolean
}

/**
 * Eine Liste, die nach dem Verlassen der Seite im Speicher bleibt: Beim nächsten Besuch steht
 * sie im ersten Render vollständig da und wird danach im Hintergrund neu geladen. Scheitert
 * das, bleibt der letzte Stand mit einem Toast stehen, und ein weiterer Versuch folgt, sobald
 * das Netz wieder da ist oder die App nach vorn kommt. Vor dem Rendern auf `loaded` warten.
 */
export function useCachedList<T>({ key, url, query, staleTitle, reloadOnForeground = false }: CachedListOptions) {
  const toast = useToast()
  if (import.meta.client) listKeys.add(key)
  const { fromCache, getCachedData, createReload } = useDataCache<T>(key)

  // `forward` heißt: mit Zurück wieder hier. Die gemerkte Scroll-Position braucht die fertige
  // Liste, daher darauf warten. Sonst steht die Seite sofort da und zeigt Platzhalter.
  const returning = import.meta.client && !!window.history.state?.forward

  const loaded = useFetch(url, { key, query, watch: false, lazy: !returning, getCachedData }) as AsyncData<T | undefined, FetchError | undefined>
  const { data, status, refresh } = loaded

  /** Lädt neu wie `update`, aber ohne Toast. `false`, wenn der gezeigte Stand älter als der Aufruf ist. */
  const reload = createReload(() => $fetch<T>(url, { query: toValue(query) }) as Promise<T>)

  /** Das letzte Neuladen ist gescheitert, zu sehen ist ein älterer Stand. */
  const outdated = ref(false)
  watch(data, () => {
    outdated.value = false
  })

  let left = false
  onBeforeUnmount(() => {
    left = true
  })

  /** Lädt neu und behält bei einem Fehler den letzten Stand. `refresh` leert ihn dann, es ist für „Erneut versuchen“ ohne Liste. */
  async function update() {
    // Noch nie geladen: `refresh` ersetzt auch eine Anfrage, die gerade läuft.
    if (!data.value) return refresh()
    if (await reload()) return
    outdated.value = true
    if (left || !staleTitle) return
    // Feste `id`: Wer ohne Netz hin und her wechselt, sammelt keine Toasts an.
    toast.add({
      id: `${key}-stale`,
      title: staleTitle,
      description: 'Du siehst den letzten Stand.',
      color: 'error',
    })
  }

  // Nach einem Fehler (nachts kein Netz) still nachholen, der Toast kam schon.
  function retry() {
    if (!document.hidden) reload.retry()
  }

  function onVisibilityChange() {
    if (document.hidden) return
    if (reloadOnForeground) update()
    else retry()
  }

  onMounted(() => {
    if (fromCache) update()
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('online', retry)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return { loaded, data, status, outdated: readonly(outdated), refresh, update, reload }
}
