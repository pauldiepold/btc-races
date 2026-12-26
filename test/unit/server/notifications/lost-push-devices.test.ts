import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { emailService } from '~~/server/email/service'
import { getNotificationJob } from '~~/server/notifications/job-overview'
import { savePreferences } from '~~/server/notifications/preferences'
import { processQueue, retryJob } from '~~/server/notifications/process'
import { notify, sendDelivery, type NotifyDb } from '~~/server/notifications/service'
import { connectDevice, disconnectDevice } from '~~/server/push/subscriptions'
import { useRuntimeConfig } from '../../../helpers/nuxt-imports'
import { loadJobStatus } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, D1_MAX_PARAMS, type TestDb } from '../../../helpers/test-db'

/** Echte Queue mit echtem Transport. Erfunden sind nur die Antworten von Push-Dienst und E-Mail-Provider. */

let testDb: TestDb
let db: NotifyDb
let keys: { auth: string, p256dh: string }
let member: number

type PushAnswer = 'ok' | 'gone' | 'down'
/** Antwort je Gerät. Ohne Eintrag kommt der Push an. */
const answers = new Map<string, PushAnswer>()
const pushed: string[] = []
const sendEmail = vi.spyOn(emailService, 'sendEmail')

const base64Url = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes as Uint8Array).toString('base64url')

beforeAll(async () => {
  const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const rawPublicKey = base64Url(await crypto.subtle.exportKey('raw', publicKey))
  keys = { auth: base64Url(crypto.getRandomValues(new Uint8Array(16))), p256dh: rawPublicKey }
  const vapidPrivateKey = (await crypto.subtle.exportKey('jwk', privateKey)).d
  vi.stubGlobal('useRuntimeConfig', () => ({
    public: { ...useRuntimeConfig().public, vapidPublicKey: rawPublicKey },
    vapidSubject: 'mailto:push@example.invalid',
    vapidPrivateKey,
  }))
  vi.stubGlobal('fetch', async (url: string) => {
    const device = url.split('/').at(-1)!
    const answer = answers.get(device) ?? 'ok'
    if (answer === 'ok') pushed.push(device)
    return new Response(null, { status: { ok: 201, gone: 410, down: 503 }[answer] })
  })
})

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
  member = await seedUser(testDb, { email: 'kim@example.invalid' })
  answers.clear()
  pushed.length = 0
  sendEmail.mockReset().mockResolvedValue()
})

afterEach(async () => {
  await testDb.cleanup()
})

const endpoint = (device: string) => `https://push.test/${device}`
const connect = (device: string, userId = member) => connectDevice(db, userId, { endpoint: endpoint(device), keys, deviceHint: 'Android' })
const disconnect = (device: string) => disconnectDevice(db, member, endpoint(device))

const event = { eventName: 'Sportfest', eventLink: 'http://test.local/1', eventType: 'ladv' as const }
const recipient = (userId = member) => ({ userId, email: `m${userId}@example.invalid` })

const notifyPersonal = async (userIds = [member]) =>
  (await notify({ type: 'reminder_event', recipients: userIds.map(recipient), payload: event }, db)).jobId!
const notifyImportant = async () =>
  (await notify({ type: 'event_canceled', recipients: [recipient()], payload: event }, db)).jobId!
const notifyCasual = async () =>
  (await notify({ type: 'new_competition', recipients: [recipient()], actorUserId: await seedUser(testDb), payload: event }, db)).jobId!

const T0 = new Date('2026-12-21T10:00:00Z')

async function runQueue({ from = 0, minutes = 0, ...options }: { from?: number, minutes?: number, batchSize?: number } = {}) {
  for (let minute = from; minute <= from + minutes; minute++) {
    await processQueue(db, { ...options, sendDelivery: d => sendDelivery(d, db), now: () => new Date(T0.getTime() + minute * 60_000) })
  }
}
/** So lange, dass alle automatischen Versuche vorbei sind. */
const UNTIL_GIVEN_UP = 20

/** Zustellungen, wie die Verwaltung sie zeigt: „push skipped“. */
const deliveriesOf = async (jobId: number) =>
  (await getNotificationJob(db, jobId))!.deliveries.map(({ channel, status }) => `${channel} ${status}`)
const mailsTo = () => sendEmail.mock.calls.map(([message]) => message.to[0]!.address)

describe('a personal message to a member without a reachable push device', () => {
  it('arrives by email instead when all devices have expired', async () => {
    await connect('phone')
    await connect('laptop')
    answers.set('phone', 'gone').set('laptop', 'gone')
    const jobId = await notifyPersonal()

    await runQueue()
    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email pending'])
    expect(await loadJobStatus(testDb, jobId)).toBe('processing')

    await runQueue({ from: 1 })
    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
    expect(mailsTo()).toEqual([recipient().email])
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('arrives by email instead when the device was disconnected before sending', async () => {
    await connect('phone')
    const jobId = await notifyPersonal()
    await runQueue({ batchSize: 0 })
    await disconnect('phone')

    await runQueue({ from: 1, minutes: 1 })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
  })

  it('does not arrive by email when the member switched it off, even after the message was triggered', async () => {
    await connect('phone')
    answers.set('phone', 'gone')
    const jobId = await notifyPersonal()
    await runQueue({ batchSize: 0 })
    await savePreferences(db, { userId: member, isCoach: false }, [{ type: 'reminder_event', channel: 'email', enabled: false }])

    await runQueue({ from: 1, minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped'])
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('arrives by email only once when the member gets both channels anyway', async () => {
    await connect('phone')
    answers.set('phone', 'gone')
    await savePreferences(db, { userId: member, isCoach: false }, [{ type: 'reminder_event', channel: 'email', enabled: true }])
    const jobId = await notifyPersonal()

    await runQueue({ minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
    expect(mailsTo()).toHaveLength(1)
  })

  it('reaches everyone of a large job exactly once within the limits of D1', async () => {
    const members = [member]
    for (let i = 0; i < 119; i++) members.push(await seedUser(testDb))
    for (const userId of members) {
      await connect(`d${userId}`, userId)
      answers.set(`d${userId}`, 'gone')
    }
    testDb.queries.length = 0
    const jobId = await notifyPersonal(members)

    await runQueue({ minutes: UNTIL_GIVEN_UP })

    expect(mailsTo().sort()).toEqual(members.map(userId => recipient(userId).email).sort())
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
    expect(Math.max(...testDb.queries.map(({ params }) => params.length))).toBeLessThanOrEqual(D1_MAX_PARAMS)
  })
})

describe('push devices that are only partly or temporarily out of reach', () => {
  it('sends no email when one of the devices got the push', async () => {
    await connect('phone')
    await connect('laptop')
    answers.set('phone', 'gone')
    const jobId = await notifyPersonal()

    await runQueue({ minutes: UNTIL_GIVEN_UP })

    expect(pushed).toEqual(['laptop'])
    expect(await deliveriesOf(jobId)).toEqual(['push sent'])
    expect(mailsTo()).toEqual([])
  })

  it('tries again while a device may still come back', async () => {
    await connect('phone')
    await connect('laptop')
    answers.set('phone', 'gone').set('laptop', 'down')
    const jobId = await notifyPersonal()
    await runQueue()
    expect(await deliveriesOf(jobId)).toEqual(['push pending'])

    answers.set('laptop', 'ok')
    await runQueue({ from: 5 })

    expect(pushed).toEqual(['laptop'])
    expect(await deliveriesOf(jobId)).toEqual(['push sent'])
  })

  it('falls back to email when the last device expires on a later attempt', async () => {
    await connect('phone')
    await connect('laptop')
    answers.set('phone', 'gone').set('laptop', 'down')
    const jobId = await notifyPersonal()
    await runQueue()

    answers.set('laptop', 'gone')
    await runQueue({ from: 5, minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
    expect(mailsTo()).toHaveLength(1)
  })

  it('stays a failure without an email when the push service is down for good', async () => {
    await connect('phone')
    answers.set('phone', 'down')
    const jobId = await notifyPersonal()

    await runQueue({ minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push failed'])
    expect(await loadJobStatus(testDb, jobId)).toBe('failed')
  })
})

describe('messages of the other levels', () => {
  it('important: the push is skipped, the email goes out once as always', async () => {
    await connect('phone')
    answers.set('phone', 'gone')
    const jobId = await notifyImportant()

    await runQueue({ minutes: UNTIL_GIVEN_UP })

    expect((await deliveriesOf(jobId)).sort()).toEqual(['email sent', 'push skipped'])
    expect(mailsTo()).toHaveLength(1)
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('casual: the push is skipped and nothing replaces it', async () => {
    await connect('phone')
    answers.set('phone', 'gone')
    const jobId = await notifyCasual()

    await runQueue({ minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped'])
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })
})

describe('when a run breaks off or is repeated', () => {
  beforeEach(async () => {
    await connect('phone')
    answers.set('phone', 'gone')
  })

  it('catches up when it broke off after deleting the device', async () => {
    const jobId = await notifyPersonal()
    // Wie ein beendeter Worker: Das Gerät ist gelöscht, die Zustellung bleibt ohne Ergebnis liegen.
    await testDb.db.run(`create trigger outage before update on notification_deliveries when new.status = 'skipped'
      begin select raise(abort, 'worker gone'); end`)
    await expect(runQueue()).rejects.toThrow()
    await testDb.db.run('drop trigger outage')
    expect(await deliveriesOf(jobId)).toEqual(['push pending'])

    await runQueue({ from: 1, minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
    expect(mailsTo()).toHaveLength(1)
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('does not skip the push for good when the email could not be created', async () => {
    const jobId = await notifyPersonal()
    await testDb.db.run(`create trigger outage before insert on notification_deliveries when new.channel = 'email'
      begin select raise(abort, 'database unavailable'); end`)
    await expect(runQueue()).rejects.toThrow()
    await testDb.db.run('drop trigger outage')
    expect(await deliveriesOf(jobId)).toEqual(['push pending'])

    await runQueue({ from: 1, minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
  })

  it('leaves the delivery to the run that took it over', async () => {
    const jobId = await notifyPersonal()
    // Der erste Lauf hängt so lange im Push-Dienst, dass ein zweiter übernimmt und fertig wird.
    await processQueue(db, {
      now: () => T0,
      sendDelivery: async (delivery) => {
        await runQueue({ from: 6, minutes: 4 })
        return sendDelivery(delivery, db)
      },
    })
    await runQueue({ from: 11, minutes: UNTIL_GIVEN_UP })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
    expect(mailsTo()).toHaveLength(1)
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })

  it('leaves a job alone that others gave up on in the meantime', async () => {
    const jobId = await notifyPersonal()
    const { skipped } = await processQueue(db, {
      now: () => T0,
      sendDelivery: async (delivery) => {
        answers.set('phone', 'down')
        await runQueue({ from: 6, minutes: UNTIL_GIVEN_UP })
        answers.set('phone', 'gone')
        return sendDelivery(delivery, db)
      },
    })

    // Eine E-Mail in einem abgeschlossenen Versand ginge nie mehr raus.
    expect(await deliveriesOf(jobId)).toEqual(['push failed'])
    expect(await loadJobStatus(testDb, jobId)).toBe('failed')
    expect(skipped).toBe(0)
  })

  it('retries a failed email on demand without a second one', async () => {
    const jobId = await notifyPersonal()
    sendEmail.mockRejectedValue(new Error('provider down'))
    await runQueue({ minutes: UNTIL_GIVEN_UP })
    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email failed'])
    expect(await loadJobStatus(testDb, jobId)).toBe('failed')

    sendEmail.mockReset().mockResolvedValue()
    await retryJob(db, jobId)
    await runQueue({ from: 30, minutes: 1 })

    expect(await deliveriesOf(jobId)).toEqual(['push skipped', 'email sent'])
    expect(mailsTo()).toHaveLength(1)
    expect(await loadJobStatus(testDb, jobId)).toBe('done')
  })
})
