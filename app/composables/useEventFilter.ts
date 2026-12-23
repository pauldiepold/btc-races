import type { ShallowRef } from 'vue'
import { emptyEventFilter, eventFilterQuery, parseEventFilter, type EventFilter } from '~~/shared/utils/event-filter'

/** Filter der Eventliste dieser Seite, siehe `useListFilter`. Für Gäste gibt es keine Art. */
export function useEventFilter(list: Readonly<ShallowRef<{ $el: HTMLElement } | null>>) {
  const { loggedIn } = useUserSession()
  const options = () => ({ guest: !loggedIn.value })

  return useListFilter<EventFilter>(list, {
    empty: emptyEventFilter,
    parse: query => parseEventFilter(query, options()),
    toQuery: filter => eventFilterQuery(filter, options()),
  })
}
