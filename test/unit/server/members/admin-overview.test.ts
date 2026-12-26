import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { ClubRole } from '~~/shared/utils/permissions'
import { getMemberAdminOverview, getMemberRegistrations } from '~~/server/members/admin-overview'
import { encodeEventId } from '~~/server/utils/sqids'
import type { RegistrationStatus } from '~~/shared/utils/registration'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

const NOW = new Date('2026-05-30T12:00:00Z')

let testDb: TestDb
let db: TestDb['db']

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

type SeedUserOpts = {
  firstName?: string
  lastName?: string
  sections?: string[]
  rolesOverride?: ClubRole[]
  campaiId?: string | null
  lastSyncedAt?: Date | null
  membershipStatus?: 'active' | 'inactive'
}

let emailSeq = 0

async function seedUser(opts: SeedUserOpts = {}): Promise<number> {
  const { schema } = testDb
  const [user] = await db.insert(schema.users).values({
    email: `user${emailSeq++}@example.com`,
    firstName: opts.firstName ?? 'Test',
    lastName: opts.lastName ?? 'User',
    sections: opts.sections,
    rolesOverride: opts.rolesOverride,
    campaiId: opts.campaiId ?? null,
    lastSyncedAt: opts.lastSyncedAt ?? null,
    membershipStatus: opts.membershipStatus ?? 'active',
  }).returning()
  return user!.id
}

async function seedEvent(createdBy: number, opts: { name?: string, date?: string | null } = {}): Promise<number> {
  const { schema } = testDb
  const [event] = await db.insert(schema.events).values({
    type: 'ladv',
    name: opts.name ?? 'Test-Event',
    date: opts.date === undefined ? '2026-07-01' : opts.date,
    registrationDeadline: '2026-06-20',
    createdBy,
  }).returning()
  return event!.id
}

async function seedPushDevice(userId: number, endpoint: string): Promise<void> {
  const { schema } = testDb
  await db.insert(schema.pushSubscriptions).values({
    userId,
    endpoint,
    keysAuth: 'auth',
    keysP256dh: 'p256dh',
  })
}

async function seedRegistration(eventId: number, userId: number, status: RegistrationStatus = 'registered'): Promise<void> {
  const { schema } = testDb
  await db.insert(schema.registrations).values({ eventId, userId, status })
}

describe('getMemberAdminOverview', () => {
  it('tells the roles that apply apart from those in Campai', async () => {
    await seedUser({ sections: ['Coaches'], rolesOverride: ['board'] })

    expect((await getMemberAdminOverview(db, new Date()))[0]).toMatchObject({
      roles: ['board'], campaiRoles: ['coach'], rolesOverride: ['board'], isSuperuser: false,
    })
  })

  it('returns one item per user with derived sync state and zero counts', async () => {
    const userId = await seedUser({
      campaiId: 'c1',
      lastSyncedAt: new Date(NOW.getTime() - 60 * 60 * 1000), // 1h ago
    })

    const result = await getMemberAdminOverview(db, NOW)

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({
      id: userId,
      syncState: 'synced',
      pushDeviceCount: 0,
      registrationCount: 0,
    })
  })

  it('reports never for a member that was never synced from Campai', async () => {
    await seedUser({ campaiId: null })
    const [item] = await getMemberAdminOverview(db, NOW)
    expect(item!.syncState).toBe('never')
  })

  it('counts active push devices per member', async () => {
    const userId = await seedUser()
    await seedPushDevice(userId, 'https://push/1')
    await seedPushDevice(userId, 'https://push/2')

    const [item] = await getMemberAdminOverview(db, NOW)
    expect(item!.pushDeviceCount).toBe(2)
  })

  it('counts only valid registrations, past events included', async () => {
    const userId = await seedUser()
    const otherId = await seedUser()
    const statuses: RegistrationStatus[] = ['registered', 'yes', 'maybe', 'canceled', 'no']
    for (const status of statuses) await seedRegistration(await seedEvent(userId), userId, status)
    await seedRegistration(await seedEvent(userId, { date: '2024-03-01' }), userId, 'yes')
    await seedRegistration(await seedEvent(userId), otherId, 'canceled')

    const counts = new Map((await getMemberAdminOverview(db, NOW)).map(m => [m.id, m.registrationCount]))

    expect(counts.get(userId)).toBe(4)
    expect(counts.get(otherId)).toBe(0)
  })

  it('orders members by last name, then first name', async () => {
    await seedUser({ firstName: 'Anna', lastName: 'Zimmer' })
    await seedUser({ firstName: 'Bea', lastName: 'Albers' })
    await seedUser({ firstName: 'Carl', lastName: 'Albers' })

    const names = (await getMemberAdminOverview(db, NOW)).map(m => `${m.lastName} ${m.firstName}`)
    expect(names).toEqual(['Albers Bea', 'Albers Carl', 'Zimmer Anna'])
  })
})

describe('getMemberRegistrations', () => {
  it('lists every registration with its status, newest event first and undated ones last', async () => {
    const userId = await seedUser()
    const sooner = await seedEvent(userId, { name: 'Frühes Event', date: '2026-07-01' })
    const undated = await seedEvent(userId, { name: 'Ohne Datum', date: null })
    const later = await seedEvent(userId, { name: 'Spätes Event', date: '2026-08-15' })
    const past = await seedEvent(userId, { name: 'Vergangenes Event', date: '2025-01-10' })
    await seedRegistration(sooner, userId, 'canceled')
    await seedRegistration(undated, userId, 'maybe')
    await seedRegistration(later, userId)
    await seedRegistration(past, userId, 'no')

    const regs = await getMemberRegistrations(db, userId)

    expect(regs.map(r => [r.eventName, r.status])).toEqual([
      ['Spätes Event', 'registered'],
      ['Frühes Event', 'canceled'],
      ['Vergangenes Event', 'no'],
      ['Ohne Datum', 'maybe'],
    ])
  })

  it('exposes the encoded event id for linking to the event detail page', async () => {
    const userId = await seedUser()
    const eventId = await seedEvent(userId)
    await seedRegistration(eventId, userId)

    const [reg] = await getMemberRegistrations(db, userId)
    expect(reg!.eventSlug).toBe(encodeEventId(eventId))
  })

  it('returns an empty list for a member without registrations', async () => {
    const userId = await seedUser()
    expect(await getMemberRegistrations(db, userId)).toEqual([])
  })
})
