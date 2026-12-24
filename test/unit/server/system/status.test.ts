import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { CampaiContact } from '~~/server/external-apis/campai-contacts/contacts.service'
import { getSystemStatus } from '~~/server/system/status'
import { backfillEventThreads, type AppDb } from '~~/server/threads'
import { runSyncMembers } from '~~/server/utils/sync-members'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

const EARLIER = new Date('2026-12-20T05:12:00Z')
const LAST_NIGHT = new Date('2026-12-23T05:12:00Z')
const MORNING_AFTER = new Date('2026-12-24T07:00:00Z')

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.useFakeTimers({ toFake: ['Date'], now: MORNING_AFTER })
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  await testDb.cleanup()
})

type UserValues = Partial<typeof import('~~/server/db/schema').users.$inferInsert>

/** `campaiId` ist zugleich der lokale Teil der E-Mail. */
async function seedMembers(campaiIds: string[], values: UserValues = {}) {
  return testDb.db.insert(testDb.schema.users).values(
    campaiIds.map(campaiId => ({ email: `${campaiId}@example.com`, campaiId, membershipStatus: 'active' as const, ...values })),
  ).returning()
}

function ids(prefix: string, length: number): string[] {
  return Array.from({ length }, (_, i) => `${prefix}${i}`)
}

async function syncAt(at: Date, campaiIds: string[], options = {}) {
  vi.setSystemTime(at)
  const contacts = campaiIds.map((id): CampaiContact => ({ _id: id, personal: {}, communication: { email: `${id}@example.com` }, membership: {} }))
  await runSyncMembers(db, { getActiveMembers: async () => contacts }, options)
  vi.setSystemTime(MORNING_AFTER)
}

const status = (isSuperuser = true) => getSystemStatus(db, { isSuperuser })

describe('getSystemStatus', () => {
  it('reports nothing for an empty database', async () => {
    expect(await status()).toEqual({
      lastMemberSync: null,
      missingMembers: 0,
      lastLadvSync: null,
      avatars: { loaded: 0, pending: [] },
      superuser: { eventsWithoutThread: 0, push: { members: 0, devices: 0 } },
    })
  })

  it('reports the latest Campai sync and the latest LADV sync', async () => {
    await seedMembers(['a'], { lastSyncedAt: LAST_NIGHT })
    await seedMembers(['b'], { lastSyncedAt: EARLIER })
    await testDb.db.insert(testDb.schema.events).values([
      { name: 'A', type: 'ladv', ladvLastSync: EARLIER },
      { name: 'B', type: 'ladv', ladvLastSync: LAST_NIGHT },
      { name: 'C', type: 'training' },
    ])

    expect(await status()).toMatchObject({
      lastMemberSync: LAST_NIGHT.toISOString(),
      lastLadvSync: LAST_NIGHT.toISOString(),
    })
  })

  describe('emergency brake of the last Campai sync', () => {
    it('still reports the missing members the day after', async () => {
      const staying = ids('m', 89)
      await seedMembers([...staying, ...ids('missing', 11)], { lastSyncedAt: EARLIER })

      await syncAt(LAST_NIGHT, staying)

      expect((await status()).missingMembers).toBe(11)
    })

    it('reports them even if as many members joined or returned in the same run', async () => {
      const staying = ids('m', 89)
      await seedMembers([...staying, ...ids('missing', 11)], { lastSyncedAt: EARLIER })
      await seedMembers(ids('returning', 30), { membershipStatus: 'inactive', lastSyncedAt: EARLIER })

      await syncAt(LAST_NIGHT, [...staying, ...ids('returning', 30), ...ids('new', 30)])

      expect((await status()).missingMembers).toBe(11)
    })

    it('counts missing members who were never synced before', async () => {
      await seedMembers(['stays', 'missing'])

      await syncAt(LAST_NIGHT, ['stays'])

      expect((await status()).missingMembers).toBe(1)
    })

    it('reports nobody once the members were deactivated', async () => {
      const staying = ids('m', 89)
      await seedMembers([...staying, ...ids('missing', 11)], { lastSyncedAt: EARLIER })
      await syncAt(EARLIER, staying)

      await syncAt(LAST_NIGHT, staying, { confirmedDeactivations: 11 })

      expect((await status()).missingMembers).toBe(0)
    })

    it('reports nobody after a run within the limit', async () => {
      const staying = ids('m', 90)
      await seedMembers([...staying, ...ids('left', 10)], { lastSyncedAt: EARLIER })

      await syncAt(LAST_NIGHT, staying)

      expect((await status()).missingMembers).toBe(0)
    })

    it('does not mistake a run that is unfinished or broke off for the brake', async () => {
      await seedMembers(['done'], { lastSyncedAt: LAST_NIGHT })
      await seedMembers(['not-reached'], { lastSyncedAt: EARLIER })
      await seedMembers(['left-earlier'], { membershipStatus: 'inactive', lastSyncedAt: EARLIER })

      expect((await status()).missingMembers).toBe(0)
    })

    it('ignores members without a Campai id', async () => {
      await seedMembers(['a'], { lastSyncedAt: LAST_NIGHT })
      await testDb.db.insert(testDb.schema.users).values({ email: 'local@example.com', membershipStatus: 'active' })

      expect((await status()).missingMembers).toBe(0)
    })
  })

  describe('avatars', () => {
    it('separates loaded avatars from missing and outdated ones', async () => {
      const avatarUrl = 'https://campai.example/avatar'
      await seedMembers(['loaded'], { avatarUrl, avatarSmall: 'x' })
      const [outdated] = await seedMembers(['outdated'], { avatarUrl, avatarSmall: 'x', avatarNeedsResync: 1, firstName: 'Anna', lastName: 'Zander' })
      const [missing] = await seedMembers(['missing'], { avatarUrl, firstName: 'Bernd', lastName: 'Adler' })

      expect((await status()).avatars).toEqual({
        loaded: 1,
        pending: [
          { id: missing!.id, firstName: 'Bernd', lastName: 'Adler', outdated: false },
          { id: outdated!.id, firstName: 'Anna', lastName: 'Zander', outdated: true },
        ],
      })
    })

    it('ignores members without an avatar in Campai', async () => {
      await seedMembers(['empty'], { avatarUrl: '' })
      await seedMembers(['none'], { avatarUrl: null })

      expect((await status()).avatars).toEqual({ loaded: 0, pending: [] })
    })
  })

  describe('numbers for superusers', () => {
    it('counts events without comments area until they were created', async () => {
      await testDb.db.insert(testDb.schema.events).values([{ name: 'A', type: 'training' }, { name: 'B', type: 'social' }])
      expect((await status()).superuser?.eventsWithoutThread).toBe(2)

      await backfillEventThreads({ db })

      expect((await status()).superuser?.eventsWithoutThread).toBe(0)
    })

    it('counts members and devices with push', async () => {
      const [a, b] = await seedMembers(['a', 'b', 'c'])
      const device = (userId: number, endpoint: string) => ({ userId, endpoint, keysAuth: 'x', keysP256dh: 'x' })
      await testDb.db.insert(testDb.schema.pushSubscriptions).values([device(a!.id, '1'), device(a!.id, '2'), device(b!.id, '3')])

      expect((await status()).superuser?.push).toEqual({ members: 2, devices: 3 })
    })

    it('leaves them out for admins', async () => {
      expect((await status(false)).superuser).toBeNull()
    })
  })
})
