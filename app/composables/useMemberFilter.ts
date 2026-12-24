import type { ShallowRef } from 'vue'
import { emptyMemberFilter, memberFilterQuery, parseMemberFilter, type MemberFilter } from '~~/shared/utils/member-filter'

/** Suche und Sortierung der Mitglieder-Liste, siehe `useListFilter`. */
export function useMemberFilter(list: Readonly<ShallowRef<{ $el: HTMLElement } | null>>) {
  return useListFilter<MemberFilter>(list, {
    empty: emptyMemberFilter,
    parse: parseMemberFilter,
    toQuery: memberFilterQuery,
  })
}
