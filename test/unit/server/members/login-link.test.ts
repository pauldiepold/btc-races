import { inspect } from 'node:util'
import { sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createLoginLink, loginLinkUrl, redeemLoginLink } from '~~/server/members/login-link'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { seedUser, type UserValues } from '../../../helpers/seed-user'

const MINUTE = 60 * 1000

function seedKim(testDb: TestDb, member: UserValues = {}): Promise<number> {
  return seedUser(testDb, { email: 'kim@example.com', firstName: 'Kim', lastName: 'Lauf', ...member })
}

describe('redeemLoginLink', () => {
  let testDb: TestDb

  beforeEach(async () => {
    testDb = await createTestDb()
  })

  afterEach(async () => {
    await testDb.cleanup()
  })

  const sendLink = (token: string, userId: number, validFor = 15 * MINUTE) =>
    testDb.db.insert(testDb.schema.authTokens).values({ token, userId, expiresAt: new Date(Date.now() + validFor) })

  async function lastLoginOf(id: number) {
    const member = await testDb.db.query.users.findFirst({ where: (users, { eq }) => eq(users.id, id) })
    return member!.lastLoginAt
  }

  it('logs a member in with a valid link', async () => {
    const id = await seedKim(testDb, { rolesOverride: ['coach'], sections: ['Lauf'], avatarSmall: 'base64', hasLadvStartpass: 1, birthday: new Date('1990-05-17'), gender: 'w' })
    await sendLink('valid', id)

    expect(await redeemLoginLink(testDb.db, 'valid')).toEqual({
      status: 'valid',
      user: {
        id,
        email: 'kim@example.com',
        firstName: 'Kim',
        lastName: 'Lauf',
        roles: ['coach'],
        isSuperuser: false,
        sections: ['Lauf'],
        avatarUrl: `/api/avatar/${id}`,
        hasLadvStartpass: true,
        birthYear: 1990,
        gender: 'w',
      },
    })
  })

  it('works only once', async () => {
    await sendLink('once', await seedKim(testDb))

    expect(await redeemLoginLink(testDb.db, 'once')).toMatchObject({ status: 'valid' })
    expect(await redeemLoginLink(testDb.db, 'once')).toEqual({ status: 'expired' })
  })

  it('logs in only once when a link is opened twice at the same moment', async () => {
    await sendLink('twice', await seedKim(testDb))

    const results = await Promise.all([redeemLoginLink(testDb.db, 'twice'), redeemLoginLink(testDb.db, 'twice')])
    expect(results.map(({ status }) => status).sort()).toEqual(['expired', 'valid'])
  })

  it('leaves the other links of a member untouched', async () => {
    const id = await seedKim(testDb)
    await sendLink('first', id)
    await sendLink('second', id)
    await redeemLoginLink(testDb.db, 'first')

    expect(await redeemLoginLink(testDb.db, 'second')).toMatchObject({ status: 'valid' })
  })

  it.each([
    ['an expired link', 'old'],
    ['an invented link', 'invented'],
    ['a link without a token', ''],
  ])('refuses %s', async (_, token) => {
    const id = await seedKim(testDb)
    await sendLink('old', id, -MINUTE)
    await sendLink('current', id)

    expect(await redeemLoginLink(testDb.db, token)).toEqual({ status: 'expired' })
  })

  it.each([
    ['inactive', 'inactive' as const],
    ['unknown', null],
  ])('tells a member whose membership is %s, without logging them in', async (_, membershipStatus) => {
    const id = await seedKim(testDb, { membershipStatus })
    await sendLink('valid', id)

    expect(await redeemLoginLink(testDb.db, 'valid')).toEqual({ status: 'inactive' })
    expect(await lastLoginOf(id)).toBeNull()
  })

  it('does not tell an inactive member anything for an expired link', async () => {
    await sendLink('old', await seedKim(testDb, { membershipStatus: 'inactive' }), -MINUTE)

    expect(await redeemLoginLink(testDb.db, 'old')).toEqual({ status: 'expired' })
  })

  it('remembers the last login of the member, and of nobody else', async () => {
    const other = await seedKim(testDb, { email: 'other@example.com' })
    const id = await seedKim(testDb)
    await sendLink('valid', id)
    const before = Math.floor(Date.now() / 1000) * 1000

    await redeemLoginLink(testDb.db, 'valid')

    expect((await lastLoginOf(id))!.getTime()).toBeGreaterThanOrEqual(before)
    expect(await lastLoginOf(other)).toBeNull()
  })
  it('logs in, still only once, when the last login cannot be saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => log.mockRestore())
    const id = await seedKim(testDb)
    await sendLink('valid', id)
    await testDb.db.run(sql`
      CREATE TRIGGER last_login_fails BEFORE UPDATE OF last_login_at ON users
      BEGIN SELECT RAISE(ABORT, 'database is busy'); END
    `)

    expect(await redeemLoginLink(testDb.db, 'valid')).toMatchObject({ status: 'valid', user: { id } })
    expect(await redeemLoginLink(testDb.db, 'valid')).toEqual({ status: 'expired' })
    expect(log).toHaveBeenCalledOnce()
    expect(inspect(log.mock.calls, { depth: null })).not.toContain('kim@example.com')
  })
})

describe('createLoginLink', () => {
  let testDb: TestDb

  beforeEach(async () => {
    testDb = await createTestDb()
  })

  afterEach(async () => {
    await testDb.cleanup()
  })

  const linkCount = () => testDb.db.$count(testDb.schema.authTokens)

  it.each(['kim@example.com', 'Kim@Example.com'])('gives an active member a link that logs them in (%s)', async (email) => {
    await seedKim(testDb, { membershipStatus: 'active' })

    const result = await createLoginLink(testDb.db, email)

    expect(result).toMatchObject({ status: 'created', member: { email: 'kim@example.com', firstName: 'Kim' } })
    const token = result.status === 'created' ? result.token : ''
    expect(await redeemLoginLink(testDb.db, token)).toMatchObject({ status: 'valid', user: { email: 'kim@example.com' } })
  })

  it('gives a link that expires after 15 minutes', async () => {
    await seedKim(testDb, { membershipStatus: 'active' })
    const result = await createLoginLink(testDb.db, 'kim@example.com')
    const token = result.status === 'created' ? result.token : ''

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 16 * MINUTE })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    expect(await redeemLoginLink(testDb.db, token)).toEqual({ status: 'expired' })
  })

  it.each([
    ['inactive', 'inactive' as const],
    ['unknown', null],
  ])('tells a member whose membership is %s, without creating a link', async (_, membershipStatus) => {
    await seedKim(testDb, { membershipStatus })

    expect(await createLoginLink(testDb.db, 'Kim@example.com')).toEqual({ status: 'inactive' })
    expect(await linkCount()).toBe(0)
  })

  it('does not know an address without a member, and creates no link', async () => {
    await seedKim(testDb, { membershipStatus: 'inactive' })

    expect(await createLoginLink(testDb.db, 'other@example.com')).toEqual({ status: 'unknown' })
    expect(await linkCount()).toBe(0)
  })
})

describe('loginLinkUrl', () => {
  const origin = 'https://races.example.com'
  const claimId = '3f1c2a9e-8b7d-4c6a-9e5f-1a2b3c4d5e6f'

  it('points to the link without any query when there is nothing to add', () => {
    expect(loginLinkUrl(origin, 'abc_123-x', {})).toBe('https://races.example.com/magic-link/abc_123-x')
  })

  it.each([
    ['a target after login', { redirect: '/events' }, '?redirect=%2Fevents'],
    ['a claim of the installed app', { claimId }, '?claim=3f1c2a9e-8b7d-4c6a-9e5f-1a2b3c4d5e6f'],
    ['both', { redirect: '/events', claimId }, '?redirect=%2Fevents&claim=3f1c2a9e-8b7d-4c6a-9e5f-1a2b3c4d5e6f'],
  ])('carries %s', (_, options, query) => {
    expect(loginLinkUrl(origin, 'abc', options)).toBe(`https://races.example.com/magic-link/abc${query}`)
  })

  it('encodes special characters of the target', () => {
    expect(loginLinkUrl(origin, 'abc', { redirect: '/events?q=10 km&typ=Straße#top' }))
      .toBe('https://races.example.com/magic-link/abc?redirect=%2Fevents%3Fq%3D10+km%26typ%3DStra%C3%9Fe%23top')
  })
})
