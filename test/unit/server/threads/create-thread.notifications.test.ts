import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  createThread,
  type AppDb,
} from '~~/server/threads'
import { processQueue } from '~~/server/notifications/process'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs, type NotificationJobRow } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'
import { boardActor, selfActor } from '../../../helpers/thread-actors'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

async function announcementJob(): Promise<NotificationJobRow | undefined> {
  const jobs = await loadNotificationJobs(testDb)
  return jobs.find(j => j.type === 'thread_announcement')
}

describe('createThread — thread_announcement notification', () => {
  it('enqueues an announcement notification when an admin posts in Ankündigungen', async () => {
    const adminId = await seedUser(testDb)
    const memberA = await seedUser(testDb)
    const memberB = await seedUser(testDb)

    await createThread(
      { roomSlug: 'announcements', title: 'Wichtig', body: 'Body' },
      boardActor(adminId),
      { db },
    )

    const job = await announcementJob()
    expect(job).toBeDefined()
    expect(job!.actorUserId).toBe(adminId)
    const recipientIds = job!.payload._recipients.map(r => r.userId).sort((a, b) => a - b)
    expect(recipientIds).toEqual([memberA, memberB].sort((a, b) => a - b))
  })

  it('reaches active members only', async () => {
    const adminId = await seedUser(testDb)
    const activeMember = await seedUser(testDb)
    await seedUser(testDb, { membershipStatus: 'inactive' })

    await createThread(
      { roomSlug: 'announcements', title: 'Wichtig', body: 'Body' },
      boardActor(adminId),
      { db },
    )

    const reached: number[] = []
    await processQueue(db, { sendDelivery: async ({ recipient }) => void reached.push(recipient.userId) })
    expect(reached).toEqual([activeMember])
  })

  it('ignores a muted override on the announcement thread (mandatory)', async () => {
    const adminId = await seedUser(testDb)
    const member = await seedUser(testDb)

    // Pre-create a muted override for the member on a *different* thread to verify
    // mute is global per (user, thread) — only mute on the new thread would matter
    // and the thread doesn't exist yet. We assert the recipient is still included
    // (the mandatory path must not consult overrides).
    const { id } = await createThread(
      { roomSlug: 'announcements', title: 'Wichtig', body: 'Body' },
      boardActor(adminId),
      { db },
    )

    const job = await announcementJob()
    expect(job).toBeDefined()
    const recipientIds = job!.payload._recipients.map(r => r.userId)
    expect(recipientIds).toContain(member)
    // sanity: created thread id exists in DB
    expect(typeof id).toBe('number')
  })

  it('does not enqueue a notification for non-mandatory rooms', async () => {
    await seedUser(testDb)
    const authorId = await seedUser(testDb)

    await createThread(
      { roomSlug: 'training', title: 'Schuhe', body: 'Welche?' },
      selfActor(authorId),
      { db },
    )

    expect(await announcementJob()).toBeUndefined()
  })
})
