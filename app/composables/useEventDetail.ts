import type { EventResponse } from '~~/shared/types/events'
import { isSamePath } from '~~/shared/utils/back-link'

/**
 * Das Event für seine Seiten (Detail, Kommentare). Gemeinsamer Cache: Beim Wechsel
 * zwischen ihnen ist es sofort da. Unbekannte Events führen mit einer Meldung zur Eventliste.
 * Vor dem Rendern auf `loaded` warten.
 */
export function useEventDetail(id: string, options: { lazy?: boolean } = {}) {
  const hydrating = useNuxtApp().isHydrating
  const toast = useToast()
  const router = useRouter()
  const requestEvent = useRequestEvent()
  const key = `event-${id}`
  const { fromCache, getCachedData, createReload } = useEventCache<EventResponse>(id, key)

  const loaded = useFetch<EventResponse>(`/api/events/${id}`, {
    key,
    lazy: options.lazy ?? false,
    getCachedData,
    onResponseError({ response }) {
      if (response.status === 404) {
        // Eine Weiterleitung vom Server verlöre die Meldung. Er antwortet nur mit 404, den Rest macht der Browser.
        if (requestEvent) setResponseStatus(requestEvent, 404)
        else leaveUnknownEvent()
      }
    },
  })
  const { data: event, status, error, refresh } = loaded

  // Direkteinstieg: Den Fehler hat schon der Server bekommen.
  onMounted(() => {
    if (hydrating && error.value?.statusCode === 404) leaveUnknownEvent()
  })

  function leaveUnknownEvent() {
    toast.add({ title: 'Event nicht gefunden', color: 'error' })
    // Steht das Event schon im Verlauf, führte Zurück sonst wieder darauf.
    const { path } = router.currentRoute.value
    navigateTo('/', { replace: isSamePath(path, `/${id}`) || isSamePath(path, eventCommentsPath(id)) })
  }

  const reload = createReload(() => $fetch<EventResponse>(`/api/events/${id}`))

  return { loaded, event, status, error, refresh, reload, fromCache }
}
