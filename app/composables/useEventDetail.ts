import type { EventResponse } from '~~/shared/types/events'

/** Cache-Schlüssel des Events. */
export const eventDetailKey = (id: string) => `event-${id}`

/**
 * Das Event für seine Seiten (Detail, Kommentare). Gemeinsamer Cache: Beim Wechsel
 * zwischen ihnen ist es sofort da. Unbekannte Events führen zur Eventliste.
 */
export function useEventDetail(id: string, options: { lazy?: boolean } = {}) {
  const toast = useToast()
  return useFetch<EventResponse>(`/api/events/${id}`, {
    key: eventDetailKey(id),
    lazy: options.lazy ?? false,
    onResponseError({ response }) {
      if (response.status === 404) {
        toast.add({ title: 'Event nicht gefunden', color: 'error' })
        navigateTo('/')
      }
    },
  })
}
