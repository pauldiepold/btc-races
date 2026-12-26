import type { ShallowRef } from 'vue'
import { categoryFilterQuery, parseCategoryFilter, type CategoryFilter } from '~~/shared/utils/event/event-filter'

/** Art-Filter einer Liste ohne weitere Filter und Suche, im Adressformat der Eventliste, siehe `useListFilter`. */
export function useCategoryFilter(list: Readonly<ShallowRef<{ $el: HTMLElement } | null>>) {
  const { filter, change } = useListFilter<CategoryFilter>(list, {
    empty: { category: null },
    parse: parseCategoryFilter,
    toQuery: categoryFilterQuery,
  })
  return { filter, change }
}
