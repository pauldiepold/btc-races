import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanupNotifications } from '~~/server/notifications/cleanup'
import { loadNotificationDeliveries, loadNotificationJobs } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

const NOW = new Date('2026-06-30T02:00:00Z')
/** Genau 90 Tage vor `NOW`. */
const LIMIT = new Date('2026-04-01T02:00:00Z')
const BEFORE_LIMIT = new Date('2026-04-01T01:59:59Z')

let testDb: TestDb
let userId: number

beforeEach(async () => {
  testDb = await createTestDb()
  userId = await seedUser(testDb)
})

afterEach(async () => {
  await testDb.cleanup()
})

async function seedJob(status: 'pending' | 'processing' | 'done' | 'failed', processedAt: Date | null): Promise<number> {
  const { db, schema } = testDb
  const [job] = await db.insert(schema.notificationJobs)
    .values({ type: 'event_changed', status, payload: '{"_recipients":[]}', processedAt })
    .returning()
  await db.insert(schema.notificationDeliveries).values({ jobId: job!.id, channel: 'email', recipientId: userId, status: 'sent' })
  return job!.id
}

describe('cleanupNotifications', () => {
  it('removes done jobs older than 90 days together with their deliveries', async () => {
    await seedJob('done', BEFORE_LIMIT)
    const kept = await seedJob('done', LIMIT)

    expect(await cleanupNotifications(testDb.db, NOW)).toEqual({ cutoff: '2026-04-01T02:00:00.000Z', retentionDays: 90, deletedJobs: 1 })

    expect((await loadNotificationJobs(testDb)).map(job => job.id)).toEqual([kept])
    expect((await loadNotificationDeliveries(testDb)).map(delivery => delivery.jobId)).toEqual([kept])
  })

  it('keeps old jobs that failed or are not finished', async () => {
    await seedJob('failed', BEFORE_LIMIT)
    await seedJob('pending', null)
    await seedJob('processing', null)

    expect(await cleanupNotifications(testDb.db, NOW)).toMatchObject({ deletedJobs: 0 })
    expect(await loadNotificationJobs(testDb)).toHaveLength(3)
  })
})
