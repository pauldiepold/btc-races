import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { currentSessionUser, isSessionUserAllowed, loadSessionUser } from '~~/server/members/session-access'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

describe('isSessionUserAllowed', () => {
  it('lets an active member use their session', () => {
    expect(isSessionUserAllowed('active')).toBe(true)
  })

  it.each([
    ['an inactive member', 'inactive' as const],
    ['a member without a status', null],
    ['a member who no longer exists', undefined],
  ])('refuses %s', (_, status) => {
    expect(isSessionUserAllowed(status)).toBe(false)
  })
})

describe('currentSessionUser', () => {
  const stored = { email: 'kim@example.com', membershipStatus: 'active' as const, rolesOverride: null }
  const sessionUser = { id: 7, firstName: 'Kim', roles: ['coach' as const], isSuperuser: false, sections: ['Coaches', 'Lauf'], hasLadvStartpass: true }

  it('takes the coach role away from a running session', () => {
    const member = { ...stored, sections: ['Lauf'], hasLadvStartpass: 1 }

    expect(currentSessionUser(sessionUser, member))
      .toEqual({ id: 7, firstName: 'Kim', roles: [], isSuperuser: false, sections: ['Lauf'], hasLadvStartpass: true })
  })

  it('keeps the very same user while roles, sections and Startpass are unchanged', () => {
    const member = { ...stored, sections: ['Coaches', 'Lauf'], hasLadvStartpass: 1 }

    expect(currentSessionUser(sessionUser, member)).toBe(sessionUser)
  })

  it('replaces the user of a session from before there were several roles', () => {
    const { roles: _roles, isSuperuser: _isSuperuser, ...rest } = sessionUser
    const oldUser = { ...rest, role: 'admin' } as unknown as typeof sessionUser

    expect(currentSessionUser(oldUser, { ...stored, sections: ['Coaches', 'Lauf'], hasLadvStartpass: 1 }))
      .toMatchObject({ roles: ['coach'], isSuperuser: false })
  })

  it('ends the session of an inactive member even with roles set by hand', () => {
    const member = { ...stored, membershipStatus: 'inactive' as const, rolesOverride: ['board' as const], sections: [], hasLadvStartpass: 0 }

    expect(currentSessionUser(sessionUser, member)).toBeNull()
  })

  it.each([
    ['newly issued', false, 1, true],
    ['withdrawn', true, 0, false],
    ['no longer recorded', true, null, false],
  ])('takes over a Startpass that was %s', (_, before, startpass, expected) => {
    const member = { ...stored, sections: ['Coaches', 'Lauf'], hasLadvStartpass: startpass }

    expect(currentSessionUser({ ...sessionUser, hasLadvStartpass: before }, member))
      .toEqual({ ...sessionUser, hasLadvStartpass: expected })
  })

  it('treats a member without role, sections and Startpass like the login does', () => {
    const member = { ...stored, sections: null, hasLadvStartpass: null }

    expect(currentSessionUser(sessionUser, member)).toMatchObject({ roles: [], sections: [], hasLadvStartpass: false })
  })

  it.each([
    ['an inactive member', { ...stored, membershipStatus: 'inactive' as const, sections: ['Coaches', 'Lauf'], hasLadvStartpass: 1 }],
    ['a member who no longer exists', undefined],
  ])('has no user for %s', (_, member) => {
    expect(currentSessionUser(sessionUser, member)).toBeNull()
  })
})

describe('loadSessionUser', () => {
  let testDb: TestDb

  beforeEach(async () => {
    testDb = await createTestDb()
  })

  afterEach(async () => {
    await testDb.cleanup()
  })

  type NewMember = Partial<typeof testDb.schema.users.$inferInsert>

  /** Legt ein Mitglied an und gibt zurück, was seit dem Login in dessen Session steht. */
  async function seedMember(email: string, member: NewMember) {
    const [row] = await testDb.db.insert(testDb.schema.users).values({ email, ...member }).returning()
    return { id: row!.id, email, roles: [], isSuperuser: false, sections: ['Lauf'], hasLadvStartpass: false }
  }

  it('grants a newly assigned role to a running session, with a single query', async () => {
    await seedMember('other@example.com', { membershipStatus: 'active', rolesOverride: ['board'] })
    const sessionUser = await seedMember('kim@example.com', {
      membershipStatus: 'active', sections: ['Lauf', 'Coaches'],
    })
    const queriesBefore = testDb.queries.length

    expect(await loadSessionUser(testDb.db, sessionUser))
      .toEqual({ ...sessionUser, roles: ['coach'], sections: ['Lauf', 'Coaches'] })
    expect(testDb.queries.length - queriesBefore).toBe(1)
  })

  it('brings a newly issued Startpass into a running session, with a single query', async () => {
    const sessionUser = await seedMember('kim@example.com', {
      membershipStatus: 'active', sections: ['Lauf'], hasLadvStartpass: 1,
    })
    const queriesBefore = testDb.queries.length

    expect(await loadSessionUser(testDb.db, sessionUser)).toEqual({ ...sessionUser, hasLadvStartpass: true })
    expect(testDb.queries.length - queriesBefore).toBe(1)
  })

  it('keeps the very same user while nothing has changed', async () => {
    const sessionUser = await seedMember('kim@example.com', {
      membershipStatus: 'active', sections: ['Lauf'],
    })

    expect(await loadSessionUser(testDb.db, sessionUser)).toBe(sessionUser)
  })

  it('has no user once the membership has ended, whatever the status of others', async () => {
    await seedMember('other@example.com', { membershipStatus: 'active' })
    const sessionUser = await seedMember('kim@example.com', { membershipStatus: 'inactive' })

    expect(await loadSessionUser(testDb.db, sessionUser)).toBeNull()
  })

  it('has no user when the member no longer exists', async () => {
    const sessionUser = await seedMember('kim@example.com', { membershipStatus: 'active' })

    expect(await loadSessionUser(testDb.db, { ...sessionUser, id: 4711 })).toBeNull()
  })
})
