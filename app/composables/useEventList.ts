import type { EventListEntry, EventListResponse, EventListTimeRange } from '~~/shared/types/events'
import { isEventPast } from '~~/shared/utils/deadlines'

/** Feste Schlüssel, damit Event-Seite und Session-Wechsel die Listen finden. */
export const EVENT_LIST_KEYS: Record<EventListTimeRange, string> = {
  upcoming: 'event-list-upcoming',
  past: 'event-list-past',
}

/** Wenn die Session ohne Neuladen der App wechselt: Die Listen der vorigen dürfen nicht mehr erscheinen. */
export function dropEventLists() {
  Object.values(EVENT_LIST_KEYS).forEach(dropCachedData)
}

/** Zählt die Änderungen an Events. Auf dem Server ändert sich nichts daran. */
const eventChanges = ref(0)

/**
 * Nach jedem Schreiben aufrufen, das Status, Zusagen oder Todos eines Events ändert: Wer beim
 * Speichern schon wieder in der Liste steht, hat sie womöglich mit dem alten Stand geladen.
 * Ist keine Liste zu sehen, passiert nichts; die nächste lädt ohnehin neu.
 */
export function refreshEventLists() {
  eventChanges.value++
}

/**
 * Eine Eventliste. Sie bleibt nach dem Verlassen der Seite im Speicher, steht beim nächsten
 * Besuch im ersten Render vollständig da und wird danach im Hintergrund neu geladen.
 * Beginnt in Berlin ein neuer Tag, lädt sie ebenfalls neu; `today` ist der Bezug für „Heute“
 * und Fristen. Scheitert das Neuladen, folgt ein weiterer Versuch, sobald das Netz wieder da
 * ist oder die App nach vorn kommt. Vor dem Rendern auf `loaded` warten.
 */
export function useEventList(timeRange: EventListTimeRange) {
  const toast = useToast()
  const key = EVENT_LIST_KEYS[timeRange]
  const { fromCache, getCachedData, createReload } = useDataCache<EventListResponse>(key)

  // `forward` heißt: mit Zurück wieder hier. Die gemerkte Scroll-Position braucht die fertige
  // Liste, daher darauf warten. Sonst steht die Seite sofort da und zeigt Platzhalter.
  const returning = import.meta.client && !!window.history.state?.forward

  const query = { timeRange }
  const loaded = useFetch<EventListResponse>('/api/events', { key, query, lazy: !returning, getCachedData })
  const { data, status, refresh } = loaded

  const today = useToday()
  // Was seit dem Laden vergangen ist, fällt sofort weg, auch wenn das Neuladen nach Mitternacht scheitert.
  const events = computed<EventListEntry[] | undefined>(() => timeRange === 'upcoming'
    ? data.value?.filter((event: EventListEntry) => !isEventPast(event.date, today.value))
    : data.value)

  const reload = createReload(() => $fetch<EventListResponse>('/api/events', { query }))

  let left = false
  onBeforeUnmount(() => {
    left = true
  })

  async function update() {
    // Noch nie geladen: `refresh` ersetzt auch eine Anfrage, die gerade läuft.
    if (!data.value) return refresh()
    if (await reload() || left) return
    // Feste `id`: Wer ohne Netz hin und her wechselt, sammelt keine Toasts an.
    toast.add({
      id: 'event-list-stale',
      title: 'Events konnten nicht aktualisiert werden',
      description: 'Du siehst den letzten Stand.',
      color: 'error',
    })
  }

  onMounted(() => {
    if (fromCache) update()
  })
  watch([eventChanges, today], update)

  // Nach einem Fehler (nachts kein Netz) still nachholen, der Toast kam schon.
  function retry() {
    if (!document.hidden) reload.retry()
  }
  onMounted(() => {
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', retry)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('online', retry)
    document.removeEventListener('visibilitychange', retry)
  })

  return { loaded, events, today, status, refresh }
}
