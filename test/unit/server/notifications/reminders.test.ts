import { eq, notInArray } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emailService } from '~~/server/email/service'
import { processQueue } from '~~/server/notifications/process'
import { pushService } from '~~/server/notifications/push'
import { sendDueReminders } from '~~/server/notifications/reminders'
import { sendDelivery } from '~~/server/notifications/service'
import { addDaysToIsoDate } from '~~/shared/utils/notification/reminder-dates'
import { connectDevice } from '~~/server/push/subscriptions'
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { seedUser } from '../../../helpers/seed-user'

let testDb: TestDb
let memberId: number
let coachId: number

beforeEach(async () => {
  testDb = await createTestDb()
  memberId = await seedUser(testDb)
  coachId = await seedUser(testDb, { rolesOverride: ['coach'] })
})

afterEach(() => testDb.cleanup())

type EventValues = Partial<typeof testDb.schema.events.$inferInsert>

async function seedEvent(values: EventValues, { registered = true } = {}) {
  const [event] = await testDb.db.insert(testDb.schema.events)
    .values({ type: 'ladv', name: 'Testlauf', createdBy: coachId, ...values })
    .returning()
  if (registered) await register(event!.id)
  return event!.id
}

const register = (eventId: number, status: RegistrationStatus = 'registered') =>
  testDb.db.insert(testDb.schema.registrations).values({ eventId, userId: memberId, status })

const reschedule = (eventId: number, values: EventValues) =>
  testDb.db.update(testDb.schema.events).set(values).where(eq(testDb.schema.events.id, eventId))

/** Lauf des Crons um 7:15 UTC an diesem Tag. Liefert die neu angelegten Erinnerungen. */
async function runOn(day: string) {
  const { notificationJobs } = testDb.schema
  const now = new Date(`${day}T07:15:00Z`)
  const earlier = (await loadNotificationJobs(testDb)).map(job => job.id)
  const results = await sendDueReminders(testDb.db, { now, siteUrl: 'http://test.local' })
  expect(results.filter(r => r.status === 'error')).toEqual([])
  // `createdAt` setzt die Datenbank nach der echten Uhr
  await testDb.db.update(notificationJobs).set({ createdAt: now }).where(notInArray(notificationJobs.id, earlier))
  return results.filter(r => r.status === 'created').map(r => r.type)
}

async function runOnEach(days: string[]) {
  const sent: Record<string, string[]> = {}
  for (const day of days) sent[day] = await runOn(day)
  return sent
}

const MAY = ['2026-05-12', '2026-05-13', '2026-05-14', '2026-05-15', '2026-05-16', '2026-05-17', '2026-05-18', '2026-05-19', '2026-05-20', '2026-05-21']

describe('sendDueReminders', () => {
  it('reminds members seven and coaches three days before the deadline, each once', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20' })
    expect(await runOnEach(MAY)).toEqual({
      '2026-05-12': [],
      '2026-05-13': ['reminder_deadline_athlete'],
      '2026-05-14': [],
      '2026-05-15': [],
      '2026-05-16': [],
      '2026-05-17': ['reminder_deadline_admin'],
      '2026-05-18': [],
      '2026-05-19': [],
      '2026-05-20': [],
      '2026-05-21': [],
    })
    const jobs = await loadNotificationJobs(testDb)
    expect(jobs.map(job => job.payload._recipients.map(r => r.userId))).toEqual([[memberId], [coachId]])
  })

  it('reminds members once, two days before the first day of the event', async () => {
    await seedEvent({ date: '2026-05-20', endDate: '2026-05-22' })
    const sent = await runOnEach(MAY)
    expect(sent['2026-05-18']).toEqual(['reminder_event'])
    expect(Object.values(sent).flat()).toHaveLength(1)
  })

  it('catches up on the next day when a run was missed', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20' })
    await seedEvent({ date: '2026-05-20' })
    expect(await runOn('2026-05-14')).toEqual(['reminder_deadline_athlete'])
    expect(await runOn('2026-05-18')).toEqual(['reminder_deadline_admin', 'reminder_event'])
  })

  it('catches up for one day only', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20', date: '2026-05-22' })
    expect(await runOn('2026-05-15')).toEqual([])
    expect(await runOn('2026-05-19')).toEqual([])
    expect(await runOn('2026-05-22')).toEqual([])
  })

  it('reminds the first member who registers a day after the reminder was due', async () => {
    const eventId = await seedEvent({ registrationDeadline: '2026-05-20' }, { registered: false })
    expect(await runOn('2026-05-13')).toEqual([])
    await register(eventId)
    expect(await runOn('2026-05-14')).toEqual(['reminder_deadline_athlete'])
  })

  it('starts again the next day when the reminder reached nobody', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20' })
    await runOn('2026-05-13')
    await testDb.db.update(testDb.schema.notificationJobs).set({ status: 'failed' })
    expect(await runOn('2026-05-14')).toEqual(['reminder_deadline_athlete'])
  })

  it.each([
    ['reminder_deadline_athlete', 'registrationDeadline', '2026-05-13', '2026-05-20'],
    ['reminder_deadline_admin', 'registrationDeadline', '2026-05-17', '2026-05-24'],
    ['reminder_event', 'date', '2026-05-18', '2026-05-25'],
  ] as const)('sends %s again, once, when the day in %s moves after it', async (type, field, firstRun, secondRun) => {
    const eventId = await seedEvent({ [field]: '2026-05-20' })
    expect(await runOn(firstRun)).toEqual([type])

    await reschedule(eventId, { [field]: '2026-05-27' })
    expect(await runOn(secondRun)).toContain(type)
    expect(await runOn(addDaysToIsoDate(secondRun, 1))).not.toContain(type)
  })

  it('reminds again when the event moves by a single day', async () => {
    const eventId = await seedEvent({ date: '2026-05-20' })
    expect(await runOn('2026-05-18')).toEqual(['reminder_event'])
    await reschedule(eventId, { date: '2026-05-21' })
    expect(await runOn('2026-05-19')).toEqual(['reminder_event'])
  })

  it('stays quiet when the event moves forward by a day right after the reminder', async () => {
    const eventId = await seedEvent({ date: '2026-05-20' })
    expect(await runOn('2026-05-18')).toEqual(['reminder_event'])
    await reschedule(eventId, { date: '2026-05-19' })
    expect(await runOn('2026-05-18')).toEqual([])
  })

  it('leaves out cancelled events', async () => {
    const cancelledAt = new Date('2026-05-01')
    await seedEvent({ registrationDeadline: '2026-05-20', cancelledAt })
    await seedEvent({ date: '2026-05-15', cancelledAt })
    expect(await runOn('2026-05-13')).toEqual([])
  })

  it('asks before the deadline only where a coach reports to LADV', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20', type: 'ladv_external' })
    await seedEvent({ registrationDeadline: '2026-05-20', type: 'competition' })
    expect(await runOn('2026-05-13')).toEqual([])
  })

  it.each(['ladv', 'ladv_external', 'competition'] as const)('reminds of the start of every competition: %s', async (type) => {
    await seedEvent({ date: '2026-05-20', type })
    expect(await runOn('2026-05-18')).toEqual(['reminder_event'])
  })

  it.each(['training', 'social'] as const)('does not remind of the start of a %s', async (type) => {
    const eventId = await seedEvent({ date: '2026-05-20', type }, { registered: false })
    await register(eventId, 'yes')
    expect(await runOn('2026-05-18')).toEqual([])
  })

  it.each(['maybe', 'no'] as const)('does not remind members of the start who answered "%s"', async (status) => {
    const eventId = await seedEvent({ date: '2026-05-20', type: 'competition' }, { registered: false })
    await register(eventId, status)
    expect(await runOn('2026-05-18')).toEqual([])
  })
})

describe('what a reminded member reads', () => {
  const sendEmail = vi.spyOn(emailService, 'sendEmail')
  const sendPush = vi.spyOn(pushService, 'sendPushToUser')

  beforeEach(async () => {
    sendEmail.mockResolvedValue()
    sendPush.mockResolvedValue()
    await testDb.db.update(testDb.schema.users).set({ firstName: 'Kim' })
  })

  afterEach(() => vi.clearAllMocks())

  const connectPhone = () =>
    connectDevice(testDb.db, memberId, { endpoint: 'https://push.test/1', keys: { auth: 'a', p256dh: 'p' }, deviceHint: 'Android' })
  const deliver = () => processQueue(testDb.db, { sendDelivery: delivery => sendDelivery(delivery, testDb.db) })

  it('before the deadline: until when to cancel and what it costs otherwise', async () => {
    await connectPhone()
    await seedEvent({ name: 'Hallenmeisterschaft', registrationDeadline: '2026-03-12' })
    await runOn('2026-03-05')
    await deliver()

    expect(sendEmail).toHaveBeenCalledOnce()
    const { subject, text } = sendEmail.mock.lastCall![0]
    expect(subject).toBe('Läufst du wirklich? Meldeschluss 12. März: Hallenmeisterschaft')
    const words = text!.replace(/\s+/g, ' ')
    expect(words).toContain('Hallo Kim, du bist angemeldet. Wenn du doch nicht startest, melde dich bitte bis zum 12. März ab. Danach zahlt der Verein das Startgeld auch ohne deinen Start.')
    expect(words).toContain('Anmeldung prüfen')
    expect(words).toContain('Du startest? Dann musst du nichts tun.')

    expect(sendPush.mock.lastCall![1]).toMatchObject({
      title: 'Läufst du wirklich? Hallenmeisterschaft',
      body: 'Wenn du doch nicht startest, melde dich bitte bis zum 12. März ab. Danach zahlt der Verein das Startgeld auch ohne deinen Start.',
    })
  })

  it.each([
    [{ location: 'Stadion Lichterfelde' }, 'Mi, 20. Mai 2026 · Stadion Lichterfelde'],
    [{ location: 'Stadion Lichterfelde', endDate: '2026-05-22' }, '20.–22. Mai 2026 · Stadion Lichterfelde'],
    [{}, 'Mi, 20. Mai 2026'],
  ])('before the start: day and place (%o)', async (values, body) => {
    await connectPhone()
    await seedEvent({ name: 'Abendsportfest', type: 'competition', date: '2026-05-20', ...values })
    await runOn('2026-05-18')
    await deliver()

    expect(sendEmail).not.toHaveBeenCalled()
    expect(sendPush.mock.lastCall![1]).toMatchObject({ title: 'Bald geht’s los: Abendsportfest', body })
  })
})
