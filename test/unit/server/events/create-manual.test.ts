import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import {
  createManualEvent,
  type AppDb,
} from '~~/server/events'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'
import { adminActor, selfActor } from '../../../helpers/event-actors'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

const FUTURE_DATE = '2099-06-01'

async function loadEvent(id: number) {
  const { schema } = testDb
  return testDb.db.query.events.findFirst({ where: eq(schema.events.id, id) })
}

describe('createManualEvent — Insert + Notification', () => {
  it('Owner legt Event an → Insert + new_competition-Notification an alle anderen Mitglieder', async () => {
    const ownerId = await seedUser(testDb)
    const others = [await seedUser(testDb), await seedUser(testDb)]

    const { id } = await createManualEvent(
      { type: 'competition', name: 'Mein Wettkampf', date: FUTURE_DATE, location: 'Berlin' },
      selfActor(ownerId),
      { db },
    )

    const dbEvent = await loadEvent(id)
    expect(dbEvent).toMatchObject({
      type: 'competition',
      name: 'Mein Wettkampf',
      date: FUTURE_DATE,
      location: 'Berlin',
      createdBy: ownerId,
    })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'new_competition', actorUserId: ownerId })
    expect(jobs[0]!.payload.eventName).toBe('Mein Wettkampf')
    expect(jobs[0]!.payload._recipients.map(r => r.userId)).toEqual(others)
  })

  it.each([
    ['competition', 'new_competition'],
    ['training', 'new_training'],
    ['social', 'new_social'],
  ] as const)('announces a new %s only as %s', async (type, notificationType) => {
    const ownerId = await seedUser(testDb)
    await seedUser(testDb)

    await createManualEvent({ type, name: 'Neu', date: FUTURE_DATE }, selfActor(ownerId), { db })

    expect((await loadNotificationJobs(testDb)).map(job => job.type)).toEqual([notificationType])
  })
})

describe('createManualEvent — Priority-Gating', () => {
  it('Admin + Competition (hasCompetitionMetadata) darf priority setzen', async () => {
    const adminId = await seedUser(testDb)

    const { id } = await createManualEvent(
      { type: 'competition', name: 'A-Lauf', date: FUTURE_DATE, priority: 'A' },
      adminActor(adminId),
      { db },
    )

    expect((await loadEvent(id))?.priority).toBe('A')
  })

  it('Superuser + Competition darf priority setzen', async () => {
    const suId = await seedUser(testDb)

    const { id } = await createManualEvent(
      { type: 'competition', name: 'B-Lauf', date: FUTURE_DATE, priority: 'B' },
      adminActor(suId),
      { db },
    )

    expect((await loadEvent(id))?.priority).toBe('B')
  })

  it('Owner (kein Admin) mit priority → priority_not_allowed', async () => {
    const ownerId = await seedUser(testDb)

    await expect(
      createManualEvent(
        { type: 'competition', name: 'X', date: FUTURE_DATE, priority: 'A' },
        selfActor(ownerId),
        { db },
      ),
    ).rejects.toMatchObject({ code: 'priority_not_allowed' })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(0)
  })

  it('Admin + Training (kein hasCompetitionMetadata) mit priority → priority_not_allowed', async () => {
    const adminId = await seedUser(testDb)

    await expect(
      createManualEvent(
        { type: 'training', name: 'T', date: FUTURE_DATE, priority: 'A' },
        adminActor(adminId),
        { db },
      ),
    ).rejects.toMatchObject({ code: 'priority_not_allowed' })
  })

  it('Owner ohne priority darf trotzdem Competition anlegen → priority bleibt null', async () => {
    const ownerId = await seedUser(testDb)

    const { id } = await createManualEvent(
      { type: 'competition', name: 'OK', date: FUTURE_DATE },
      selfActor(ownerId),
      { db },
    )

    expect((await loadEvent(id))?.priority).toBeNull()
  })
})

describe('createManualEvent — date', () => {
  // 00:30 in Berlin on 1 June, still 31 May in UTC
  const now = new Date('2026-05-31T22:30:00Z')

  it('rejects yesterday in Berlin time, also for admins, and creates nothing', async () => {
    const adminId = await seedUser(testDb)

    await expect(
      createManualEvent({ type: 'training', name: 'T', date: '2026-05-31' }, adminActor(adminId), { db, now }),
    ).rejects.toMatchObject({ code: 'date_in_past' })

    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
    expect(await testDb.db.query.events.findFirst()).toBeUndefined()
  })

  it('accepts today', async () => {
    const ownerId = await seedUser(testDb)
    const { id } = await createManualEvent({ type: 'training', name: 'T', date: '2026-06-01' }, selfActor(ownerId), { db, now })
    expect((await loadEvent(id))?.date).toBe('2026-06-01')
  })
})

describe('createManualEvent — several days', () => {
  const create = async (values: { endDate?: string | null, startTime?: string, duration?: number }) => {
    const ownerId = await seedUser(testDb)
    const { id } = await createManualEvent({ type: 'social', name: 'Trainingslager', date: '2099-05-30', ...values }, selfActor(ownerId), { db })
    return loadEvent(id)
  }

  it('saves the last day, without times', async () => {
    expect(await create({ endDate: '2099-06-03' })).toMatchObject({ date: '2099-05-30', endDate: '2099-06-03', startTime: null, duration: null })
    expect((await create({ endDate: null }))?.endDate).toBeNull()
  })

  it.each([
    ['the last day is the first', { endDate: '2099-05-30' }, 'invalid_last_day'],
    ['the last day is before the first', { endDate: '2099-05-29' }, 'invalid_last_day'],
    ['it has a start time, too', { endDate: '2099-06-03', startTime: '10:00' }, 'last_day_with_times'],
    ['it has a duration, too', { endDate: '2099-06-03', duration: 60 }, 'last_day_with_times'],
  ])('creates nothing if %s', async (_, values, code) => {
    await expect(create(values)).rejects.toMatchObject({ code })
    expect(await testDb.db.query.events.findFirst()).toBeUndefined()
  })
})

describe('createManualEvent — times', () => {
  const create = async (times: { startTime?: string, duration?: number }) => {
    const ownerId = await seedUser(testDb)
    const { id } = await createManualEvent({ type: 'training', name: 'T', date: FUTURE_DATE, ...times }, selfActor(ownerId), { db })
    return loadEvent(id)
  }

  it('accepts an end on the same day', async () => {
    expect(await create({ startTime: '22:00', duration: 119 })).toMatchObject({ startTime: '22:00', duration: 119 })
  })

  it.each([
    ['an end without a start', { duration: 90 }],
  ])('rejects %s', async (_, times) => {
    await expect(create(times)).rejects.toMatchObject({ code: 'invalid_times' })
  })
})
