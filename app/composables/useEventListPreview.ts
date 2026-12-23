import type { EventBasics, EventListResponse } from '~~/shared/types/events'

/**
 * Startwert für die Detailseite, wenn man aus einer Eventliste kommt. `null` auf dem
 * Server, bei Direkteinstiegen und bei Events, die in keiner geladenen Liste stehen.
 */
export function useEventListPreview(id: string): EventBasics | null {
  const nuxtApp = useNuxtApp()
  const preview = Object.values(EVENT_LIST_KEYS)
    .flatMap((key): EventBasics[] => readCachedData<EventListResponse>(nuxtApp, key) ?? [])
    .find(event => event.id === id)
  // `forward` heißt: mit Zurück wieder hier. Die gemerkte Scroll-Position braucht die
  // fertige Seite, daher ohne Startwert laden.
  if (!preview || window.history.state?.forward) return null
  return preview
}
