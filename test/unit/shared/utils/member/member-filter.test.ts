import { describe, expect, it } from 'vitest'
import {
  activeMemberFilters,
  activeQuickFilters,
  emptyMemberFilter,
  filterMembers,
  hiddenInactiveCount,
  memberFilterQuery,
  parseMemberFilter,
  toggleMemberFilter,
  toggleMemberSort,
  type FilterableMember,
  type MemberFilter,
} from '~~/shared/utils/member/member-filter'

const filter = (changes: Partial<MemberFilter>): MemberFilter => ({ ...emptyMemberFilter, ...changes })

// 00:30 Uhr am 24. Dezember in Berlin, in UTC noch der 23.
const NOW = new Date('2026-12-23T23:30:00Z')

function member(changes: Partial<FilterableMember> = {}): FilterableMember {
  return {
    firstName: 'Clara',
    lastName: 'Neuhaus',
    email: 'clara.neuhaus@example.org',
    roles: [],
    isSuperuser: false,
    rolesOverride: null,
    membershipStatus: 'active',
    hasLadvStartpass: true,
    pushDeviceCount: 1,
    lastLoginAt: '2026-12-20T10:00:00Z',
    registrationCount: 1,
    syncState: 'synced',
    ...changes,
  }
}

describe('filterMembers', () => {
  const members = [
    member(),
    member({ firstName: 'Ben', lastName: 'Kastner', email: 'laufen@example.com' }),
    member({ firstName: null, lastName: null, email: 'ohne.namen@example.org' }),
  ]
  const emails = (search: string) => filterMembers(members, filter({ search }), NOW).map(m => m.email)

  it('shows everyone without a search', () => {
    expect(emails('  ')).toHaveLength(3)
  })

  it.each([
    ['first name, ignoring case', 'cLARA', ['clara.neuhaus@example.org']],
    ['last name before first name', 'kastner ben', ['laufen@example.com']],
    ['email', 'example.org', ['clara.neuhaus@example.org', 'ohne.namen@example.org']],
    ['a word followed by a blank from the keyboard', 'Neuhaus ', ['clara.neuhaus@example.org']],
    ['nobody when one word is missing', 'clara kastner', []],
  ])('finds by %s', (_, search, expected) => {
    expect(emails(search)).toEqual(expected)
  })

  const matches = (changes: Partial<MemberFilter>, fields: Partial<FilterableMember>) =>
    filterMembers([member(fields)], filter(changes), NOW).length === 1

  it('shows only active members unless the status says otherwise', () => {
    const shown = (membershipStatus: MemberFilter['membershipStatus']) =>
      (['active', 'inactive', null] as const).filter(status => matches({ membershipStatus }, { membershipStatus: status }))

    expect(shown(emptyMemberFilter.membershipStatus)).toEqual(['active'])
    // Ohne Status gilt jemand wie überall als inaktiv.
    expect(shown('inactive')).toEqual(['inactive', null])
    expect(shown('all')).toEqual(['active', 'inactive', null])
  })

  it('finds people with both roles under each of them, superusers only under their roles', () => {
    const people: Record<string, Partial<FilterableMember>> = {
      none: {}, coach: { roles: ['coach'] }, board: { roles: ['board'] }, both: { roles: ['coach', 'board'] }, superuser: { isSuperuser: true },
    }
    const shown = (role: MemberFilter['role']) => Object.keys(people).filter(name => matches({ role }, people[name]!))
    expect(shown('coach')).toEqual(['coach', 'both'])
    expect(shown('board')).toEqual(['board', 'both'])
    expect(shown('none')).toEqual(['none'])
  })

  it.each<[Partial<MemberFilter>, Partial<FilterableMember>, Partial<FilterableMember>]>([
    [{ startpass: 'with' }, { hasLadvStartpass: true }, { hasLadvStartpass: false }],
    [{ startpass: 'without' }, { hasLadvStartpass: false }, { hasLadvStartpass: true }],
    [{ push: 'on' }, { pushDeviceCount: 1 }, { pushDeviceCount: 0 }],
    [{ push: 'off' }, { pushDeviceCount: 0 }, { pushDeviceCount: 1 }],
    [{ registrations: 'with' }, { registrationCount: 1 }, { registrationCount: 0 }],
    [{ registrations: 'without' }, { registrationCount: 0 }, { registrationCount: 1 }],
    [{ sync: 'synced' }, { syncState: 'synced' }, { syncState: 'stale' }],
    [{ sync: 'stale' }, { syncState: 'stale' }, { syncState: 'never' }],
    [{ sync: 'never' }, { syncState: 'never' }, { syncState: 'synced' }],
    // Auch „nur Mitglied“ kann von Hand festgelegt sein.
    [{ roleSource: 'manual' }, { rolesOverride: [] }, { rolesOverride: null }],
    [{ roleSource: 'campai' }, { rolesOverride: null }, { rolesOverride: ['coach'] }],
  ])('%o shows %o but not %o', (changes, shown, hidden) => {
    expect(matches(changes, shown)).toBe(true)
    expect(matches(changes, hidden)).toBe(false)
  })

  // Kalendertage in Berlin, passend zu „Login vor 7 Tagen“ in der Zeile.
  it.each<[string, string | null, MemberFilter['lastLogin'][]]>([
    ['today', '2026-12-23T23:05:00Z', ['7-days', '30-days']],
    ['7 days ago, early in the morning', '2026-12-16T23:05:00Z', ['7-days', '30-days']],
    ['8 days ago, late in the evening', '2026-12-16T22:55:00Z', ['30-days']],
    ['30 days ago, early in the morning', '2026-11-23T23:05:00Z', ['30-days']],
    ['31 days ago, late in the evening', '2026-11-23T22:55:00Z', ['longer']],
    ['never', null, ['never']],
  ])('knows the last login: %s', (_, lastLoginAt, expected) => {
    const options = ['7-days', '30-days', 'longer', 'never'] as const
    expect(options.filter(lastLogin => matches({ lastLogin }, { lastLoginAt }))).toEqual(expected)
  })

  it('applies all filters and the search together', () => {
    const changes: Partial<MemberFilter> = { role: 'coach', push: 'off', search: 'clara' }
    const fields: Partial<FilterableMember> = { roles: ['coach'], pushDeviceCount: 0 }
    expect(matches(changes, fields)).toBe(true)
    expect(matches(changes, { ...fields, roles: [] })).toBe(false)
    expect(matches(changes, { ...fields, pushDeviceCount: 1 })).toBe(false)
    expect(matches(changes, { ...fields, firstName: 'Ben', email: 'ben@example.org' })).toBe(false)
    expect(matches(changes, { ...fields, membershipStatus: 'inactive' })).toBe(false)
  })
})

describe('toggleMemberFilter', () => {
  it('holds one value per filter and removes it with the second tap', () => {
    const recent = toggleMemberFilter(filter({ search: 'ben', push: 'off' }), 'lastLogin', '7-days')
    expect(recent).toEqual(filter({ search: 'ben', push: 'off', lastLogin: '7-days' }))
    const never = toggleMemberFilter(recent, 'lastLogin', 'never')
    expect(never).toEqual(filter({ search: 'ben', push: 'off', lastLogin: 'never' }))
    expect(toggleMemberFilter(never, 'lastLogin', 'never')).toEqual(filter({ search: 'ben', push: 'off' }))
  })

  it('falls back to active members when the status is removed', () => {
    const inactive = toggleMemberFilter(emptyMemberFilter, 'membershipStatus', 'inactive')
    expect(inactive).toEqual(filter({ membershipStatus: 'inactive' }))
    expect(toggleMemberFilter(inactive, 'membershipStatus', 'inactive')).toEqual(emptyMemberFilter)
    expect(toggleMemberFilter(emptyMemberFilter, 'membershipStatus', 'active')).toEqual(emptyMemberFilter)
  })
})

describe('activeMemberFilters', () => {
  const keys = (changes: Partial<MemberFilter>) => activeMemberFilters(filter(changes)).map(({ key }) => key)

  it('counts neither the default status nor search and sorting', () => {
    expect(keys({ search: 'ben', sort: 'lastLoginAt', direction: 'desc' })).toEqual([])
  })

  it('counts every filter once, in the order of the sheet', () => {
    expect(keys({ sync: 'stale', membershipStatus: 'all', roleSource: 'manual', role: 'none' })).toEqual(['role', 'roleSource', 'membershipStatus', 'sync'])
    expect(keys({ membershipStatus: 'inactive' })).toEqual(['membershipStatus'])
  })
})

describe('activeQuickFilters', () => {
  it('follows the same filters as the sheet', () => {
    expect(activeQuickFilters(filter({ role: 'coach', push: 'off', lastLogin: 'never' }))).toEqual(['role', 'push', 'lastLogin'])
    expect(activeQuickFilters(filter({ role: 'board' }))).toEqual([])
    expect(activeQuickFilters(filter({ role: 'none', push: 'on', lastLogin: 'longer' }))).toEqual([])
  })
})

describe('hiddenInactiveCount', () => {
  const members = [
    member({ lastName: 'Kastner' }),
    member({ lastName: 'Kastner', membershipStatus: 'inactive' }),
    member({ lastName: 'Kastner', membershipStatus: null, pushDeviceCount: 0 }),
    member({ lastName: 'Lohse', membershipStatus: 'inactive' }),
  ]
  const count = (changes: Partial<MemberFilter>) => hiddenInactiveCount(members, filter(changes), NOW)

  it('counts inactive members that match the search, also next to active ones', () => {
    expect(count({ search: 'kastner' })).toBe(2)
    expect(count({ search: 'lohse' })).toBe(1)
    expect(count({ search: 'bergmann' })).toBe(0)
  })

  it('leaves out members that another filter hides as well', () => {
    expect(count({ search: 'kastner', push: 'on' })).toBe(1)
  })

  it('stays silent without a search and when the status was chosen', () => {
    expect(count({ search: ' ' })).toBe(0)
    expect(count({ search: 'kastner', membershipStatus: 'all' })).toBe(0)
    expect(count({ search: 'kastner', membershipStatus: 'inactive' })).toBe(0)
  })
})

describe('toggleMemberSort', () => {
  it('starts with A to Z for the name and with the highest value for everything else', () => {
    const byLogin = toggleMemberSort(emptyMemberFilter, 'lastLoginAt')
    expect(byLogin).toEqual(filter({ sort: 'lastLoginAt', direction: 'desc' }))
    expect(toggleMemberSort(byLogin, 'registrationCount')).toEqual(filter({ sort: 'registrationCount', direction: 'desc' }))
    expect(toggleMemberSort(byLogin, 'name')).toEqual(filter({ sort: 'name', direction: 'asc' }))
  })

  it('reverses the direction with every further tap and keeps the search', () => {
    const reversed = toggleMemberSort(filter({ search: 'ben' }), 'name')
    expect(reversed).toEqual(filter({ search: 'ben', sort: 'name', direction: 'desc' }))
    expect(toggleMemberSort(reversed, 'name')).toEqual(filter({ search: 'ben', sort: 'name', direction: 'asc' }))
  })
})

describe('address of the member list', () => {
  it('stays empty for the default', () => {
    expect(memberFilterQuery(emptyMemberFilter)).toEqual({})
    expect(parseMemberFilter({})).toEqual(emptyMemberFilter)
  })

  it.each<[Record<string, string>, Partial<MemberFilter>]>([
    [{ suche: 'neuhaus' }, { search: 'neuhaus' }],
    [{ sortierung: 'login' }, { sort: 'lastLoginAt', direction: 'desc' }],
    [{ sortierung: 'anmeldungen', richtung: 'auf' }, { sort: 'registrationCount', direction: 'asc' }],
    [{ sortierung: 'push' }, { sort: 'pushDeviceCount', direction: 'desc' }],
    [{ sortierung: 'sync' }, { sort: 'lastSyncedAt', direction: 'desc' }],
    [{ richtung: 'ab' }, { sort: 'name', direction: 'desc' }],
    [{ rolle: 'coach' }, { role: 'coach' }],
    [{ rolle: 'vorstand' }, { role: 'board' }],
    [{ rolle: 'keine' }, { role: 'none' }],
    [{ 'rolle-aus': 'campai' }, { roleSource: 'campai' }],
    [{ 'rolle-aus': 'hand' }, { roleSource: 'manual' }],
    [{ status: 'inaktiv' }, { membershipStatus: 'inactive' }],
    [{ status: 'alle' }, { membershipStatus: 'all' }],
    [{ startpass: 'mit' }, { startpass: 'with' }],
    [{ startpass: 'ohne' }, { startpass: 'without' }],
    [{ push: 'an' }, { push: 'on' }],
    [{ push: 'aus' }, { push: 'off' }],
    [{ login: '7-tage' }, { lastLogin: '7-days' }],
    [{ login: '30-tage' }, { lastLogin: '30-days' }],
    [{ login: 'laenger-her' }, { lastLogin: 'longer' }],
    [{ login: 'nie' }, { lastLogin: 'never' }],
    [{ anmeldungen: 'mit' }, { registrations: 'with' }],
    [{ anmeldungen: 'ohne' }, { registrations: 'without' }],
    [{ sync: 'aktuell' }, { sync: 'synced' }],
    [{ sync: 'veraltet' }, { sync: 'stale' }],
    [{ sync: 'nie' }, { sync: 'never' }],
    [
      { rolle: 'coach', push: 'aus', login: 'nie', suche: 'ben', sortierung: 'push' },
      { role: 'coach', push: 'off', lastLogin: 'never', search: 'ben', sort: 'pushDeviceCount', direction: 'desc' },
    ],
  ])('names only what differs from the default: %o', (query, changes) => {
    expect(memberFilterQuery(filter(changes))).toEqual(query)
    expect(parseMemberFilter(query)).toEqual(filter(changes))
  })

  it('drops unknown values silently', () => {
    expect(parseMemberFilter({ sortierung: 'alter', richtung: 'quer', suche: null })).toEqual(emptyMemberFilter)
    expect(parseMemberFilter({ rolle: 'superuser', status: 'toString', push: null, login: '' })).toEqual(emptyMemberFilter)
    expect(parseMemberFilter({ status: 'weg', startpass: 'ohne' })).toEqual(filter({ startpass: 'without' }))
    expect(parseMemberFilter({ sortierung: 'login', richtung: 'quer' })).toEqual(filter({ sort: 'lastLoginAt', direction: 'desc' }))
  })
})
