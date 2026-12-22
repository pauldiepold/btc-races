import type { EventListResponse } from '~~/shared/types/events'

type EventListTimeRange = 'upcoming' | 'past'

/** Feste Schlüssel, damit Event-Seite und Session-Wechsel die Listen finden. */
export const EVENT_LIST_KEYS: Record<EventListTimeRange, string> = {
  upcoming: 'event-list-upcoming',
  past: 'event-list-past',
}

/** Nach Login und Logout: Die Listen der vorigen Session dürfen nicht mehr erscheinen. */
export function dropEventLists() {
  Object.values(EVENT_LIST_KEYS).forEach(dropCachedData)
}

/**
 * Eine Eventliste. Sie bleibt nach dem Verlassen der Seite im Speicher, steht beim nächsten
 * Besuch im ersten Render vollständig da und wird danach im Hintergrund neu geladen.
 * Vor dem Rendern auf `loaded` warten.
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
  const { data: events, status, refresh } = loaded

  const reload = createReload(() => $fetch<EventListResponse>('/api/events', { query }))

  let left = false
  onBeforeUnmount(() => {
    left = true
  })
  onMounted(async () => {
    if (!fromCache || await reload() || left) return
    // Feste `id`: Wer ohne Netz hin und her wechselt, sammelt keine Toasts an.
    toast.add({
      id: 'event-list-stale',
      title: 'Events konnten nicht aktualisiert werden',
      description: 'Du siehst den letzten Stand.',
      color: 'error',
    })
  })

  return { loaded, events, status, refresh }
}
