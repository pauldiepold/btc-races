import { describe, expect, it } from 'vitest'
import type { MemberAdminOverviewItem } from '~~/shared/types/members'
import { inactiveMatchesLabel, memberFacts, memberName, memberRowDetails } from '~~/shared/utils/member-list'

// 00:30 Uhr am 24. Dezember in Berlin, in UTC noch der 23.
const NOW = new Date('2026-12-23T23:30:00Z')

function member(changes: Partial<MemberAdminOverviewItem> = {}): MemberAdminOverviewItem {
  return {
    id: 1,
    firstName: 'Clara',
    lastName: 'Neuhaus',
    email: 'clara.neuhaus@example.org',
    avatarUrl: null,
    role: 'member',
    membershipStatus: 'active',
    membershipNumber: '1049',
    sections: ['Laufen'],
    hasLadvStartpass: true,
    syncState: 'synced',
    lastSyncedAt: '2026-12-23T05:00:00Z',
    lastLoginAt: '2026-12-15T10:00:00Z',
    pushDeviceCount: 2,
    registrationCount: 2,
    ...changes,
  }
}

describe('memberName', () => {
  it('falls back to the email when there is no name', () => {
    expect(memberName(member())).toBe('Clara Neuhaus')
    expect(memberName(member({ firstName: null }))).toBe('Neuhaus')
    expect(memberName(member({ firstName: null, lastName: null }))).toBe('clara.neuhaus@example.org')
  })
})

describe('inactiveMatchesLabel', () => {
  it('knows singular and plural', () => {
    expect(inactiveMatchesLabel(1)).toBe('1 inaktives Mitglied passt auch')
    expect(inactiveMatchesLabel(3)).toBe('3 inaktive Mitglieder passen auch')
  })
})

describe('memberRowDetails', () => {
  const texts = (changes: Partial<MemberAdminOverviewItem>) => memberRowDetails(member(changes), NOW).map(d => d.text)

  it('shows only login and registrations in the normal case', () => {
    expect(texts({})).toEqual(['Login vor 9 Tagen', '2 Anmeldungen'])
  })

  it('names role and oddities before the login', () => {
    expect(memberRowDetails(member({ role: 'superuser', membershipStatus: 'inactive', syncState: 'stale' }), NOW)).toEqual([
      { text: 'Superuser', kind: 'role' },
      { text: 'Inaktiv', kind: 'inactive' },
      { text: 'Sync veraltet', kind: 'warning' },
      { text: 'Login vor 9 Tagen', kind: 'normal' },
      { text: '2 Anmeldungen', kind: 'normal' },
    ])
    expect(texts({ role: 'admin', syncState: 'never' }).slice(0, 2)).toEqual(['Admin', 'Nicht in Campai'])
  })

  it.each([
    ['2026-12-23T23:10:00Z', 'Login heute'],
    ['2026-12-23T22:50:00Z', 'Login gestern'],
    ['2026-12-22T12:00:00Z', 'Login vor 2 Tagen'],
    ['2026-12-11T12:00:00Z', 'Login vor 13 Tagen'],
    ['2026-12-10T12:00:00Z', 'Login am 10. Dez. 2026'],
    [null, 'Noch nie eingeloggt'],
  ])('tells the login at %s in Berlin calendar days', (lastLoginAt, expected) => {
    expect(texts({ lastLoginAt })[0]).toBe(expected)
  })

  it('leaves out registrations when there are none', () => {
    expect(texts({ registrationCount: 1 })).toContain('1 Anmeldung')
    expect(texts({ registrationCount: 0 })).toEqual(['Login vor 9 Tagen'])
  })
})

describe('memberFacts', () => {
  const facts = (changes: Partial<MemberAdminOverviewItem>) =>
    Object.fromEntries(memberFacts(member(changes)).map(({ label, value }) => [label, value]))

  it('lists everything about a member, all sections included', () => {
    expect(memberFacts(member({ role: 'admin', sections: ['Laufen', 'Coaches'] }))).toEqual([
      { label: 'Rolle', value: 'Admin' },
      { label: 'Letzter Login', value: '15. Dez. 2026' },
      { label: 'Push', value: '2 Geräte' },
      { label: 'Startpass', value: 'Ja' },
      { label: 'Sektionen', value: 'Laufen, Coaches' },
      { label: 'Mitglied Nr.', value: '1049' },
      { label: 'Letzter Sync', value: '23. Dez. 2026' },
    ])
  })

  it('says what is missing', () => {
    expect(facts({
      lastLoginAt: null, pushDeviceCount: 0, hasLadvStartpass: false, sections: null, membershipNumber: null, syncState: 'never', lastSyncedAt: null,
    })).toEqual({
      'Rolle': 'Mitglied',
      'Letzter Login': 'Noch nie',
      'Push': 'Aus',
      'Startpass': 'Nein',
      'Sektionen': '–',
      'Mitglied Nr.': '–',
      'Letzter Sync': 'Noch nie',
    })
  })

  it('names the membership only when it is inactive, and an outdated sync', () => {
    expect(facts({})).not.toHaveProperty('Mitgliedschaft')
    expect(facts({ membershipStatus: 'inactive', syncState: 'stale' })).toMatchObject({
      'Mitgliedschaft': 'Inaktiv',
      'Letzter Sync': '23. Dez. 2026, veraltet',
    })
  })
})
