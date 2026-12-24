import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { CampaiContact } from '~~/server/external-apis/campai-contacts/contacts.service'
import type { AppDb } from '~~/server/events'
import { runSyncMembers } from '~~/server/utils/sync-members'
import { createTestDb, D1_MAX_PARAMS, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  vi.restoreAllMocks()
  await testDb.cleanup()
})

type SeedUser = Partial<typeof import('~~/server/db/schema').users.$inferInsert>

/** `campaiId` ist zugleich der lokale Teil der E-Mail. */
async function seedMembers(campaiIds: string[], values: SeedUser = {}) {
  await testDb.db.insert(testDb.schema.users).values(
    campaiIds.map(campaiId => ({ email: `${campaiId}@example.com`, campaiId, membershipStatus: 'active' as const, ...values })),
  )
}

function contact(id: string, email: string | null = `${id}@example.com`): CampaiContact {
  return { _id: id, personal: {}, communication: { email }, membership: {} }
}

function campai(contacts: CampaiContact[]) {
  return { getActiveMembers: async () => contacts }
}

async function inactiveEmails(): Promise<string[]> {
  const users = await testDb.db.query.users.findMany()
  return users.filter(u => u.membershipStatus === 'inactive').map(u => u.email).sort()
}

function ids(prefix: string, length: number): string[] {
  return Array.from({ length }, (_, i) => `${prefix}${i}`)
}

describe('runSyncMembers', () => {
  it('deactivates only the member missing in Campai, within the D1 parameter limit for more than 100 active members', async () => {
    const staying = ids('m', 205)
    await seedMembers([...staying, 'left'])
    testDb.queries.length = 0

    const { stats } = await runSyncMembers(db, campai(staying.map(id => contact(id))))

    const paramCounts = testDb.queries.map(q => q.params.length)
    expect(Math.max(...paramCounts)).toBeLessThanOrEqual(D1_MAX_PARAMS)
    expect(await inactiveEmails()).toEqual(['left@example.com'])
    expect(stats).toMatchObject({ created: 0, updated: 205, skipped: 0, deactivated: 1 })
  })

  it('deactivates more than 100 missing members within the D1 parameter limit', async () => {
    const left = ids('left', 205)
    await seedMembers(['stays', ...left])
    testDb.queries.length = 0

    const { stats } = await runSyncMembers(db, campai([contact('stays')]), { confirmedDeactivations: 205 })

    const paramCounts = testDb.queries.map(q => q.params.length)
    expect(Math.max(...paramCounts)).toBeLessThanOrEqual(D1_MAX_PARAMS)
    expect(await inactiveEmails()).toEqual(left.map(id => `${id}@example.com`).sort())
    expect(stats.deactivated).toBe(205)
  })

  it.each(['active', 'inactive'] as const)('keeps the status of a member without email in Campai (%s)', async (membershipStatus) => {
    await seedMembers(['stays'])
    await seedMembers(['no-email'], { membershipStatus })

    const { stats } = await runSyncMembers(db, campai([contact('stays'), contact('no-email', null)]))

    expect(await inactiveEmails()).toEqual(membershipStatus === 'inactive' ? ['no-email@example.com'] : [])
    expect(stats).toMatchObject({ updated: 1, skipped: 1, deactivated: 0 })
  })

  it('still updates role, sections and sync time of a member without email in Campai', async () => {
    await seedMembers(['coach'], { role: 'admin', sections: ['Coaches'] })

    await runSyncMembers(db, campai([{ ...contact('coach', null), membership: { sections: ['Lauf'] } }]))

    const [coach] = await testDb.db.query.users.findMany()
    expect(coach).toMatchObject({ email: 'coach@example.com', membershipStatus: 'active', role: 'member', sections: ['Lauf'] })
    expect(coach!.lastSyncedAt).not.toBeNull()
  })

  it('leaves members without campaiId untouched', async () => {
    await seedMembers(['stays', 'left'])
    await testDb.db.insert(testDb.schema.users).values({ email: 'local@example.com', membershipStatus: 'active' })

    await runSyncMembers(db, campai([contact('stays')]), { confirmedDeactivations: 1 })

    expect(await inactiveEmails()).toEqual(['left@example.com'])
    const local = (await testDb.db.query.users.findMany()).find(u => u.email === 'local@example.com')
    expect(local).toMatchObject({ membershipStatus: 'active', lastSyncedAt: null })
  })

  it('deactivates nobody when Campai returns an empty list', async () => {
    await seedMembers(['m1', 'm2'])

    const { status, stats } = await runSyncMembers(db, campai([]))

    expect(await inactiveEmails()).toEqual([])
    expect(status).toBe('empty')
    expect(stats.deactivated).toBe(0)
  })

  it('deactivates nobody when fetching from Campai fails', async () => {
    await seedMembers(['m1', 'm2'])
    const source = {
      getActiveMembers: async () => {
        throw new Error('Campai down')
      },
    }

    await expect(runSyncMembers(db, source)).rejects.toThrow('Campai down')

    expect(await inactiveEmails()).toEqual([])
  })

  it('creates new members and reactivates returning ones', async () => {
    await seedMembers(['returning'], { membershipStatus: 'inactive' })

    const { status, stats } = await runSyncMembers(db, campai([contact('returning'), contact('new')]))

    const users = await testDb.db.query.users.findMany()
    expect(users.map(u => [u.email, u.membershipStatus])).toEqual([
      ['returning@example.com', 'active'],
      ['new@example.com', 'active'],
    ])
    expect(status).toBe('completed')
    expect(stats).toMatchObject({ created: 1, updated: 1, deactivated: 0 })
  })

  it('keeps refreshing the sync time of members who left earlier', async () => {
    const longAgo = new Date('2026-01-01T00:00:00Z')
    await seedMembers(['stays'])
    await seedMembers(['left-earlier'], { membershipStatus: 'inactive', lastSyncedAt: longAgo })

    await runSyncMembers(db, campai([contact('stays')]))

    const left = (await testDb.db.query.users.findMany()).find(u => u.campaiId === 'left-earlier')
    expect(left!.membershipStatus).toBe('inactive')
    expect(left!.lastSyncedAt!.getTime()).toBeGreaterThan(longAgo.getTime())
  })

  describe('emergency brake', () => {
    it('deactivates 10 missing of 100 active members', async () => {
      const staying = ids('m', 90)
      await seedMembers([...staying, ...ids('left', 10)])

      const { stats } = await runSyncMembers(db, campai(staying.map(id => contact(id))))

      expect(await inactiveEmails()).toHaveLength(10)
      expect(stats).toMatchObject({ deactivated: 10, notDeactivated: 0 })
    })

    it('deactivates nobody when 11 of 100 active members are missing, but still creates and updates', async () => {
      const staying = ids('m', 89)
      await seedMembers([...staying, ...ids('left', 11)])

      const { status, stats } = await runSyncMembers(db, campai([...staying, ...ids('new', 20)].map(id => contact(id))))

      expect(await inactiveEmails()).toEqual([])
      expect(status).toBe('braked')
      expect(stats).toMatchObject({ created: 20, updated: 89, deactivated: 0, notDeactivated: 11 })
    })

    it('lets a superuser deactivate the number of members they confirmed', async () => {
      const staying = ids('m', 89)
      await seedMembers([...staying, ...ids('left', 11)])

      const { stats } = await runSyncMembers(db, campai(staying.map(id => contact(id))), { confirmedDeactivations: 11 })

      expect(await inactiveEmails()).toHaveLength(11)
      expect(stats).toMatchObject({ deactivated: 11, notDeactivated: 0 })
    })

    it('still brakes when more members are missing than were confirmed', async () => {
      const staying = ids('m', 88)
      await seedMembers([...staying, ...ids('left', 12)])

      const { stats } = await runSyncMembers(db, campai(staying.map(id => contact(id))), { confirmedDeactivations: 11 })

      expect(await inactiveEmails()).toEqual([])
      expect(stats).toMatchObject({ deactivated: 0, notDeactivated: 12 })
    })

    it('deactivates nobody on an empty list, even when confirmed', async () => {
      await seedMembers(['m1', 'm2'])

      const { status, stats } = await runSyncMembers(db, campai([]), { confirmedDeactivations: 2 })

      expect(await inactiveEmails()).toEqual([])
      expect(status).toBe('empty')
      expect(stats).toMatchObject({ deactivated: 0, notDeactivated: 0 })
    })

    it('counts only members who were active before, for the limit and for the result', async () => {
      const staying = ids('m', 90)
      await seedMembers([...staying, ...ids('left', 10)])
      await seedMembers(ids('left-earlier', 30), { membershipStatus: 'inactive' })

      const { stats } = await runSyncMembers(db, campai(staying.map(id => contact(id))))

      expect(stats).toMatchObject({ deactivated: 10, notDeactivated: 0 })
    })

    it('keeps the old sync time of missing active members, so they stay recognisable', async () => {
      const longAgo = new Date('2026-01-01T00:00:00Z')
      await seedMembers(['stays', 'missing'], { lastSyncedAt: longAgo })
      await seedMembers(['left-earlier'], { membershipStatus: 'inactive', lastSyncedAt: longAgo })

      await runSyncMembers(db, campai([contact('stays')]))

      const users = await testDb.db.query.users.findMany()
      const unseen = users.filter(u => u.lastSyncedAt!.getTime() === longAgo.getTime())
      expect(unseen.map(u => u.campaiId)).toEqual(['missing'])
    })
  })
})
