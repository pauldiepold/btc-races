import { describe, expect, it } from 'vitest'
import { emptyMemberFilter, filterMembers, memberFilterQuery, parseMemberFilter, toggleMemberSort, type MemberFilter } from '~~/shared/utils/member-filter'

const filter = (changes: Partial<MemberFilter>): MemberFilter => ({ ...emptyMemberFilter, ...changes })

describe('filterMembers', () => {
  const members = [
    { firstName: 'Clara', lastName: 'Neuhaus', email: 'clara.neuhaus@example.org' },
    { firstName: 'Ben', lastName: 'Kastner', email: 'laufen@example.com' },
    { firstName: null, lastName: null, email: 'ohne.namen@example.org' },
  ]
  const emails = (search: string) => filterMembers(members, filter({ search })).map(m => m.email)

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
  ])('names only what differs from the default: %o', (query, changes) => {
    expect(memberFilterQuery(filter(changes))).toEqual(query)
    expect(parseMemberFilter(query)).toEqual(filter(changes))
  })

  it('drops unknown values silently', () => {
    expect(parseMemberFilter({ sortierung: 'alter', richtung: 'quer', suche: null })).toEqual(emptyMemberFilter)
    expect(parseMemberFilter({ sortierung: 'login', richtung: 'quer' })).toEqual(filter({ sort: 'lastLoginAt', direction: 'desc' }))
  })
})
