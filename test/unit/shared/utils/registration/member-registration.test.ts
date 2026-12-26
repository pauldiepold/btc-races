import { describe, expect, it } from 'vitest'
import { memberCandidates } from '~~/shared/utils/registration/member-registration'

const member = (id: number, firstName: string | null, lastName: string | null, extra: { email?: string, hasLadvStartpass?: boolean } = {}) => ({
  id,
  firstName,
  lastName,
  email: extra.email ?? `member${id}@example.org`,
  hasLadvStartpass: extra.hasLadvStartpass ?? true,
})

describe('memberCandidates', () => {
  const members = [
    member(1, 'Kim', 'Albers'),
    member(2, 'Alex', 'Zander'),
    member(3, null, null, { email: 'jule@example.org' }),
  ]
  const names = (query: string) =>
    memberCandidates(members, { query, registrations: [], needsStartpass: false }).map(c => c.name)

  it('lists members alphabetically by the shown name, using the email without a name', () => {
    expect(names('')).toEqual(['Alex Zander', 'jule@example.org', 'Kim Albers'])
  })

  it('searches name and email, ignoring case and surrounding spaces', () => {
    expect(names('  ZAND ')).toEqual(['Alex Zander'])
    expect(names('member1@')).toEqual(['Kim Albers'])
    expect(names('kim albers')).toEqual(['Kim Albers'])
    expect(names('niemand')).toEqual([])
  })
})

describe('memberCandidates: who can be selected', () => {
  const candidate = (status: 'registered' | 'canceled' | 'maybe' | 'yes' | 'no' | null, { needsStartpass = false, hasLadvStartpass = true } = {}) =>
    memberCandidates([member(7, 'Kim', 'Albers', { hasLadvStartpass })], {
      query: '',
      registrations: status ? [{ userId: 7, status }] : [],
      needsStartpass,
    })[0]!

  it('allows members without a registration', () => {
    expect(candidate(null)).toMatchObject({ blocked: null, reactivates: false })
  })

  it.each(['registered', 'maybe', 'yes', 'no'] as const)('blocks members with status %s', (status) => {
    expect(candidate(status)).toMatchObject({ blocked: 'registered', reactivates: false })
  })

  it('allows canceled registrations and marks them as reactivation', () => {
    expect(candidate('canceled')).toMatchObject({ blocked: null, reactivates: true })
  })

  it('blocks members without Startpass only where one is needed, even if canceled', () => {
    expect(candidate(null, { hasLadvStartpass: false })).toMatchObject({ blocked: null })
    expect(candidate(null, { hasLadvStartpass: false, needsStartpass: true })).toMatchObject({ blocked: 'no-startpass' })
    expect(candidate('canceled', { hasLadvStartpass: false, needsStartpass: true })).toMatchObject({ blocked: 'no-startpass', reactivates: false })
  })
})
