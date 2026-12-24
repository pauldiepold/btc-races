import { compactQuery, firstQueryValue, readQueryName, writeQueryName, type QueryValue } from './filter-query'
import type { MemberSortField, SortDirection } from './member-sort'

/** Suche und Sortierung der Mitglieder-Liste, so wie sie in der Adresse stehen. */
export interface MemberFilter {
  search: string
  sort: MemberSortField
  direction: SortDirection
}

export const emptyMemberFilter: Readonly<MemberFilter> = { search: '', sort: 'name', direction: 'asc' }

/** Was die Suche von einem Mitglied wissen muss. */
export interface SearchableMemberFields {
  firstName: string | null
  lastName: string | null
  email: string
}

/** Mitglieder, bei denen jedes Suchwort in Name oder E-Mail vorkommt, in unveränderter Reihenfolge. */
export function filterMembers<T extends SearchableMemberFields>(members: readonly T[], { search }: MemberFilter): T[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return members.filter(({ firstName, lastName, email }) => {
    const text = [firstName, lastName, email].filter(Boolean).join(' ').toLowerCase()
    return words.every(word => text.includes(word))
  })
}

/** Womit eine Sortierung beginnt: der Name mit A, alles andere mit dem höchsten Wert. */
const firstDirection = (sort: MemberSortField): SortDirection => sort === 'name' ? 'asc' : 'desc'

/** Tipp auf eine Sortierung: wählt sie, auf die gewählte dreht er die Richtung um. */
export function toggleMemberSort(filter: MemberFilter, sort: MemberSortField): MemberFilter {
  if (filter.sort !== sort) return { ...filter, sort, direction: firstDirection(sort) }
  return { ...filter, direction: filter.direction === 'asc' ? 'desc' : 'asc' }
}

// ─── Adresse ──────────────────────────────────────────────────────────────────

/** Wert in der Adresse → Wert im Filter. */
const SORTS = {
  name: 'name',
  login: 'lastLoginAt',
  anmeldungen: 'registrationCount',
  push: 'pushDeviceCount',
  sync: 'lastSyncedAt',
} as const satisfies Record<string, MemberSortField>
const DIRECTIONS = { auf: 'asc', ab: 'desc' } as const satisfies Record<string, SortDirection>

/** Suche und Sortierung aus den Query-Parametern der Adresse. Unbekanntes entfällt. */
export function parseMemberFilter(query: Record<string, QueryValue>): MemberFilter {
  const sort = readQueryName<MemberSortField>(SORTS, query.sortierung) ?? emptyMemberFilter.sort
  return {
    search: firstQueryValue(query.suche) ?? '',
    sort,
    direction: readQueryName<SortDirection>(DIRECTIONS, query.richtung) ?? firstDirection(sort),
  }
}

/** Query-Parameter, nur für das, was vom Standard abweicht. Gegenstück zu `parseMemberFilter`. */
export function memberFilterQuery({ search, sort, direction }: MemberFilter): Record<string, string> {
  return compactQuery({
    suche: search,
    sortierung: sort === emptyMemberFilter.sort ? undefined : writeQueryName<MemberSortField>(SORTS, sort),
    richtung: direction === firstDirection(sort) ? undefined : writeQueryName<SortDirection>(DIRECTIONS, direction),
  })
}
