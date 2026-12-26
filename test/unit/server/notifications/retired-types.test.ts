import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getNotificationJob, listNotificationJobs } from '~~/server/notifications/job-overview'
import { processQueue, retryJob } from '~~/server/notifications/process'
import { notify, type NotifyDb } from '~~/server/notifications/service'
import { deliveryStatusLabel } from '~~/shared/utils/notification/notification-job-details'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

/** Versände einer Art, die es nicht mehr gibt, wie sie eine ältere Version hinterlassen hat. */

let testDb: TestDb
let db: NotifyDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(() => testDb.cleanup())

const T0 = new Date('2026-12-21T10:00:00Z')
const minutesLater = (minutes: number) => new Date(T0.getTime() + minutes * 60_000)

type JobValues = Partial<typeof testDb.schema.notificationJobs.$inferInsert>
type DeliveryValues = Pick<typeof testDb.schema.notificationDeliveries.$inferInsert, 'status'>
  & Partial<typeof testDb.schema.notificationDeliveries.$inferInsert>

async function seedOldJob(job: JobValues, deliveries: DeliveryValues[] = []) {
  const { notificationJobs, notificationDeliveries } = testDb.schema
  const people = [await seedUser(testDb, { firstName: 'Kim', lastName: 'Beck' })]
  while (people.length < deliveries.length) people.push(await seedUser(testDb))

  const [row] = await testDb.db.insert(notificationJobs).values({
    type: 'registration_confirmation',
    payload: JSON.stringify({ eventName: 'Sportfest', eventLink: '/1', _recipients: people.map(userId => ({ userId, email: `${userId}@example.invalid` })) }),
    ...job,
  }).returning()
  if (deliveries.length) {
    await testDb.db.insert(notificationDeliveries).values(deliveries.map((delivery, i) => (
      { jobId: row!.id, channel: 'email' as const, recipientId: people[i]!, ...delivery }
    )))
  }
  return row!.id
}

/** Eine Nachricht, die es noch gibt. */
const notifyCancellation = async () => notify({
  type: 'event_canceled',
  recipients: [{ userId: await seedUser(testDb), email: 'kim@example.invalid' }],
  payload: { eventName: 'Sportfest', eventType: 'ladv', eventLink: '/1' },
}, db)

/** Läuft, bis alle automatischen Versuche vorbei wären, und nennt, was dabei rausging. */
async function runQueue() {
  const sent: string[] = []
  for (let minute = 1; minute <= 20; minute++) {
    await processQueue(db, { now: () => minutesLater(minute), sendDelivery: async ({ type }) => void sent.push(type) })
  }
  return sent
}

const all = { state: null, type: null, limit: 20 } as const
const statesOf = async (jobId: number) => {
  const job = (await getNotificationJob(db, jobId))!
  return { status: job.status, error: job.error, deliveries: job.deliveries.map(({ status }) => status) }
}

const gaveUp = { status: 'failed', attempts: 3, error: 'provider down', lastAttemptAt: T0 } as const

describe('a job of a retired type', () => {
  it.each<[string, JobValues, DeliveryValues[], string[]]>([
    ['waiting to be prepared', { status: 'pending' }, [], []],
    ['waiting after a failed preparation', { status: 'pending', attempts: 1, error: 'database unavailable', processedAt: T0 }, [], []],
    ['whose last preparation broke off', { status: 'pending', attempts: 3, processedAt: T0 }, [{ status: 'pending' }], ['skipped']],
    ['with open deliveries', { status: 'processing', attempts: 1 }, [{ status: 'pending' }, { status: 'sent', sentAt: T0 }], ['skipped', 'sent']],
    ['with a delivery in flight', { status: 'processing', attempts: 1 }, [{ status: 'pending', attempts: 1, lastAttemptAt: T0 }], ['skipped']],
    ['with deliveries to try again', { status: 'processing', attempts: 1 }, [{ status: 'failed', attempts: 1, error: 'provider down', lastAttemptAt: T0 }], ['skipped']],
    ['with deliveries that failed for good', { status: 'processing', attempts: 1 }, [gaveUp, { status: 'pending' }], ['skipped', 'skipped']],
  ])('%s ends without sending anything and without an error', async (_, job, deliveries, expected) => {
    const jobId = await seedOldJob(job, deliveries)

    expect(await runQueue()).toEqual([])

    expect(await statesOf(jobId)).toEqual({ status: 'done', error: null, deliveries: expected })
    expect((await listNotificationJobs(db, { ...all, state: 'failed' })).items).toEqual([])
    expect((await listNotificationJobs(db, { ...all, state: 'waiting' })).items).toEqual([])
  })

  it.each<[string, JobValues, DeliveryValues[], string[]]>([
    ['that never got its deliveries', { status: 'failed', attempts: 3, error: 'preparation aborted', processedAt: T0 }, [], []],
    ['that reached nobody', { status: 'failed', attempts: 1, error: 'all deliveries failed', processedAt: T0 }, [gaveUp], ['skipped']],
    ['that reached only some', { status: 'done', attempts: 1, processedAt: T0 }, [{ status: 'sent', sentAt: T0 }, gaveUp], ['sent', 'skipped']],
  ])('%s ends the same way when it is sent again', async (_, job, deliveries, expected) => {
    const jobId = await seedOldJob(job, deliveries)

    expect(await retryJob(db, jobId)).toBe(true)
    expect(await runQueue()).toEqual([])

    expect(await statesOf(jobId)).toEqual({ status: 'done', error: null, deliveries: expected })
  })

  it('sent again in the middle of a run waits for the next one', async () => {
    await notifyCancellation()
    const jobId = await seedOldJob({ status: 'failed', attempts: 1, processedAt: T0 }, [gaveUp])
    const sent: string[] = []

    await processQueue(db, {
      now: () => T0,
      sendDelivery: async ({ type }) => {
        sent.push(type)
        await retryJob(db, jobId)
      },
    })
    expect(await runQueue()).toEqual([])

    expect(sent).toEqual(['event_canceled'])
    expect(await statesOf(jobId)).toEqual({ status: 'done', error: null, deliveries: ['skipped'] })
  })

  it('stays as it is once it is finished, a failure included', async () => {
    const jobId = await seedOldJob({ status: 'failed', attempts: 1, error: 'all deliveries failed', processedAt: T0 }, [gaveUp])

    await runQueue()

    expect(await statesOf(jobId)).toEqual({ status: 'failed', error: 'all deliveries failed', deliveries: ['failed'] })
  })

  it('counts as completed and does not hold up other jobs', async () => {
    await seedOldJob({ status: 'processing' }, [{ status: 'pending' }])
    await notifyCancellation()

    const result = await processQueue(db, { sendDelivery: async () => {}, now: () => T0 })

    expect(result).toEqual({ prepared: 1, sent: 1, failed: 0, skipped: 1, completed: 2 })
  })

  it('can still be found and read, also why nothing went out', async () => {
    const jobId = await seedOldJob({ status: 'processing' }, [{ status: 'pending' }])
    await runQueue()

    const { items } = await listNotificationJobs(db, { ...all, type: 'registration_confirmation' })
    expect(items).toMatchObject([{ id: jobId, type: 'registration_confirmation', subject: 'Sportfest', recipientCount: 1 }])
    const [delivery] = (await getNotificationJob(db, jobId))!.deliveries
    expect(delivery).toMatchObject({ recipientName: 'Kim Beck' })
    expect(deliveryStatusLabel(delivery!)).toBe('übersprungen, weil es diese Nachricht nicht mehr gibt')
  })
})
