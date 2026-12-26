import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import {
  cancelEvent,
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

async function seedEvent(opts: { createdBy: number, date?: string, endDate?: string, cancelledAt?: Date | null }): Promise<number> {
  const { schema } = testDb
  const [event] = await testDb.db.insert(schema.events).values({
    type: 'competition',
    name: 'Test-Event',
    date: opts.date ?? FUTURE_DATE,
    endDate: opts.endDate ?? null,
    cancelledAt: opts.cancelledAt ?? null,
    createdBy: opts.createdBy,
  }).returning()
  return event!.id
}

async function seedAttendee(eventId: number, status: 'registered' | 'yes' | 'maybe' | 'no' | 'canceled' = 'registered'): Promise<number> {
  const { schema } = testDb
  const userId = await seedUser(testDb)
  await testDb.db.insert(schema.registrations).values({
    eventId,
    userId,
    status,
    notes: null,
    wishDisciplines: [],
    ladvDisciplines: null,
  })
  return userId
}

async function loadEvent(id: number) {
  const { schema } = testDb
  return testDb.db.query.events.findFirst({ where: eq(schema.events.id, id) })
}

describe('cancelEvent', () => {
  it('Owner cancelt eigenes Event → cancelledAt gesetzt + Notification an registered/yes/maybe', async () => {
    const ownerId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: ownerId })
    const a1 = await seedAttendee(eventId, 'registered')
    const a2 = await seedAttendee(eventId, 'yes')
    const a3 = await seedAttendee(eventId, 'maybe')
    await seedAttendee(eventId, 'no')
    await seedAttendee(eventId, 'canceled')

    const result = await cancelEvent(eventId, selfActor(ownerId), { db })

    expect(result.cancelled).toBe(true)
    expect((await loadEvent(eventId))?.cancelledAt).toBeTruthy()

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'event_canceled', actorUserId: ownerId })
    const recipientIds = jobs[0]!.payload._recipients.map(r => r.userId).sort()
    expect(recipientIds).toEqual([a1, a2, a3].sort())
  })

  it('Zweiter Cancel ist idempotent → kein zweiter Job, kein DB-Write', async () => {
    const ownerId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: ownerId })
    await seedAttendee(eventId, 'registered')

    await cancelEvent(eventId, selfActor(ownerId), { db })
    const firstCancelledAt = (await loadEvent(eventId))?.cancelledAt

    const result = await cancelEvent(eventId, selfActor(ownerId), { db })

    expect(result.cancelled).toBe(false)
    expect((await loadEvent(eventId))?.cancelledAt).toEqual(firstCancelledAt)

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
  })

  it('Owner darf fremdes Event NICHT canceln → forbidden', async () => {
    const ownerId = await seedUser(testDb)
    const strangerId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: ownerId })

    await expect(
      cancelEvent(eventId, selfActor(strangerId), { db }),
    ).rejects.toMatchObject({ code: 'forbidden' })

    expect((await loadEvent(eventId))?.cancelledAt).toBeNull()
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Admin darf fremdes Event canceln', async () => {
    const ownerId = await seedUser(testDb)
    const adminId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: ownerId })
    await seedAttendee(eventId, 'registered')

    const result = await cancelEvent(eventId, adminActor(adminId), { db })

    expect(result.cancelled).toBe(true)
    expect((await loadEvent(eventId))?.cancelledAt).toBeTruthy()

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.actorUserId).toBe(adminId)
  })

  it('Leere Recipient-Liste → kein Job, Cancel läuft trotzdem', async () => {
    const adminId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: adminId })

    await cancelEvent(eventId, adminActor(adminId), { db })

    expect((await loadEvent(eventId))?.cancelledAt).toBeTruthy()
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Recipients mit Status no/canceled werden ausgespart', async () => {
    const adminId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: adminId })
    await seedAttendee(eventId, 'no')
    await seedAttendee(eventId, 'canceled')

    await cancelEvent(eventId, adminActor(adminId), { db })

    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Unbekanntes Event → event_not_found', async () => {
    const adminId = await seedUser(testDb)

    await expect(
      cancelEvent(99999, adminActor(adminId), { db }),
    ).rejects.toMatchObject({ code: 'event_not_found' })
  })

  it('Cancel mit Grund → cancelReason getrimmt persistiert + reason im Payload', async () => {
    const ownerId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: ownerId })
    await seedAttendee(eventId, 'registered')

    await cancelEvent(eventId, selfActor(ownerId), { db }, '  Wegen Unwetter abgesagt  ')

    expect((await loadEvent(eventId))?.cancelReason).toBe('Wegen Unwetter abgesagt')

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs[0]!.payload.reason).toBe('Wegen Unwetter abgesagt')
  })

  it('Cancel mit Whitespace-Grund → cancelReason bleibt null, kein reason im Payload', async () => {
    const ownerId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: ownerId })
    await seedAttendee(eventId, 'registered')

    await cancelEvent(eventId, selfActor(ownerId), { db }, '   ')

    expect((await loadEvent(eventId))?.cancelReason).toBeNull()

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs[0]!.payload).not.toHaveProperty('reason')
  })

  it.each([
    ['a past event', { date: '2020-06-01' }, 0],
    ['an event whose last day is over', { date: '2020-06-01', endDate: '2020-06-03' }, 0],
    ['an event that is still running', { date: '2020-06-01', endDate: '2099-06-03' }, 1],
  ])('%s: works, but notifies only until its last day', async (_, days, jobCount) => {
    const ownerId = await seedUser(testDb)
    const eventId = await seedEvent({ createdBy: ownerId, ...days })
    await seedAttendee(eventId)

    expect((await cancelEvent(eventId, selfActor(ownerId), { db })).cancelled).toBe(true)

    expect(await loadNotificationJobs(testDb)).toHaveLength(jobCount)
  })
})
