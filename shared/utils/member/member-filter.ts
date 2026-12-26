import { daysSince } from '../calendar-day'
import { compactQuery, firstQueryValue, readQueryName, writeQueryName, type QueryValue } from '../filter-query'
import type { MemberAdminOverviewItem } from '../../types/members'
import { MEMBER_SORTS, type MemberSortField, type SortDirection } from './member-sort'
import type { ClubRole } from './permissions'
import type { MemberSyncState } from './member-sync-state'

/** Filter der Mitglieder-Liste, je Filter ein Wert. `null` heißt: nicht gesetzt. */
export interface MemberFilters {
  /** Wer beide Rollen hat, passt zu beiden. Superuser zählen nicht als „ohne Rolle“. */
  role: ClubRole | 'none' | null
  roleSource: 'campai' | 'manual' | null
  /** Immer gesetzt: Ohne Auswahl gilt „Aktiv“. */
  membershipStatus: 'active' | 'inactive' | 'all'
  startpass: 'with' | 'without' | null
  push: 'on' | 'off' | null
  /** „30 Tage“ enthält „7 Tage“, „Länger her“ nicht „Nie“. */
  lastLogin: '7-days' | '30-days' | 'longer' | 'never' | null
  /** Nur gültige Anmeldungen */
  registrations: 'with' | 'without' | null
  sync: MemberSyncState | null
}

/** Filter, Suche und Sortierung der Mitglieder-Liste, so wie sie in der Adresse stehen. */
export interface MemberFilter extends MemberFilters {
  search: string
  sort: MemberSortField
  direction: SortDirection
}

export const noMemberFilters: Readonly<MemberFilters> = {
  role: null,
  roleSource: null,
  membershipStatus: 'active',
  startpass: null,
  push: null,
  lastLogin: null,
  registrations: null,
  sync: null,
}

export const emptyMemberFilter: Readonly<MemberFilter> = { ...noMemberFilters, search: '', sort: 'name', direction: 'asc' }

/** Was Filter und Suche von einem Mitglied wissen müssen. */
export type FilterableMember = Pick<
  MemberAdminOverviewItem,
  | 'firstName' | 'lastName' | 'email' | 'roles' | 'isSuperuser' | 'rolesOverride' | 'membershipStatus' | 'hasLadvStartpass'
  | 'pushDeviceCount' | 'lastLoginAt' | 'registrationCount' | 'syncState'
>

interface MemberFilterGroup<T> {
  title: string
  /** Query-Parameter */
  param: string
  options: readonly {
    value: T
    /** Wert in der Adresse */
    name: string
    /** Auf dem Button unter `title` */
    label: string
    /** Als gesetzter Filter, verständlich auch ohne `title` */
    activeLabel: string
  }[]
}

/** Alle Filter mit ihren Werten, in der Reihenfolge des Sheets. */
const GROUPS: { readonly [K in keyof MemberFilters]: MemberFilterGroup<NonNullable<MemberFilters[K]>> } = {
  role: { title: 'Rolle', param: 'rolle', options: [
    { value: 'coach', name: 'coach', label: 'Coach', activeLabel: 'Coaches' },
    { value: 'board', name: 'vorstand', label: 'Vorstand', activeLabel: 'Vorstand' },
    { value: 'none', name: 'keine', label: 'Keine', activeLabel: 'Ohne Rolle' },
  ] },
  roleSource: { title: 'Rolle festgelegt', param: 'rolle-aus', options: [
    { value: 'campai', name: 'campai', label: 'Aus Campai', activeLabel: 'Rolle aus Campai' },
    { value: 'manual', name: 'hand', label: 'Von Hand', activeLabel: 'Rolle von Hand' },
  ] },
  membershipStatus: { title: 'Mitgliedsstatus', param: 'status', options: [
    { value: 'active', name: 'aktiv', label: 'Aktiv', activeLabel: 'Aktive' },
    { value: 'inactive', name: 'inaktiv', label: 'Inaktiv', activeLabel: 'Inaktive' },
    { value: 'all', name: 'alle', label: 'Alle', activeLabel: 'Aktive und inaktive' },
  ] },
  startpass: { title: 'Startpass', param: 'startpass', options: [
    { value: 'with', name: 'mit', label: 'Mit', activeLabel: 'Mit Startpass' },
    { value: 'without', name: 'ohne', label: 'Ohne', activeLabel: 'Ohne Startpass' },
  ] },
  push: { title: 'Push', param: 'push', options: [
    { value: 'on', name: 'an', label: 'An', activeLabel: 'Mit Push' },
    { value: 'off', name: 'aus', label: 'Aus', activeLabel: 'Ohne Push' },
  ] },
  lastLogin: { title: 'Letzter Login', param: 'login', options: [
    { value: '7-days', name: '7-tage', label: '7 Tage', activeLabel: 'Login in den letzten 7 Tagen' },
    { value: '30-days', name: '30-tage', label: '30 Tage', activeLabel: 'Login in den letzten 30 Tagen' },
    { value: 'longer', name: 'laenger-her', label: 'Länger her', activeLabel: 'Login vor über 30 Tagen' },
    { value: 'never', name: 'nie', label: 'Nie', activeLabel: 'Nie eingeloggt' },
  ] },
  registrations: { title: 'Anmeldungen', param: 'anmeldungen', options: [
    { value: 'with', name: 'mit', label: 'Mit', activeLabel: 'Mit Anmeldungen' },
    { value: 'without', name: 'ohne', label: 'Ohne', activeLabel: 'Ohne Anmeldungen' },
  ] },
  sync: { title: 'Campai-Sync', param: 'sync', options: [
    { value: 'synced', name: 'aktuell', label: 'Aktuell', activeLabel: 'Sync aktuell' },
    { value: 'stale', name: 'veraltet', label: 'Veraltet', activeLabel: 'Sync veraltet' },
    { value: 'never', name: 'nie', label: 'Nie', activeLabel: 'Nicht in Campai' },
  ] },
}

export type MemberFilterKey = keyof MemberFilters
type MemberFilterValue = NonNullable<MemberFilters[MemberFilterKey]>

/** Für das Filter-Sheet und alles, was über alle Filter geht. */
export const MEMBER_FILTERS = (Object.keys(GROUPS) as MemberFilterKey[])
  .map(key => ({ key, ...GROUPS[key] as MemberFilterGroup<MemberFilterValue> }))

/** Tipp auf einen Wert: setzt ihn, auf den gesetzten hebt er den Filter auf. */
export function toggleMemberFilter<K extends MemberFilterKey>(
  filter: MemberFilter,
  key: K,
  value: NonNullable<MemberFilters[K]>,
): MemberFilter {
  return { ...filter, [key]: filter[key] === value ? noMemberFilters[key] : value }
}

/** Gesetzte Filter mit Text, in der Reihenfolge des Sheets. Der Status „Aktiv“ ist keiner. */
export function activeMemberFilters(filter: MemberFilters): { key: MemberFilterKey, label: string }[] {
  return MEMBER_FILTERS
    .filter(({ key }) => filter[key] !== noMemberFilters[key])
    .map(({ key, options }) => ({ key, label: options.find(({ value }) => value === filter[key])!.activeLabel }))
}

/** Schnellfilter: dieselben Filter wie im Sheet, mit einem Tipp. Mehr als drei passen bei 360 px nicht. */
export const MEMBER_QUICK_FILTERS = [
  { key: 'role', value: 'coach', label: 'Coaches' },
  { key: 'push', value: 'off', label: 'Ohne Push' },
  { key: 'lastLogin', value: 'never', label: 'Nie eingeloggt' },
] as const satisfies readonly { key: MemberFilterKey, value: MemberFilterValue, label: string }[]

export type MemberQuickFilterKey = typeof MEMBER_QUICK_FILTERS[number]['key']

/** Welche Schnellfilter gerade gelten, auch wenn sie im Sheet gesetzt sind. */
export function activeQuickFilters(filter: MemberFilters): MemberQuickFilterKey[] {
  return MEMBER_QUICK_FILTERS.filter(({ key, value }) => filter[key] === value).map(({ key }) => key)
}

const searchWords = (search: string) => search.toLowerCase().split(/\s+/).filter(Boolean)

/**
 * Mitglieder, die zu allen Filtern passen und bei denen jedes Suchwort in Name oder E-Mail
 * vorkommt, in unveränderter Reihenfolge. `now` ist der Bezug für den letzten Login.
 */
export function filterMembers<T extends FilterableMember>(members: readonly T[], filter: MemberFilter, now: Date): T[] {
  const words = searchWords(filter.search)
  return members.filter((member) => {
    const text = [member.firstName, member.lastName, member.email].filter(Boolean).join(' ').toLowerCase()
    return matchesFilters(member, filter, now) && words.every(word => text.includes(word))
  })
}

function matchesFilters(member: FilterableMember, filter: MemberFilters, now: Date): boolean {
  return (!filter.role || matchesRole(member, filter.role))
    && (!filter.roleSource || (filter.roleSource === 'manual') === (member.rolesOverride !== null))
    && (filter.membershipStatus === 'all' || (filter.membershipStatus === 'active') === (member.membershipStatus === 'active'))
    && (!filter.startpass || (filter.startpass === 'with') === member.hasLadvStartpass)
    && (!filter.push || (filter.push === 'on') === (member.pushDeviceCount > 0))
    && (!filter.lastLogin || matchesLogin(member.lastLoginAt, filter.lastLogin, now))
    && (!filter.registrations || (filter.registrations === 'with') === (member.registrationCount > 0))
    && (!filter.sync || member.syncState === filter.sync)
}

function matchesRole({ roles, isSuperuser }: FilterableMember, role: NonNullable<MemberFilters['role']>): boolean {
  return role === 'none' ? !roles.length && !isSuperuser : roles.includes(role)
}

function matchesLogin(lastLoginAt: string | null, lastLogin: NonNullable<MemberFilters['lastLogin']>, now: Date): boolean {
  if (!lastLoginAt) return lastLogin === 'never'
  const days = daysSince(new Date(lastLoginAt), now)
  switch (lastLogin) {
    case '7-days': return days <= 7
    case '30-days': return days <= 30
    case 'longer': return days > 30
    case 'never': return false
  }
}

/**
 * Inaktive Mitglieder, die zu Suche und Filtern passen und nur fehlen, weil ohne Auswahl „Aktiv“
 * gilt. Ohne Suche immer 0.
 */
export function hiddenInactiveCount(members: readonly FilterableMember[], filter: MemberFilter, now: Date): number {
  if (filter.membershipStatus !== noMemberFilters.membershipStatus || !searchWords(filter.search).length) return 0
  return filterMembers(members, { ...filter, membershipStatus: 'inactive' }, now).length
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
const DIRECTIONS = { auf: 'asc', ab: 'desc' } as const satisfies Record<string, SortDirection>

/** Filter, Suche und Sortierung aus den Query-Parametern der Adresse. Unbekanntes entfällt. */
export function parseMemberFilter(query: Record<string, QueryValue>): MemberFilter {
  const sortName = firstQueryValue(query.sortierung)
  const sort = MEMBER_SORTS.find(({ name }) => name === sortName)?.value ?? emptyMemberFilter.sort
  const filters = Object.fromEntries(MEMBER_FILTERS.map(({ key, param, options }) => {
    const name = firstQueryValue(query[param])
    return [key, options.find(option => option.name === name)?.value ?? noMemberFilters[key]]
  })) as unknown as MemberFilters
  return {
    ...filters,
    search: firstQueryValue(query.suche) ?? '',
    sort,
    direction: readQueryName<SortDirection>(DIRECTIONS, query.richtung) ?? firstDirection(sort),
  }
}

/** Query-Parameter, nur für das, was vom Standard abweicht. Gegenstück zu `parseMemberFilter`. */
export function memberFilterQuery(filter: MemberFilter): Record<string, string> {
  const { search, sort, direction } = filter
  const filters = Object.fromEntries(MEMBER_FILTERS
    .filter(({ key }) => filter[key] !== noMemberFilters[key])
    .map(({ key, param, options }) => [param, options.find(({ value }) => value === filter[key])?.name]))
  return compactQuery({
    ...filters,
    suche: search,
    sortierung: sort === emptyMemberFilter.sort ? undefined : MEMBER_SORTS.find(({ value }) => value === sort)?.name,
    richtung: direction === firstDirection(sort) ? undefined : writeQueryName<SortDirection>(DIRECTIONS, direction),
  })
}
