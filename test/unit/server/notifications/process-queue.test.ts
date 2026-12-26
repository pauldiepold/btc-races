import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { InStatement } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { notify, type NotifyDb } from '~~/server/notifications/service'
import { processQueue, retryJob, type OutgoingDelivery } from '~~/server/notifications/process'
import type { NotificationRecipient } from '~~/server/notifications/recipients'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadJobStatus, loadNotificationDeliveries } from '../../../helpers/notification-jobs'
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

async function seedRecipient(opts: { suffix?: string, membershipStatus?: 'active' | 'inactive' } = {}): Promise<NotificationRecipient> {
  const email = `${opts.suffix ?? 'u'}-${Math.random()}@example.com`
  const firstName = opts.suffix ?? 'User'
  const userId = await seedUser(testDb, { email, firstName, membershipStatus: opts.membershipStatus ?? 'active' })
  return { userId, email, firstName }
}

async function seedRecipients(count: number): Promise<NotificationRecipient[]> {
  const users: NotificationRecipient[] = []
  for (let i = 0; i < count; i++) users.push(await seedRecipient({ suffix: `m${i}` }))
  return users
}

async function announce(recipients: NotificationRecipient[], actorUserId: number): Promise<number> {
  const { jobId } = await notify({
    type: 'thread_announcement',
    recipients,
    actorUserId,
    payload: { threadTitle: 'Wichtig', bodyMarkdown: 'Body', bodyHtml: '<p>Body</p>', threadLink: '/beitraege/1' },
  }, db)
  return jobId!
}

/** Fake-Transport: protokolliert jede Zustellung als `<kanal>:<userId>`. */
function recordingSender(opts: { failFor?: (d: OutgoingDelivery) => boolean } = {}) {
  const sent: string[] = []
  return {
    sent,
    sendDelivery: async (d: OutgoingDelivery) => {
      if (opts.failFor?.(d)) throw new Error('provider down')
      sent.push(`${d.channel}:${d.recipient.userId}`)
    },
  }
}

const T0 = new Date('2026-12-21T10:00:00Z')
const minutesLater = (m: number) => new Date(T0.getTime() + m * 60_000)

describe('processQueue — Massenversand in Chunks', () => {
  it('spreads a large announcement over several runs and sends every recipient exactly once', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const members = await seedRecipients(5)
    const jobId = await announce(members, admin.userId)
    const sender = recordingSender()

    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 2, now: () => T0 })
    expect(sender.sent).toHaveLength(2)
    expect(await loadJobStatus(testDb, jobId)).toBe('processing')

    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 2, now: () => minutesLater(1) })
    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 2, now: () => minutesLater(2) })
    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 2, now: () => minutesLater(3) })

    // Ankündigung: E-Mail verpflichtend; Push nur mit Abo → 5 E-Mails
    expect([...sender.sent].sort()).toEqual(members.map(m => `email:${m.userId}`).sort())
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('retries only the failed recipients and never resends to those already served', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const [ok, flaky] = await seedRecipients(2)
    const jobId = await announce([ok!, flaky!], admin.userId)

    let flakyDown = true
    const sender = recordingSender({ failFor: d => flakyDown && d.recipient.userId === flaky!.userId })

    await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => T0 })
    expect(sender.sent).toEqual([`email:${ok!.userId}`])
    expect(await loadJobStatus(testDb, jobId)).toBe('processing')

    // Backoff noch nicht abgelaufen → kein erneuter Versuch
    flakyDown = false
    await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(1) })
    expect(sender.sent).toEqual([`email:${ok!.userId}`])

    await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(3) })
    expect(sender.sent).toEqual([`email:${ok!.userId}`, `email:${flaky!.userId}`])
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('gives up on a recipient after three attempts and still completes the job', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const [ok, broken] = await seedRecipients(2)
    const jobId = await announce([ok!, broken!], admin.userId)
    const sender = recordingSender({ failFor: d => d.recipient.userId === broken!.userId })

    for (let minute = 0; minute <= 20; minute++) {
      await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(minute) })
    }

    const deliveries = await loadNotificationDeliveries(testDb)
    expect(deliveries.find(d => d.recipientId === broken!.userId)).toMatchObject({ status: 'failed', attempts: 3, error: 'provider down' })
    expect(sender.sent).toEqual([`email:${ok!.userId}`])
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('marks the job failed when no delivery could be sent at all', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const members = await seedRecipients(2)
    const jobId = await announce(members, admin.userId)
    const sender = recordingSender({ failFor: () => true })

    for (let minute = 0; minute <= 20; minute++) {
      await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(minute) })
    }

    expect(await loadJobStatus(testDb, jobId)).toBe('failed')
  })

  it('skips members who became inactive while a mass mailing is still running', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const [first, second] = await seedRecipients(2)
    const jobId = await announce([first!, second!], admin.userId)
    const sender = recordingSender()

    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 1, now: () => T0 })
    const servedFirst = sender.sent[0]!
    const remaining = servedFirst === `email:${first!.userId}` ? second! : first!

    await testDb.db.update(testDb.schema.users)
      .set({ membershipStatus: 'inactive' })
      .where(eq(testDb.schema.users.id, remaining.userId))

    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 1, now: () => minutesLater(1) })

    expect(sender.sent).toEqual([servedFirst])
    const deliveries = await loadNotificationDeliveries(testDb)
    expect(deliveries.find(d => d.recipientId === remaining.userId)?.status).toBe('skipped')
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('lets a small notification overtake a running mass mailing', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const members = await seedRecipients(6)
    await announce(members, admin.userId)
    const sender = recordingSender()

    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 2, now: () => T0 })

    const latecomer = await seedRecipient({ suffix: 'late' })
    const smallJob = await announce([latecomer], admin.userId)
    sender.sent.length = 0

    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 2, now: () => minutesLater(1) })

    expect(sender.sent).toContain(`email:${latecomer.userId}`)
    expect(await loadJobStatus(testDb, smallJob)).toBe('done')
  })

  it('never sends the same delivery twice when two runs overlap', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const members = await seedRecipients(6)
    await announce(members, admin.userId)
    const sender = recordingSender()

    // Zustellungen anlegen, ohne zu senden
    await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 0, now: () => T0 })
    await Promise.all([
      processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 4, now: () => minutesLater(1) }),
      processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 4, now: () => minutesLater(1) }),
    ])

    expect(sender.sent).toHaveLength(6)
    expect(new Set(sender.sent).size).toBe(6)
  })
})

describe('processQueue — Robustheit', () => {
  it('counts a job that nobody receives as completed', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const jobId = await announce([await seedRecipient({ membershipStatus: 'inactive' })], admin.userId)

    const result = await processQueue(db, { sendDelivery: recordingSender().sendDelivery, now: () => T0 })

    expect(await loadJobStatus(testDb, jobId)).toBe('done')
    expect(result).toEqual({ prepared: 1, sent: 0, failed: 0, skipped: 0, completed: 1 })
  })

  it('gives up on a job whose preparation crashed on the last attempt', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const jobId = await announce(await seedRecipients(1), admin.userId)
    // Lauf starb nach dem Beanspruchen des 3. Anlegeversuchs
    await testDb.db.update(testDb.schema.notificationJobs)
      .set({ attempts: 3, processedAt: T0 })
      .where(eq(testDb.schema.notificationJobs.id, jobId))

    await processQueue(db, { sendDelivery: recordingSender().sendDelivery, now: () => minutesLater(10) })

    expect(await loadJobStatus(testDb, jobId)).toBe('failed')
  })

  it('finishes jobs left over from the previous queue implementation', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const [served, missed] = await seedRecipients(2)
    const withDeliveries = await announce([served!, missed!], admin.userId)
    const withoutDeliveries = await announce([missed!], admin.userId)
    // Altbestand: Job hing in `processing`, Zustellungen ohne Versuchszähler
    await testDb.db.update(testDb.schema.notificationJobs)
      .set({ status: 'processing', attempts: 1, processedAt: T0 })
    await testDb.db.insert(testDb.schema.notificationDeliveries).values([
      { jobId: withDeliveries, channel: 'email', recipientId: served!.userId, status: 'sent', sentAt: T0 },
      { jobId: withDeliveries, channel: 'email', recipientId: missed!.userId, status: 'failed', error: 'old' },
    ])
    const sender = recordingSender()

    for (let minute = 1; minute <= 5; minute++) {
      await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(minute) })
    }

    expect(sender.sent.sort()).toEqual([`email:${missed!.userId}`, `email:${missed!.userId}`])
    expect(await loadJobStatus(testDb, withDeliveries)).toBe('done')
    expect(await loadJobStatus(testDb, withoutDeliveries)).toBe('done')
  })
})

describe('retryJob — Admin-Retry', () => {
  it('resends only the failed deliveries of a finished job', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const [ok, broken] = await seedRecipients(2)
    const jobId = await announce([ok!, broken!], admin.userId)

    let brokenDown = true
    const sender = recordingSender({ failFor: d => brokenDown && d.recipient.userId === broken!.userId })
    for (let minute = 0; minute <= 20; minute++) {
      await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(minute) })
    }
    expect(await loadJobStatus(testDb, jobId)).toBe('done')

    brokenDown = false
    expect(await retryJob(db, jobId)).toBe(true)
    await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(30) })

    expect(sender.sent).toEqual([`email:${ok!.userId}`, `email:${broken!.userId}`])
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('leaves deliveries alone that the queue still retries on its own', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const [broken, recent] = await seedRecipients(2)
    const jobId = await announce([broken!, recent!], admin.userId)
    const sender = recordingSender({ failFor: () => true })
    // Je Lauf eine Zustellung: die erste scheitert endgültig, die zweite erst einmal.
    for (const minute of [0, 5, 15, 16]) {
      await processQueue(db, { sendDelivery: sender.sendDelivery, batchSize: 1, now: () => minutesLater(minute) })
    }
    const before = await loadNotificationDeliveries(testDb)
    expect(before).toMatchObject([{ status: 'failed', attempts: 3 }, { status: 'failed', attempts: 1 }])

    await retryJob(db, jobId)

    expect(await loadNotificationDeliveries(testDb)).toEqual([{ ...before[0], status: 'pending', attempts: 0, error: null }, before[1]])
  })

  /** Die Datenbank bricht nach den ersten 15 Zustellungen ab, bei jedem Versuch. */
  async function failWhilePreparing(jobId: number) {
    await testDb.db.run(`create trigger outage before insert on notification_deliveries
      when (select count(*) from notification_deliveries) >= 15
      begin select raise(abort, 'database unavailable'); end`)
    for (let minute = 0; minute <= 20; minute++) {
      await processQueue(db, { sendDelivery: recordingSender().sendDelivery, now: () => minutesLater(minute) })
    }
    expect(await loadJobStatus(testDb, jobId)).toBe('failed')
    await testDb.db.run('drop trigger outage')
  }

  it('reaches every recipient exactly once when creating the deliveries broke off halfway', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const members = await seedRecipients(20)
    const jobId = await announce(members, admin.userId)
    await failWhilePreparing(jobId)
    const sender = recordingSender()

    await retryJob(db, jobId)
    for (const minute of [30, 31]) {
      await processQueue(db, { sendDelivery: sender.sendDelivery, now: () => minutesLater(minute) })
    }

    expect([...sender.sent].sort()).toEqual(members.map(m => `email:${m.userId}`).sort())
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('still sends what is retried while a run is closing the job', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const [broken] = await seedRecipients(1)
    const jobId = await announce([broken!], admin.userId)
    const down = recordingSender({ failFor: () => true })
    for (const minute of [0, 5]) await processQueue(db, { sendDelivery: down.sendDelivery, now: () => minutesLater(minute) })

    // Nach dem dritten Fehlschlag liest der Lauf den Job als fertig. Bevor er ihn abschließt, kommt der Retry.
    const client = testDb.db.$client
    const execute = client.execute.bind(client)
    let lastAttemptFailed = false
    vi.spyOn(client, 'execute').mockImplementation(async (statement: InStatement) => {
      const sqlText = typeof statement === 'string' ? statement : statement.sql
      if (lastAttemptFailed && sqlText.startsWith('update "notification_jobs"')) {
        lastAttemptFailed = false
        await retryJob(db, jobId)
      }
      return execute(statement)
    })
    const { completed } = await processQueue(db, {
      sendDelivery: async () => {
        lastAttemptFailed = true
        throw new Error('provider down')
      },
      now: () => minutesLater(15),
    })
    expect(lastAttemptFailed).toBe(false)
    expect(completed).toBe(0)

    const up = recordingSender()
    await processQueue(db, { sendDelivery: up.sendDelivery, now: () => minutesLater(16) })

    expect(up.sent).toEqual([`email:${broken!.userId}`])
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('does not restart a job whose deliveries are just being created', async () => {
    const admin = await seedRecipient({ suffix: 'admin' })
    const jobId = await announce(await seedRecipients(1), admin.userId)
    // Ein Lauf hat den Job beansprucht und ist noch nicht fertig.
    await testDb.db.update(testDb.schema.notificationJobs).set({ attempts: 1, processedAt: T0 })

    await retryJob(db, jobId)
    const { prepared } = await processQueue(db, { sendDelivery: recordingSender().sendDelivery, now: () => T0 })

    expect(prepared).toBe(0)
  })

  it('reports an unknown job', async () => {
    expect(await retryJob(db, 999)).toBe(false)
  })
})
