import type { EventListEntry, EventListResponse, EventListTimeRange } from '~~/shared/types/events'
import { isEventPast } from '~~/shared/utils/event/deadlines'

/** Feste Schlüssel, damit die Event-Seite die Listen findet. */
export const EVENT_LIST_KEYS: Record<EventListTimeRange, string> = {
  upcoming: 'event-list-upcoming',
  past: 'event-list-past',
}

const changes = ref(0)
/** Zählt die Änderungen an Events, für alle Listen mit Events. Hoch zählt nur `refreshEventLists`, nie auf dem Server. */
export const eventChanges = readonly(changes)

/**
 * Nach jedem Schreiben aufrufen, das Status, Zusagen oder Todos eines Events ändert: Wer beim
 * Speichern schon wieder in der Liste steht, hat sie womöglich mit dem alten Stand geladen. Gilt auch für `useMyRegistrations`.
 * Ist keine Liste zu sehen, passiert nichts; die nächste lädt ohnehin neu.
 */
export function refreshEventLists() {
  changes.value++
}

/**
 * Eine Eventliste, im Speicher gehalten von `useCachedList`. Beginnt in Berlin ein neuer Tag,
 * lädt sie ebenfalls neu; `today` ist der Bezug für „Heute“ und Fristen. Vor dem Rendern auf
 * `loaded` warten.
 */
export function useEventList(timeRange: EventListTimeRange) {
  const { loaded, data, status, refresh, update, catchUp } = useCachedList<EventListResponse>({
    key: EVENT_LIST_KEYS[timeRange],
    url: '/api/events',
    query: { timeRange },
    staleTitle: 'Events konnten nicht aktualisiert werden',
  })

  const today = useToday()
  // Was seit dem Laden vergangen ist, fällt sofort weg, auch wenn das Neuladen nach Mitternacht scheitert.
  const events = computed<EventListEntry[] | undefined>(() => timeRange === 'upcoming'
    ? data.value?.filter((event: EventListEntry) => !isEventPast(event, today.value))
    : data.value)

  watch(eventChanges, update)
  // Ohne Toast: Meist beginnt der neue Tag, wenn die App morgens nach vorn kommt und das Netz noch fehlt.
  watch(today, () => catchUp(0))

  return { loaded, events, today, status, refresh }
}
