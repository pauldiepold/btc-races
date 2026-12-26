import type { ShallowRef } from 'vue'
import { keptRedirect } from '~~/shared/utils/auth/login-redirect'
import { emptyEventFilter, eventFilterQuery, parseEventFilter, type EventFilter } from '~~/shared/utils/event/event-filter'

/** Filter der Eventliste dieser Seite, siehe `useListFilter`. Für Gäste gibt es keine Art. */
export function useEventFilter(list: Readonly<ShallowRef<{ $el: HTMLElement } | null>>) {
  const { loggedIn } = useUserSession()
  const { currentRoute } = useRouter()
  const options = () => ({ guest: !loggedIn.value })

  return useListFilter<EventFilter>(list, {
    empty: emptyEventFilter,
    parse: query => parseEventFilter(query, options()),
    // Das Ziel nach dem Login ist kein Filter, bleibt aber in der Adresse.
    toQuery: filter => ({ ...eventFilterQuery(filter, options()), ...keptRedirect(currentRoute.value.query) }),
  })
}
