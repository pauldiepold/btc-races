import type { EventBasics, EventListResponse } from '~~/shared/types/events'

/** Fester Cache-Schlüssel der Eventliste, damit die Detailseite ihre Daten findet. */
export const EVENT_LIST_KEY = 'event-list'

/**
 * Startwert für die Detailseite, wenn man aus der Eventliste kommt. `null` auf dem
 * Server, bei Direkteinstiegen und bei Events, die nicht in der Liste stehen.
 */
export function useEventListPreview(id: string): EventBasics | null {
  // Nicht über `useNuxtData`: Das hielte die Liste im Cache, und beim Zurückkehren
  // würde sie nicht neu geladen. Hier zählt nur der Stand beim Seitenwechsel.
  const events = useNuxtApp().payload.data[EVENT_LIST_KEY] as EventListResponse | undefined
  const preview = events?.find(event => event.id === id)
  // `forward` heißt: mit Zurück wieder hier. Die gemerkte Scroll-Position braucht die
  // fertige Seite, daher ohne Startwert laden.
  if (!preview || window.history.state?.forward) return null
  return preview
}
