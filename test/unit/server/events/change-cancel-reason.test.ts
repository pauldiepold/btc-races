import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import { changeCancelReason, type AppDb, type EventActor } from '~~/server/events'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

const CANCELLED_AT = new Date('2026-05-01T10:00:00Z')

async function seedUser(role: 'member' | 'admin' = 'member'): Promise<number> {
  const [user] = await testDb.db.insert(testDb.schema.users).values({
    email: `user-${Math.random()}@example.com`,
    firstName: 'Test',
    lastName: 'User',
    role,
    membershipStatus: 'active',
    hasLadvStartpass: 0,
  }).returning()
  return user!.id
}

/** An event with one attendee, who would be notified if anything were sent. */
async function seedEvent(createdBy: number, state: { cancelledAt: Date | null, cancelReason?: string }): Promise<number> {
  const [event] = await testDb.db.insert(testDb.schema.events).values({
    type: 'competition',
    name: 'Test-Event',
    date: '2099-06-01',
    createdBy,
    ...state,
  }).returning()
  await testDb.db.insert(testDb.schema.registrations).values({
    eventId: event!.id,
    userId: await seedUser(),
    status: 'registered',
    wishDisciplines: [],
  })
  return event!.id
}

function loadEvent(id: number) {
  return testDb.db.query.events.findFirst({ where: eq(testDb.schema.events.id, id) })
}

const selfActor = (userId: number): EventActor => ({ kind: 'self', userId })

describe('changeCancelReason', () => {
  it('lets the creator add a reason later without notifying anyone', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent(ownerId, { cancelledAt: CANCELLED_AT })

    await changeCancelReason(eventId, selfActor(ownerId), '  Platz gesperrt  ', { db })

    expect(await loadEvent(eventId)).toMatchObject({ cancelReason: 'Platz gesperrt', cancelledAt: CANCELLED_AT })
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })
  it('removes the reason when it is left blank', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent(ownerId, { cancelledAt: CANCELLED_AT, cancelReason: 'Regen' })

    await changeCancelReason(eventId, selfActor(ownerId), '   ', { db })

    expect((await loadEvent(eventId))?.cancelReason).toBeNull()
  })

  it('lets admins change the reason of any event', async () => {
    const eventId = await seedEvent(await seedUser(), { cancelledAt: CANCELLED_AT, cancelReason: 'Regen' })

    await changeCancelReason(eventId, { kind: 'admin', userId: await seedUser('admin'), canSetPriority: true }, 'Gewitter', { db })

    expect((await loadEvent(eventId))?.cancelReason).toBe('Gewitter')
  })

  it('refuses members who did not create the event', async () => {
    const eventId = await seedEvent(await seedUser(), { cancelledAt: CANCELLED_AT, cancelReason: 'Regen' })

    await expect(changeCancelReason(eventId, selfActor(await seedUser()), 'Gewitter', { db }))
      .rejects.toMatchObject({ code: 'forbidden' })

    expect((await loadEvent(eventId))?.cancelReason).toBe('Regen')
  })

  it('refuses an event that is not cancelled, such as one reactivated in the meantime', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent(ownerId, { cancelledAt: null })

    await expect(changeCancelReason(eventId, selfActor(ownerId), 'Gewitter', { db }))
      .rejects.toMatchObject({ code: 'event_not_cancelled' })

    expect((await loadEvent(eventId))?.cancelReason).toBeNull()
  })

  it('reports an unknown event', async () => {
    await expect(changeCancelReason(99999, selfActor(await seedUser()), 'Gewitter', { db }))
      .rejects.toMatchObject({ code: 'event_not_found' })
  })
})
