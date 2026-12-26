import type { EventDetail, EventResponse } from '~~/shared/types/events'
import type { FixedLocation } from '~~/shared/types/locations'
import { isSamePath } from '~~/shared/utils/back-link'
import { editEventPath, type EventFormPatch } from '~~/shared/utils/event/event-form'
import { durationBetween } from '~~/shared/utils/event/event-times'
import { eventLocationDetails, fixedLocationLookup } from '~~/shared/utils/location/locations'
import { eventCommentsPath } from '~~/shared/utils/threads/thread-reference'

/**
 * Das Event für seine Seiten (Detail, Kommentare, Bearbeiten). Gemeinsamer Cache: Beim Wechsel
 * zwischen ihnen ist es sofort da. Unbekannte Events führen mit einer Meldung zur Eventliste.
 * Vor dem Rendern auf `loaded` warten.
 */
export function useEventDetail(id: string, options: { lazy?: boolean } = {}) {
  const nuxtApp = useNuxtApp()
  const hydrating = nuxtApp.isHydrating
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
    navigateTo('/', { replace: [`/${id}`, eventCommentsPath(id), editEventPath(id)].some(page => isSamePath(path, page)) })
  }

  const reload = createReload(() => $fetch<EventResponse>(`/api/events/${id}`))

  /** Nach jeder Änderung an Event oder Anmeldungen, auch wenn die Seite schon verlassen ist. */
  async function reloadAfterChange(): Promise<boolean> {
    refreshEventLists()
    const reloaded = await reload()
    // Erst im nächsten Tick haben die Komponenten das neue Event als Prop.
    await nextTick()
    return reloaded
  }

  /** Nach dem Bearbeiten: Der neue Stand steht sofort da, auch wenn das nächste Neuladen scheitert. */
  function applyEdit({ endTime, ...changes }: EventFormPatch) {
    // Adresse und Link gehören zum alten Ort. Die des neuen kennt die Auswahl im Formular.
    const findLocation = fixedLocationLookup(readCachedData<FixedLocation[]>(nuxtApp, FIXED_LOCATIONS_KEY) ?? [])
    changeCachedData<EventDetail>(nuxtApp, key, current => ({
      ...current,
      ...changes,
      ...(changes.location !== undefined && eventLocationDetails(findLocation({ type: current.type, location: changes.location }))),
      ...(endTime && { duration: durationBetween(current.startTime ?? '', endTime) }),
    }) as EventDetail)
  }

  return { loaded, event, status, error, refresh, reload, reloadAfterChange, fromCache, applyEdit }
}
