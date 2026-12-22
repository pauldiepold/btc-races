import type { EventResponse } from '~~/shared/types/events'

/**
 * Das Event für seine Seiten (Detail, Kommentare). Gemeinsamer Cache: Beim Wechsel
 * zwischen ihnen ist es sofort da. Unbekannte Events führen zur Eventliste.
 * Vor dem Rendern auf `loaded` warten.
 */
export function useEventDetail(id: string, options: { lazy?: boolean } = {}) {
  const toast = useToast()
  const key = `event-${id}`
  const { fromCache, getCachedData, createReload } = useEventCache<EventResponse>(id, key)

  const loaded = useFetch<EventResponse>(`/api/events/${id}`, {
    key,
    lazy: options.lazy ?? false,
    getCachedData,
    onResponseError({ response }) {
      if (response.status === 404) {
        toast.add({ title: 'Event nicht gefunden', color: 'error' })
        navigateTo('/')
      }
    },
  })
  const { data: event, status, error, refresh } = loaded

  const reload = createReload(() => $fetch<EventResponse>(`/api/events/${id}`))

  return { loaded, event, status, error, refresh, reload, fromCache }
}
