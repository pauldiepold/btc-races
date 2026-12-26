import { sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emailService } from '~~/server/email/service'
import { sendDailyLadvTodos } from '~~/server/notifications/daily-ladv-todos'
import { sendMorningNotifications } from '~~/server/notifications/morning-run'
import { savePreferences } from '~~/server/notifications/preferences'
import { processQueue } from '~~/server/notifications/process'
import { pushService } from '~~/server/notifications/push'
import { sendDelivery } from '~~/server/notifications/service'
import { connectDevice } from '~~/server/push/subscriptions'
import type { NotificationChannel } from '~~/shared/types/notifications'
import { loadNotificationDeliveries, loadNotificationJobs } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let coach: number
let kim: number

const sendEmail = vi.spyOn(emailService, 'sendEmail')
const sendPush = vi.spyOn(pushService, 'sendPushToUser')

beforeEach(async () => {
  sendEmail.mockResolvedValue()
  sendPush.mockResolvedValue()
  testDb = await createTestDb()
  coach = await seedUser(testDb, { firstName: 'Lena', email: 'lena@example.invalid', rolesOverride: ['coach'] })
  kim = await seedUser(testDb, { firstName: 'Kim', lastName: 'Beck' })
})

afterEach(async () => {
  vi.clearAllMocks()
  await testDb.cleanup()
})

const TODAY = '2026-05-15'
const LADV_100 = { discipline: 'L100', ageClass: 'M' }
const LADV_800 = { discipline: 'L800', ageClass: 'M' }

type EventValues = Partial<typeof testDb.schema.events.$inferInsert>
type RegistrationValues = Partial<typeof testDb.schema.registrations.$inferInsert>

async function register(eventId: number, values: RegistrationValues = {}) {
  await testDb.db.insert(testDb.schema.registrations)
    .values({ eventId, userId: kim, status: 'registered', wishDisciplines: [LADV_100], ...values })
}

/** LADV-Wettkampf im Juli. Kim ist angemeldet und noch nicht in LADV gemeldet, das ist ein Todo. */
async function seedEvent(name: string, registrationDeadline: string | null, values: EventValues = {}, registration: RegistrationValues | null = {}) {
  const [event] = await testDb.db.insert(testDb.schema.events)
    .values({ type: 'ladv', name, date: '2026-07-01', registrationDeadline, createdBy: coach, ...values })
    .returning()
  if (registration) await register(event!.id, registration)
  return event!.id
}

const run = (day = TODAY, time = '07:15:00') =>
  sendDailyLadvTodos(testDb.db, { now: new Date(`${day}T${time}Z`), siteUrl: 'http://test.local' })
const deliver = () => processQueue(testDb.db, { sendDelivery: delivery => sendDelivery(delivery, testDb.db) })

/** Lauf am Morgen, danach die Queue mit echtem Transport. Liefert die E-Mails, Leerraum zusammengefasst. */
async function mailsOn(day?: string) {
  sendEmail.mockClear()
  await run(day)
  await deliver()
  return sendEmail.mock.calls.map(([{ to, subject, text }]) => ({ to: to[0]!.address, subject, text: text!.replace(/\s+/g, ' ') }))
}

/** Prüft, dass die Angaben in dieser Reihenfolge im Text stehen. */
function expectInOrder(text: string, facts: string[]) {
  let position = 0
  for (const fact of facts) {
    const found = text.indexOf(fact, position)
    expect(found, `"${fact}" in: ${text.slice(position)}`).toBeGreaterThanOrEqual(0)
    position = found + fact.length
  }
}

describe('when coaches get the daily LADV todos', () => {
  it.each([
    ['2026-05-14', 0],
    ['2026-05-15', 1],
    ['2026-05-20', 1],
    ['2026-05-21', 0],
    [null, 0],
  ])('on May 15 with a deadline on %s: %i email', async (deadline, count) => {
    await seedEvent('Sportfest', deadline)
    expect(await mailsOn()).toHaveLength(count)
  })

  it('not when nothing is left to report', async () => {
    await seedEvent('Sportfest', '2026-05-16', {}, { ladvDisciplines: [LADV_100] })
    expect(await mailsOn()).toEqual([])
  })

  it.each<[string, EventValues]>([
    ['cancelled', { cancelledAt: new Date('2026-05-10T10:00:00Z') }],
    ['past', { date: '2026-05-14' }],
    ['reported by the members themselves', { type: 'ladv_external' }],
  ])('not for an event that is %s', async (_, values) => {
    await seedEvent('Sportfest', '2026-05-16', values)
    expect(await mailsOn()).toEqual([])
  })

  it('still for an event on its last day', async () => {
    await seedEvent('Sportfest', TODAY, { date: '2026-05-14', endDate: TODAY })
    expect(await mailsOn()).toHaveLength(1)
  })

  it('for inactive members only when an old entry has to be withdrawn', async () => {
    const former = await seedUser(testDb, { firstName: 'Tom', lastName: 'Fort', membershipStatus: 'inactive' })
    await seedEvent('Sportfest', '2026-05-16', {}, { userId: former })
    expect(await mailsOn()).toEqual([])

    await seedEvent('Abendlauf', '2026-05-16', {}, { userId: former, status: 'canceled', ladvDisciplines: [LADV_100] })
    const [mail] = await mailsOn()
    expectInOrder(mail!.text, ['Abendlauf', 'Tom Fort', 'Abmelden: 100 m, Männer'])
    expect(mail!.text).not.toContain('Sportfest')
  })

  it('at most once per day in Berlin, also after the first one failed', async () => {
    await seedEvent('Sportfest', '2026-05-16')
    await run()
    await testDb.db.update(testDb.schema.notificationJobs).set({ status: 'failed' })

    expect(await run(TODAY, '21:59:00')).toMatchObject({ jobId: null })
    // In Berlin ist schon der 16. Mai.
    expect((await run(TODAY, '22:00:00')).jobId).not.toBeNull()
    expect(await loadNotificationJobs(testDb)).toHaveLength(2)
  })
})

describe('who gets them, and how', () => {
  const connect = (userId = coach) =>
    connectDevice(testDb.db, userId, { endpoint: `https://push.test/${userId}`, keys: { auth: 'a', p256dh: 'p' }, deviceHint: 'Android' })
  const choose = (channel: NotificationChannel, enabled: boolean) =>
    savePreferences(testDb.db, { userId: coach, isCoach: true }, [{ type: 'daily_ladv_todos', channel, enabled }])
  async function arrived() {
    await run()
    await deliver()
    return (await loadNotificationDeliveries(testDb)).map(({ recipientId, channel }) => ({ recipientId, channel }))
  }

  beforeEach(() => seedEvent('Sportfest', '2026-05-16'))

  it('active coaches by email only, also with a push device', async () => {
    await connect()
    await seedUser(testDb, { rolesOverride: ['coach'], membershipStatus: 'inactive' })
    await seedUser(testDb, { rolesOverride: ['board'] })
    // Superuser ohne die Rolle
    await seedUser(testDb, { email: 'paul@diepold.de' })

    expect(await arrived()).toEqual([{ recipientId: coach, channel: 'email' }])
  })

  it('nobody who switched the email off', async () => {
    await choose('email', false)
    expect(await arrived()).toEqual([])
  })

  it('by push, too, when switched on', async () => {
    await connect()
    await choose('push', true)

    expect((await arrived()).map(({ channel }) => channel).sort()).toEqual(['email', 'push'])
    expect(sendPush.mock.lastCall!.slice(0, 2)).toEqual([coach, {
      title: '1 LADV-Todo steht an',
      body: 'Nächster Meldeschluss 16. Mai: Sportfest',
      url: 'http://test.local/admin/ladv-todos',
    }])
  })
})

describe('what they contain', () => {
  it('the todos by event, the next deadline first, with person and what to do', async () => {
    const mara = await seedUser(testDb, { firstName: 'Mara', lastName: 'Adam' })
    await seedEvent('Hallenmeisterschaft', '2026-05-20', { location: 'Halle' })
    const next = await seedEvent('Sportfest', '2026-05-16', {}, { wishDisciplines: [LADV_800], ladvDisciplines: [LADV_100] })
    await register(next, { userId: mara, status: 'canceled', ladvDisciplines: [LADV_100] })

    const [mail] = await mailsOn()
    expect(mail).toMatchObject({ to: 'lena@example.invalid', subject: '3 LADV-Todos, nächster Meldeschluss 16. Mai' })
    expectInOrder(mail!.text, [
      // Überschriften stehen in der Textfassung in Großbuchstaben.
      '3 LADV-TODOS STEHEN AN',
      'Hallo Lena, in LADV ist noch etwas zu tun. Der nächste Meldeschluss ist am 16. Mai.',
      'LADV-Todos ansehen', 'http://test.local/admin/ladv-todos',
      'Sportfest', 'Mi, 1. Juli 2026', 'Meldeschluss: Sa, 16. Mai 2026',
      'Kim Beck', 'Abmelden: 100 m, Männer', 'Anmelden: 800 m, Männer',
      'Mara Adam', 'Abmelden: 100 m, Männer',
      'Hallenmeisterschaft', 'Halle', 'Meldeschluss: Mi, 20. Mai 2026',
      'Kim Beck', 'Anmelden: 100 m, Männer',
    ])
    expect(mail!.text).not.toMatch(/abgelaufen|weitere/i)
  })

  it('expired deadlines in their own section, and only the number of later ones', async () => {
    await seedEvent('Ohne Frist', null)
    await seedEvent('Später', '2026-05-21')
    await seedEvent('Verpasst', '2026-05-10')
    await seedEvent('Sportfest', '2026-05-16')

    const [mail] = await mailsOn()
    expect(mail!.subject).toBe('1 LADV-Todo, nächster Meldeschluss 16. Mai')
    expectInOrder(mail!.text, [
      'Sportfest', 'MELDESCHLUSS ABGELAUFEN', 'Verpasst', 'Meldeschluss: So, 10. Mai 2026', 'Kim Beck',
      'Dazu kommen 2 weitere Todos mit späterem oder ohne Meldeschluss.',
    ])
    expect(mail!.text).not.toMatch(/Ohne Frist|Später/)
  })

  it('a push that names the next event and how many follow', async () => {
    await connectDevice(testDb.db, coach, { endpoint: 'https://push.test/1', keys: { auth: 'a', p256dh: 'p' }, deviceHint: 'Android' })
    await savePreferences(testDb.db, { userId: coach, isCoach: true }, [{ type: 'daily_ladv_todos', channel: 'push', enabled: true }])
    await seedEvent('Abendlauf', '2026-05-17')
    await seedEvent('Sportfest', '2026-05-16')
    await seedEvent('Meeting', '2026-05-18')
    await run()
    await deliver()

    expect(sendPush.mock.lastCall![1]).toMatchObject({
      title: '3 LADV-Todos stehen an',
      body: 'Nächster Meldeschluss 16. Mai: Sportfest. Dazu 2 weitere Wettkämpfe.',
    })
  })
})

describe('the run in the morning', () => {
  const morning = () => sendMorningNotifications(testDb.db, { now: new Date(`${TODAY}T07:15:00Z`), siteUrl: 'http://test.local' })
  const createdTypes = async () => (await loadNotificationJobs(testDb)).map(job => job.type).sort()
  const breakRegistration = (eventId: number) =>
    testDb.db.run(sql`update registrations set ladv_disciplines = '{' where event_id = ${eventId}`)

  it('creates reminders and LADV todos', async () => {
    await seedEvent('Sportfest', '2026-05-16')
    await seedEvent('Straßenlauf', null, { type: 'competition', date: '2026-05-17' })

    expect(await morning()).toMatchObject({ reminders: [{ type: 'reminder_event', status: 'created' }], ladvTodos: { todos: 1 } })
    expect(await createdTypes()).toEqual(['daily_ladv_todos', 'reminder_event'])
  })

  it('still sends the reminders when the LADV todos fail, and logs what failed and why', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await breakRegistration(await seedEvent('Kaputt', '2026-05-16'))
    await seedEvent('Straßenlauf', null, { type: 'competition', date: '2026-05-17' })

    await expect(morning()).rejects.toThrow(/LADV-Todos/)
    expect(log.mock.calls).toEqual([['[Morgenlauf] Tägliche LADV-Todos:', expect.any(Error)]])
    log.mockRestore()
    expect(await createdTypes()).toEqual(['reminder_event'])
  })

  it('still sends the LADV todos when a reminder fails, and logs which one and why', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = await seedEvent('Kaputt', null, { type: 'competition', date: '2026-05-17' })
    await breakRegistration(broken)
    await seedEvent('Sportfest', '2026-05-16')

    expect(await morning()).toMatchObject({ reminders: [{ status: 'error' }] })
    expect(log.mock.calls).toEqual([[`[Morgenlauf] reminder_event zu Event ${broken}:`, expect.any(Error)]])
    log.mockRestore()
    expect(await createdTypes()).toEqual(['daily_ladv_todos'])
  })
})
