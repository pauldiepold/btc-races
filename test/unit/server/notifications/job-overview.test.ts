import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import { getNotificationJob, getNotificationSummary, listNotificationJobs } from '~~/server/notifications/job-overview'
import { processQueue, retryJob, type OutgoingDelivery } from '~~/server/notifications/process'
import type { NotificationRecipient } from '~~/server/notifications/recipients'
import { notify, type NotifyDb } from '~~/server/notifications/service'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { seedUser } from '../../../helpers/seed-user'

let testDb: TestDb
let db: NotifyDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

let emailSeq = 0

async function seedRecipient({ push = false, firstName = 'Clara' } = {}): Promise<NotificationRecipient> {
  const email = `member${emailSeq++}@example.org`
  const userId = await seedUser(testDb, { email, firstName, lastName: 'Neuhaus' })
  if (push) {
    await testDb.db.insert(testDb.schema.pushSubscriptions)
      .values({ userId, endpoint: `https://push.example/${email}`, keysAuth: 'a', keysP256dh: 'p' })
  }
  return { userId, email, firstName }
}

/** Geht an E-Mail und, mit Gerät, an Push. */
async function cancelEvent(recipients: NotificationRecipient[], eventName = 'Bahntraining'): Promise<number> {
  const { jobId } = await notify({
    type: 'event_canceled',
    recipients,
    actorUserId: recipients[0]!.userId,
    payload: { eventName, eventType: 'training', eventLink: 'https://example.org/1' },
  }, db)
  return jobId
}

const T0 = new Date('2026-12-21T10:00:00Z')

/** Läuft jede Minute. `fails` bestimmt, welche Zustellungen scheitern. */
async function runQueue({ minutes = 0, from = 0, fails = () => false }: {
  minutes?: number
  from?: number
  fails?: (delivery: OutgoingDelivery) => boolean
} = {}) {
  for (let minute = from; minute <= from + minutes; minute++) {
    await processQueue(db, {
      now: () => new Date(T0.getTime() + minute * 60_000),
      sendDelivery: async (delivery) => {
        if (fails(delivery)) throw new Error('provider down')
      },
    })
  }
}
/** So lange, dass alle automatischen Versuche vorbei sind. */
const UNTIL_GIVEN_UP = 20

const all = { state: null, type: null, limit: 20 } as const

describe('listNotificationJobs', () => {
  it('counts people, not deliveries, and names the event', async () => {
    const jobId = await cancelEvent([await seedRecipient({ push: true }), await seedRecipient()])
    await runQueue()

    expect(await listNotificationJobs(db, all)).toEqual({
      total: 1,
      items: [{
        id: jobId,
        type: 'event_canceled',
        status: 'done',
        createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/),
        subject: 'Bahntraining',
        recipientCount: 2,
        deliveryCount: 3,
        failedCount: 0,
      }],
    })
  })

  const ids = async (filter: Partial<Parameters<typeof listNotificationJobs>[1]>) =>
    (await listNotificationJobs(db, { ...all, ...filter })).items.map(item => item.id)

  it('finds a finished job under failed when a single delivery failed for good', async () => {
    const [ok, broken] = [await seedRecipient(), await seedRecipient()]
    await cancelEvent([ok])
    const jobId = await cancelEvent([ok, broken])
    await runQueue({ minutes: UNTIL_GIVEN_UP, fails: d => d.recipient.userId === broken.userId })

    const { items, total } = await listNotificationJobs(db, { ...all, state: 'failed' })
    expect(items).toMatchObject([{ id: jobId, status: 'done', deliveryCount: 2, failedCount: 1 }])
    expect(total).toBe(1)
  })

  it('treats a failed delivery as waiting while the queue still retries it', async () => {
    const [ok, broken] = [await seedRecipient(), await seedRecipient()]
    const jobId = await cancelEvent([ok, broken])
    await runQueue({ fails: d => d.recipient.userId === broken.userId })

    expect(await ids({ state: 'failed' })).toEqual([])
    const { items } = await listNotificationJobs(db, { ...all, state: 'waiting' })
    expect(items).toMatchObject([{ id: jobId, status: 'processing', failedCount: 0 }])
  })

  it('counts what failed for good even while other deliveries are still open', async () => {
    const [broken, late] = [await seedRecipient(), await seedRecipient()]
    const jobId = await cancelEvent([broken, late])
    // Jeder Lauf schafft nur eine Zustellung: dreimal die erste, die zweite kommt nicht dran.
    for (const minute of [0, 5, 15]) {
      await processQueue(db, {
        batchSize: 1,
        now: () => new Date(T0.getTime() + minute * 60_000),
        sendDelivery: async () => { throw new Error('provider down') },
      })
    }

    expect(await listNotificationJobs(db, { ...all, state: 'failed' })).toMatchObject({ items: [{ id: jobId, failedCount: 1, deliveryCount: 2 }] })
    expect(await ids({ state: 'waiting' })).toEqual([jobId])
  })

  it('finds failures from before the retries, their job is long finished', async () => {
    const jobId = await cancelEvent([await seedRecipient()])
    await runQueue({ fails: () => true })
    // Altbestand: abgeschlossen nach nur einem Versuch
    await testDb.db.update(testDb.schema.notificationJobs).set({ status: 'done' })

    expect(await ids({ state: 'failed' })).toEqual([jobId])
  })

  it('finds a job that failed before it had any deliveries', async () => {
    const jobId = await cancelEvent([await seedRecipient()])
    await testDb.db.update(testDb.schema.notificationJobs).set({ payload: '{"eventName":"Bahntraining","_recipients":7}' })
    await runQueue({ minutes: UNTIL_GIVEN_UP })

    const { items } = await listNotificationJobs(db, { ...all, state: 'failed' })
    expect(items).toMatchObject([{ id: jobId, status: 'failed', recipientCount: 0, deliveryCount: 0, failedCount: 0 }])
  })

  it('moves a job from failed to waiting when it is sent again', async () => {
    const jobId = await cancelEvent([await seedRecipient(), await seedRecipient()])
    await runQueue({ minutes: UNTIL_GIVEN_UP, fails: () => true })
    expect(await ids({ state: 'failed' })).toEqual([jobId])

    await retryJob(db, jobId)

    expect(await ids({ state: 'failed' })).toEqual([])
    expect(await ids({ state: 'waiting' })).toEqual([jobId])
  })

  it('filters by type, together with the state', async () => {
    const member = await seedRecipient()
    await cancelEvent([member])
    const { jobId } = await notify({
      type: 'thread_announcement',
      recipients: [member],
      actorUserId: member.userId,
      payload: { threadTitle: 'Trainingslager Ostern', bodyMarkdown: 'Text', bodyHtml: '<p>Text</p>', threadLink: '/beitraege/1' },
    }, db)

    const { items, total } = await listNotificationJobs(db, { ...all, type: 'thread_announcement', state: 'waiting' })
    expect(items).toMatchObject([{ id: jobId, subject: 'Trainingslager Ostern', recipientCount: 0 }])
    expect(total).toBe(1)
    expect(await ids({ type: 'thread_announcement', state: 'failed' })).toEqual([])
  })

  it('shows the newest first and finds older matches behind many others', async () => {
    const member = await seedRecipient()
    const failed = await cancelEvent([member])
    await runQueue({ minutes: UNTIL_GIVEN_UP, fails: () => true })
    const later = [await cancelEvent([member]), await cancelEvent([member]), await cancelEvent([member])]

    expect(await listNotificationJobs(db, { ...all, limit: 2 })).toMatchObject({ total: 4, items: [{ id: later[2] }, { id: later[1] }] })
    expect(await ids({ limit: 4 })).toEqual([...later].reverse().concat(failed))
    expect(await ids({ limit: 1, state: 'failed' })).toEqual([failed])
  })
})

describe('getNotificationJob', () => {
  it('shows who got what, a delivery the queue still retries counts as open', async () => {
    const [ben, clara] = [await seedRecipient({ firstName: 'Ben' }), await seedRecipient({ firstName: 'Clara' })]
    const jobId = await cancelEvent([ben, clara])
    await runQueue({ fails: d => d.recipient.userId === clara.userId })

    const job = await getNotificationJob(db, jobId)
    expect(job).toMatchObject({ id: jobId, status: 'processing', attempts: 1, error: null, payload: { eventName: 'Bahntraining' } })
    expect(job!.payload).not.toHaveProperty('_recipients')
    expect(job!.deliveries).toEqual([
      { channel: 'email', recipientId: ben.userId, recipientName: 'Ben Neuhaus', status: 'sent', error: null, sentAt: expect.any(String) },
      { channel: 'email', recipientId: clara.userId, recipientName: 'Clara Neuhaus', status: 'pending', error: 'provider down', sentAt: null },
    ])

    await runQueue({ from: 1, minutes: UNTIL_GIVEN_UP, fails: () => true })
    expect((await getNotificationJob(db, jobId))!.deliveries).toMatchObject([{ status: 'sent' }, { status: 'failed' }])
  })

  it('does not count deliveries left over when creating them broke off halfway', async () => {
    const members = []
    for (let i = 0; i < 20; i++) members.push(await seedRecipient())
    const jobId = await cancelEvent(members)
    await testDb.db.run(`create trigger outage before insert on notification_deliveries
      when (select count(*) from notification_deliveries) >= 15
      begin select raise(abort, 'database unavailable'); end`)
    await runQueue()
    expect((await listNotificationJobs(db, all)).items).toMatchObject([{ status: 'pending', recipientCount: 0, deliveryCount: 0 }])

    await runQueue({ from: 1, minutes: UNTIL_GIVEN_UP })
    expect((await listNotificationJobs(db, all)).items).toMatchObject([{ status: 'failed', recipientCount: 0, deliveryCount: 0 }])
    expect(await getNotificationJob(db, jobId)).toMatchObject({ status: 'failed', attempts: 3, error: expect.any(String), deliveries: [] })
  })

  it('knows no job with an unknown number', async () => {
    expect(await getNotificationJob(db, 4711)).toBeNull()
  })
})

describe('getNotificationSummary', () => {
  const daysAgo = async (jobId: number, days: number) => {
    await testDb.db.update(testDb.schema.notificationJobs)
      .set({ createdAt: new Date(T0.getTime() - days * 86_400_000) })
      .where(eq(testDb.schema.notificationJobs.id, jobId))
  }

  it('counts final failures of the last 7 days per channel and everything that waits', async () => {
    const [withPush, mailOnly] = [await seedRecipient({ push: true }), await seedRecipient()]
    await daysAgo(await cancelEvent([withPush, mailOnly]), 1)
    await daysAgo(await cancelEvent([mailOnly]), 6)
    await daysAgo(await cancelEvent([withPush]), 8)
    await runQueue({ minutes: UNTIL_GIVEN_UP, fails: () => true })
    const unsent = await cancelEvent([mailOnly])
    await daysAgo(unsent, 1)
    await testDb.db.update(testDb.schema.notificationJobs).set({ payload: '{"_recipients":7}' })
      .where(eq(testDb.schema.notificationJobs.id, unsent))
    await runQueue({ from: 100, minutes: UNTIL_GIVEN_UP })
    await cancelEvent([mailOnly])
    await daysAgo(await cancelEvent([mailOnly]), 30)

    expect(await getNotificationSummary(db, T0)).toEqual({ waiting: 2, recentFailures: { email: 3, push: 1, unsent: 1 } })
  })

  it('does not count what the queue still retries', async () => {
    await daysAgo(await cancelEvent([await seedRecipient()]), 1)
    await runQueue({ fails: () => true })

    expect(await getNotificationSummary(db, T0)).toEqual({ waiting: 1, recentFailures: { email: 0, push: 0, unsent: 0 } })
  })
})
