import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emailService } from '~~/server/email/service'
import { loadPreferences, savePreferences } from '~~/server/notifications/preferences'
import { processQueue } from '~~/server/notifications/process'
import { sendDelivery } from '~~/server/notifications/service'
import { sendWeeklyOverview } from '~~/server/notifications/weekly-overview'
import { connectDevice } from '~~/server/push/subscriptions'
import type { NotificationType } from '~~/shared/types/notifications'
import { loadNotificationDeliveries, loadNotificationJobs } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let coach: number
/** Schon eingeloggt, ohne Push-Gerät */
let kim: number

const LOGGED_IN = { lastLoginAt: new Date('2026-05-01T10:00:00Z') }

beforeEach(async () => {
  testDb = await createTestDb()
  coach = await seedUser(testDb)
  kim = await seedUser(testDb, { ...LOGGED_IN, firstName: 'Kim', email: 'kim@example.invalid' })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await testDb.cleanup()
})

/** Sonntage, 17:00 UTC */
const SUNDAY = '2026-05-10'
const NEXT_SUNDAY = '2026-05-17'

type EventValues = Partial<typeof testDb.schema.events.$inferInsert>

async function seedEvent(name: string, values: EventValues = {}) {
  await testDb.db.insert(testDb.schema.events)
    .values({ type: 'ladv', name, date: '2026-07-01', createdBy: coach, createdAt: new Date(`2026-05-08T10:00:00Z`), ...values })
}

const run = (day = SUNDAY, time = '17:00:00') =>
  sendWeeklyOverview(testDb.db, { now: new Date(`${day}T${time}Z`), siteUrl: 'http://test.local' })

/** Lauf des Crons, danach die Queue mit echtem Transport. Liefert je Adresse Betreff und Text. */
async function mailsOn(day = SUNDAY) {
  const sendEmail = vi.spyOn(emailService, 'sendEmail').mockResolvedValue()
  sendEmail.mockClear()
  await run(day)
  await processQueue(testDb.db, { sendDelivery: delivery => sendDelivery(delivery, testDb.db) })
  return sendEmail.mock.calls.map(([{ to, subject, text }]) => ({ to: to[0]!.address, subject, text }))
}

const subjectsOn = async (day?: string) => (await mailsOn(day)).map(mail => mail.subject)

const connect = (userId: number) =>
  connectDevice(testDb.db, userId, { endpoint: `https://push.test/${userId}`, keys: { auth: 'a', p256dh: 'p' }, deviceHint: 'Android' })
const chooseEmail = (type: NotificationType, enabled: boolean, userId = kim) =>
  savePreferences(testDb.db, { userId, isCoach: false }, [{ type, channel: 'email', enabled }])

describe('who gets the weekly overview', () => {
  beforeEach(() => seedEvent('Sportfest'))

  it('members who have logged in and have no push device', async () => {
    const withDevice = await seedUser(testDb, LOGGED_IN)
    await connect(withDevice)
    await seedUser(testDb) // noch nie eingeloggt

    expect(await mailsOn()).toMatchObject([{ to: 'kim@example.invalid', subject: 'Neues Event: Sportfest' }])
  })

  it('members with a push device who switched it on, without an additional push', async () => {
    await connect(kim)
    await chooseEmail('new_competition', true)

    expect(await subjectsOn()).toEqual(['Neues Event: Sportfest'])
    expect(await loadNotificationDeliveries(testDb)).toMatchObject([{ channel: 'email', recipientId: kim, status: 'sent' }])
  })

  it('members who had chosen email for new events before there were three topics', async () => {
    await connect(kim)
    await testDb.db.insert(testDb.schema.notificationPreferences).values({ userId: kim, notificationType: 'new_event', channel: 'email', enabled: 1 })

    expect(await subjectsOn()).toEqual(['Neues Event: Sportfest'])
  })

  it('no inactive members', async () => {
    await testDb.db.update(testDb.schema.users).set({ membershipStatus: 'inactive' })

    expect(await mailsOn()).toEqual([])
  })

  it('exactly those for whom the settings show email as on', async () => {
    const shown = async (userId: number) => (await loadPreferences(testDb.db, { userId, isCoach: false })).preferences.find(({ type }) => type === 'new_competition')!.email
    const newcomer = await seedUser(testDb)

    expect(await shown(kim)).toEqual({ enabled: true, mandatory: false, replacesPush: true, weekly: true })
    expect(await shown(newcomer)).toEqual({ enabled: false, mandatory: false, replacesPush: false, weekly: true })
    await chooseEmail('new_competition', false)
    expect(await shown(kim)).toMatchObject({ enabled: false })
    expect(await mailsOn()).toEqual([])
  })
})

describe('what the weekly overview contains', () => {
  it('name, date, place, deadline and link of every event, the next one first', async () => {
    await seedEvent('Ohne Termin', { type: 'social', date: null })
    await seedEvent('Herbstlauf', { type: 'competition', date: '2026-09-05' })
    await seedEvent('Sportfest', { date: '2026-06-06', location: 'Stadion', registrationDeadline: '2026-05-20' })

    const [mail] = await mailsOn()
    expect(mail!.subject).toBe('Neue Events: Sportfest, Herbstlauf und 1 weiteres')
    for (const fact of ['Hallo Kim', 'Sa, 6. Juni 2026', 'Stadion', 'Meldeschluss: Mi, 20. Mai 2026']) expect(mail!.text).toContain(fact)
    const [first] = (await loadNotificationJobs(testDb))[0]!.payload.events as { eventLink: string }[]
    expect(mail!.text).toContain(first!.eventLink)
  })

  it('only the chosen categories, and no email when nothing is left', async () => {
    await seedEvent('Sportfest')
    await seedEvent('Bahntraining', { type: 'training' })
    await chooseEmail('new_competition', false)
    expect(await subjectsOn()).toEqual(['Neues Event: Bahntraining'])

    await chooseEmail('new_training', false)
    await seedEvent('Dauerlauf', { type: 'training', createdAt: new Date('2026-05-12T10:00:00Z') })
    expect(await subjectsOn(NEXT_SUNDAY)).toEqual([])
  })

  it('no cancelled, past or own events', async () => {
    await seedEvent('Abgesagt', { cancelledAt: new Date('2026-05-09T10:00:00Z') })
    await seedEvent('Vorbei', { date: '2026-05-09' })
    await seedEvent('Eigenes', { createdBy: kim })
    expect(await mailsOn()).toEqual([])

    // Der letzte Tag zählt, und heute ist noch nicht vorbei.
    await seedEvent('Läuft noch', { date: '2026-05-08', endDate: '2026-05-10' })
    expect(await subjectsOn()).toEqual(['Neues Event: Läuft noch'])
  })
})

describe('which period it covers', () => {
  it('the last seven days the first time', async () => {
    await seedEvent('Zu alt', { createdAt: new Date('2026-05-03T16:59:59Z') })
    await seedEvent('Gerade noch', { createdAt: new Date('2026-05-03T17:00:00Z') })

    expect(await subjectsOn()).toEqual(['Neues Event: Gerade noch'])
  })

  it('everything since the last overview after that, each event once', async () => {
    await seedEvent('Erstes', { createdAt: new Date('2026-05-10T16:59:59Z') })
    await seedEvent('Zweites', { createdAt: new Date('2026-05-10T17:00:00Z') })

    expect(await subjectsOn()).toEqual(['Neues Event: Erstes'])
    expect(await subjectsOn(NEXT_SUNDAY)).toEqual(['Neues Event: Zweites'])
    expect(await subjectsOn('2026-05-24')).toEqual([])
  })

  it('also what came up in weeks without an overview', async () => {
    await seedEvent('Erstes')
    await mailsOn()
    await seedEvent('Zweites', { createdAt: new Date('2026-05-12T10:00:00Z') })

    // Am 17. Mai fiel der Lauf aus.
    expect(await subjectsOn('2026-05-24')).toEqual(['Neues Event: Zweites'])
  })

  it('again what an overview contained that reached nobody', async () => {
    await seedEvent('Erstes', { createdAt: new Date('2026-05-04T10:00:00Z') })
    await run()
    await testDb.db.update(testDb.schema.notificationJobs).set({ status: 'failed' })

    expect(await subjectsOn(NEXT_SUNDAY)).toEqual(['Neues Event: Erstes'])
  })
})

describe('repeated runs on the same day', () => {
  it('send nothing twice, and new events wait for the next overview', async () => {
    await seedEvent('Erstes')
    await run()
    await seedEvent('Zweites', { createdAt: new Date('2026-05-10T18:00:00Z') })

    expect(await run(SUNDAY, '19:00:00')).toMatchObject({ jobId: null })
    expect(await loadNotificationJobs(testDb)).toHaveLength(1)
    expect(await subjectsOn(NEXT_SUNDAY)).toEqual(['Neues Event: Erstes', 'Neues Event: Zweites'])
  })

  it('do not start again after the first overview failed', async () => {
    await seedEvent('Erstes')
    await run()
    await testDb.db.update(testDb.schema.notificationJobs).set({ status: 'failed' })

    expect(await run(SUNDAY, '19:00:00')).toMatchObject({ jobId: null })
  })

  it('create one job when they run at the same time', async () => {
    await seedEvent('Erstes')
    const results = await Promise.all([run(), run(), run()])

    expect(results.filter(({ jobId }) => jobId !== null)).toHaveLength(1)
    expect(await loadNotificationJobs(testDb)).toHaveLength(1)
  })
})
