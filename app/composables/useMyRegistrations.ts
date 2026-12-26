import type { EventListTimeRange, MyRegistration } from '~~/shared/types/events'
import { selectMyRegistrations } from '~~/shared/utils/registration/my-registrations'

/**
 * Eigene Anmeldungen, kommend oder vergangen, im Speicher gehalten von `useCachedList`. Beide
 * teilen sich dieselben Daten. Sie laden neu wie die Eventlisten: nach `refreshEventLists` und
 * wenn in Berlin ein neuer Tag beginnt. Vor dem Rendern auf `loaded` warten.
 */
export function useMyRegistrations(timeRange: EventListTimeRange) {
  const { loaded, data, status, refresh, update, catchUp } = useCachedList<MyRegistration[]>({
    key: 'my-registrations',
    url: '/api/me/registrations',
    staleTitle: 'Anmeldungen konnten nicht aktualisiert werden',
  })

  const today = useToday()
  const registrations = computed(() => data.value && selectMyRegistrations(data.value, timeRange, today.value))

  watch(eventChanges, update)
  // Ohne Toast: Meist beginnt der neue Tag, wenn die App morgens nach vorn kommt und das Netz noch fehlt.
  watch(today, () => catchUp(0))

  return { loaded, registrations, today, status, refresh }
}
