import type { ShallowRef } from 'vue'
import { emptyThreadFilter, parseThreadFilter, threadFilterQuery, type ThreadFilter } from '~~/shared/utils/thread-filter'

/** Filter der Beiträge-Liste, siehe `useListFilter`. */
export function useThreadFilter(list: Readonly<ShallowRef<{ $el: HTMLElement } | null>>) {
  return useListFilter<ThreadFilter>(list, {
    empty: emptyThreadFilter,
    parse: parseThreadFilter,
    toQuery: threadFilterQuery,
  })
}
