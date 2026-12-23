import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { hasAppAccess, isSessionUserAllowed } from '~~/server/members/session-access'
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

describe('hasAppAccess', () => {
  let testDb: TestDb

  beforeEach(async () => {
    testDb = await createTestDb()
  })

  afterEach(async () => {
    await testDb.cleanup()
  })

  async function seedMember(membershipStatus: 'active' | 'inactive') {
    const [member] = await testDb.db.insert(testDb.schema.users)
      .values({ email: `${membershipStatus}@example.com`, membershipStatus })
      .returning()
    return member!.id
  }

  it('follows the current status of the member, not that of others', async () => {
    const active = await seedMember('active')
    const inactive = await seedMember('inactive')

    expect(await hasAppAccess(testDb.db, active)).toBe(true)
    expect(await hasAppAccess(testDb.db, inactive)).toBe(false)
  })

  it('refuses a member who no longer exists', async () => {
    await seedMember('active')

    expect(await hasAppAccess(testDb.db, 4711)).toBe(false)
  })
})
