import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { sendDueReminders } from '~~/server/notifications/reminders'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let memberId: number
let coachId: number

async function seedUser(role: 'member' | 'coach') {
  const [user] = await testDb.db.insert(testDb.schema.users).values({
    email: `${role}@example.com`,
    firstName: 'Kim',
    lastName: role,
    rolesOverride: role === 'coach' ? ['coach'] : null,
    membershipStatus: 'active',
    hasLadvStartpass: 0,
  }).returning()
  return user!.id
}

beforeEach(async () => {
  testDb = await createTestDb()
  memberId = await seedUser('member')
  coachId = await seedUser('coach')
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

const register = (eventId: number) =>
  testDb.db.insert(testDb.schema.registrations).values({ eventId, userId: memberId, status: 'registered' })

/** Lauf des Crons um 7 Uhr UTC an diesem Tag. Liefert die neu angelegten Erinnerungen. */
async function runOn(day: string) {
  const results = await sendDueReminders(testDb.db, { now: new Date(`${day}T07:00:00Z`), siteUrl: 'http://test.local' })
  expect(results.filter(r => r.status === 'error')).toEqual([])
  return results.filter(r => r.status === 'created').map(r => r.type)
}

async function runOnEach(days: string[]) {
  const sent: Record<string, string[]> = {}
  for (const day of days) sent[day] = await runOn(day)
  return sent
}

const MAY = ['2026-05-13', '2026-05-14', '2026-05-15', '2026-05-16', '2026-05-17', '2026-05-18', '2026-05-19', '2026-05-20', '2026-05-21']

describe('sendDueReminders', () => {
  it('reminds members five and coaches three days before the deadline, each once', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20' })
    expect(await runOnEach(MAY)).toEqual({
      '2026-05-13': [],
      '2026-05-14': [],
      '2026-05-15': ['reminder_deadline_athlete'],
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
    expect(await runOn('2026-05-16')).toEqual(['reminder_deadline_athlete'])
    expect(await runOn('2026-05-18')).toEqual(['reminder_deadline_admin', 'reminder_event'])
  })

  it('catches up for one day only', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20', date: '2026-05-22' })
    expect(await runOn('2026-05-19')).toEqual([])
    expect(await runOn('2026-05-22')).toEqual([])
  })

  it('reminds the first member who registers a day after the reminder was due', async () => {
    const eventId = await seedEvent({ registrationDeadline: '2026-05-20' }, { registered: false })
    expect(await runOn('2026-05-15')).toEqual([])
    await register(eventId)
    expect(await runOn('2026-05-16')).toEqual(['reminder_deadline_athlete'])
  })

  it('starts again the next day when the reminder reached nobody', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20' })
    await runOn('2026-05-15')
    await testDb.db.update(testDb.schema.notificationJobs).set({ status: 'failed' })
    expect(await runOn('2026-05-16')).toEqual(['reminder_deadline_athlete'])
  })

  it('leaves out cancelled events and those not reported to LADV by a coach', async () => {
    await seedEvent({ registrationDeadline: '2026-05-20', cancelledAt: new Date('2026-05-01') })
    await seedEvent({ registrationDeadline: '2026-05-20', type: 'ladv_external' })
    expect(await runOn('2026-05-15')).toEqual([])
  })
})
