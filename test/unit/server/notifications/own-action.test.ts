import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyEventPatch, cancelEvent, createManualEvent, uncancelEvent } from '~~/server/events'
import { processQueue } from '~~/server/notifications/process'
import type { NotifyDb } from '~~/server/notifications/service'
import { changeRegistrationStatus, registerMember, saveCoachView, updateRegistrationNotes } from '~~/server/registration'
import * as events from '../../../helpers/event-actors'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'
import * as registrations from '../../../helpers/registration-actors'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let db: NotifyDb
let coach: number
let otherCoach: number
let member: number

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
  coach = await seedPerson({ rolesOverride: ['coach'], hasLadvStartpass: 1 })
  otherCoach = await seedPerson({ rolesOverride: ['coach'] })
  member = await seedPerson({ hasLadvStartpass: 1 })
})

afterEach(() => testDb.cleanup())

/** Mit Push-Gerät, damit auch Beiläufiges ankommt. */
async function seedPerson(values: Parameters<typeof seedUser>[1]) {
  const userId = await seedUser(testDb, values)
  await testDb.db.insert(testDb.schema.pushSubscriptions)
    .values({ userId, endpoint: `https://push.test/${userId}`, keysAuth: 'a', keysP256dh: 'p' })
  return userId
}

const SPRINT = [{ discipline: '100', ageClass: 'M30' }]

type RegistrationValues = Partial<typeof testDb.schema.registrations.$inferInsert>

async function seedEvent(values: Partial<typeof testDb.schema.events.$inferInsert> = {}) {
  const [event] = await testDb.db.insert(testDb.schema.events)
    .values({ type: 'ladv', name: 'Sportfest', date: '2099-06-01', createdBy: member, ...values })
    .returning()
  return event!.id
}

async function seedRegistration(eventId: number, userId: number, values: RegistrationValues = {}) {
  const [registration] = await testDb.db.insert(testDb.schema.registrations)
    .values({ eventId, userId, status: 'registered', wishDisciplines: SPRINT, ...values })
    .returning()
  return registration!.id
}

/** Leert die Queue und nennt, wer etwas bekam. */
async function reached() {
  const userIds = new Set<number>()
  await processQueue(db, { sendDelivery: async ({ recipient }) => void userIds.add(recipient.userId) })
  return [...userIds].sort((a, b) => a - b)
}

describe('nobody is notified about their own action', () => {
  it.each<[string, () => Promise<unknown>]>([
    ['registers with an LADV entry', async () => registerMember(
      { eventId: await seedEvent(), userId: coach, wishDisciplines: SPRINT, setLadvStandImmediately: true },
      registrations.adminActor(coach), { db },
    )],
    ['registers without an LADV entry', async () => registerMember(
      { eventId: await seedEvent(), userId: coach, wishDisciplines: SPRINT },
      registrations.adminActor(coach), { db },
    )],
    ['enters the own LADV report', async () => saveCoachView(
      { registrationId: await seedRegistration(await seedEvent(), coach), status: 'registered', disciplines: SPRINT },
      registrations.adminActor(coach), { db },
    )],
    ['withdraws the own LADV report', async () => saveCoachView(
      { registrationId: await seedRegistration(await seedEvent(), coach, { ladvDisciplines: SPRINT }), status: 'canceled' },
      registrations.adminActor(coach), { db },
    )],
    ['cancels in the coach view', async () => saveCoachView(
      { registrationId: await seedRegistration(await seedEvent(), coach), status: 'canceled' },
      registrations.adminActor(coach), { db },
    )],
    ['changes the own status', async () => changeRegistrationStatus(
      { registrationId: await seedRegistration(await seedEvent(), coach), newStatus: 'canceled' },
      registrations.adminActor(coach), { db },
    )],
    ['changes the own note', async () => updateRegistrationNotes(
      { registrationId: await seedRegistration(await seedEvent(), coach), notes: 'Komme später' },
      registrations.adminActor(coach), { db },
    )],
  ])('a coach who %s gets nothing, and no job is left behind', async (_, act) => {
    await act()

    expect(await loadNotificationJobs(testDb)).toEqual([])
  })

  it('still tells a member what a coach did', async () => {
    await saveCoachView(
      { registrationId: await seedRegistration(await seedEvent(), member), status: 'registered', disciplines: SPRINT },
      registrations.adminActor(coach), { db },
    )

    expect(await reached()).toEqual([member])
  })

  it('tells only the other coaches when a coach cancels the own registration after the LADV report', async () => {
    const registrationId = await seedRegistration(await seedEvent({ registrationDeadline: '2020-01-01' }), coach, { ladvDisciplines: SPRINT })
    await changeRegistrationStatus({ registrationId, newStatus: 'canceled' }, registrations.adminActor(coach), { db })

    expect(await reached()).toEqual([otherCoach])
  })

  it.each<[string, (eventId: number) => Promise<unknown>, { cancelledAt?: Date }]>([
    ['cancels', eventId => cancelEvent(eventId, events.selfActor(member), { db }), {}],
    ['reinstates', eventId => uncancelEvent(eventId, events.selfActor(member), { db }), { cancelledAt: new Date() }],
    ['moves', eventId => applyEventPatch(eventId, { date: '2099-06-02' }, events.selfActor(member), { db }), {}],
  ])('a member who %s an own event reaches everyone else who registered', async (_, act, values) => {
    const eventId = await seedEvent(values)
    await seedRegistration(eventId, member)
    await act(eventId)
    expect(await loadNotificationJobs(testDb)).toEqual([])

    const shared = await seedEvent(values)
    await seedRegistration(shared, member)
    await seedRegistration(shared, coach)
    await act(shared)
    expect(await reached()).toEqual([coach])
  })

  it('announces a new event to everyone but its creator', async () => {
    await createManualEvent({ type: 'training', name: 'Bahntraining', date: '2099-06-01' }, events.selfActor(member), { db })

    expect(await reached()).toEqual([coach, otherCoach])
  })
})
