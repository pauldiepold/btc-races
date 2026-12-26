import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import {
  changeRegistrationStatus,
  changeWishDisciplines,
  registerMember,
  saveCoachView,
  updateRegistrationNotes,
  type Actor,
  type AppDb,
} from '~~/server/registration'
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { seedUser } from '../../../helpers/seed-user'
import { adminActor, selfActor } from '../../../helpers/registration-actors'

let testDb: TestDb
let db: AppDb
let athleteId: number
let adminId: number

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
  athleteId = await seedUser(testDb, { hasLadvStartpass: 1 })
  adminId = await seedUser(testDb, { hasLadvStartpass: 1 })
})

afterEach(async () => {
  await testDb.cleanup()
})

const berlinDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' })
function todayPlus(days: number): string {
  return berlinDate.format(new Date(Date.now() + days * 86_400_000))
}

type EventState = { date: string | null, endDate?: string, cancelled?: boolean }

const PAST: EventState = { date: todayPlus(-1) }
const PAST_CAMP: EventState = { date: todayPlus(-5), endDate: todayPlus(-1) }
const CANCELED: EventState = { date: todayPlus(30), cancelled: true }
const UNLOCKED: [string, EventState][] = [
  ['today', { date: todayPlus(0) }],
  ['on its last day', { date: todayPlus(-3), endDate: todayPlus(0) }],
  ['without a date', { date: null }],
]

// Die Meldefrist ist in allen gesperrten Fällen ebenfalls abgelaufen: so zeigt
// der Fehlercode, dass die Sperre vor der Frist geprüft wird.
async function seedEvent(state: EventState, deadline: string | null = null): Promise<number> {
  const { schema } = testDb
  const [event] = await testDb.db.insert(schema.events).values({
    type: 'ladv',
    name: 'Test-Event',
    date: state.date,
    endDate: state.endDate ?? null,
    registrationDeadline: deadline ?? (state === PAST || state === CANCELED ? todayPlus(-10) : todayPlus(5)),
    cancelledAt: state.cancelled ? new Date() : null,
    createdBy: adminId,
  }).returning()
  return event!.id
}

async function seedRegistration(eventId: number, status: RegistrationStatus = 'registered'): Promise<number> {
  const { schema } = testDb
  const [reg] = await testDb.db.insert(schema.registrations).values({
    eventId,
    userId: athleteId,
    status,
    notes: null,
    wishDisciplines: DISCIPLINES,
    ladvDisciplines: null,
  }).returning()
  return reg!.id
}

function loadRegistration(id: number) {
  return testDb.db.query.registrations.findFirst({
    where: eq(testDb.schema.registrations.id, id),
  })
}

const DISCIPLINES = [{ discipline: '100m', ageClass: 'M30' }]

describe('registration lock — registerMember', () => {
  const register = (eventId: number, actor: Actor) =>
    registerMember({ eventId, userId: athleteId, wishDisciplines: DISCIPLINES }, actor, { db })

  it('rejects a member on a past event with event_past', async () => {
    const eventId = await seedEvent(PAST)

    await expect(register(eventId, selfActor(athleteId, true))).rejects.toMatchObject({ code: 'event_past' })
  })

  it('rejects a member once the last day is over', async () => {
    await expect(register(await seedEvent(PAST_CAMP), selfActor(athleteId, true))).rejects.toMatchObject({ code: 'event_past' })
  })

  it('rejects a member who reactivates on a past event', async () => {
    const eventId = await seedEvent(PAST)
    await seedRegistration(eventId, 'canceled')

    await expect(register(eventId, selfActor(athleteId, true))).rejects.toMatchObject({ code: 'event_past' })
  })

  it('rejects a member on a canceled event with event_canceled', async () => {
    const eventId = await seedEvent(CANCELED)

    await expect(register(eventId, selfActor(athleteId, true))).rejects.toMatchObject({ code: 'event_canceled' })
  })

  it('lets an admin register someone for a past event', async () => {
    const eventId = await seedEvent(PAST)

    const { id } = await register(eventId, adminActor(adminId))

    expect((await loadRegistration(id))?.status).toBe('registered')
  })

  it('does not let an admin register anyone for a canceled event', async () => {
    const eventId = await seedEvent(CANCELED)

    await expect(register(eventId, adminActor(adminId))).rejects.toMatchObject({ code: 'event_canceled' })
  })

  it.each(UNLOCKED)('lets a member register for an event %s', async (_label, state) => {
    const eventId = await seedEvent(state)

    const { id } = await register(eventId, selfActor(athleteId, true))

    expect((await loadRegistration(id))?.status).toBe('registered')
  })
})

describe('registration lock — changeRegistrationStatus', () => {
  const change = (registrationId: number, newStatus: RegistrationStatus, actor: Actor) =>
    changeRegistrationStatus({ registrationId, newStatus }, actor, { db })

  const transitions: [string, RegistrationStatus, RegistrationStatus][] = [
    ['cancel', 'registered', 'canceled'],
    ['reactivate', 'canceled', 'registered'],
  ]

  describe.each(transitions)('%s', (_label, from, to) => {
    it.each([
      ['past', PAST, 'event_past'],
      ['canceled', CANCELED, 'event_canceled'],
    ])('rejects a member on a %s event', async (_state, state, code) => {
      const id = await seedRegistration(await seedEvent(state), from)

      await expect(change(id, to, selfActor(athleteId, true))).rejects.toMatchObject({ code })
      expect((await loadRegistration(id))?.status).toBe(from)
    })

    it('lets an admin correct the status on a past event', async () => {
      const id = await seedRegistration(await seedEvent(PAST), from)

      await change(id, to, adminActor(adminId))

      expect((await loadRegistration(id))?.status).toBe(to)
    })
  })

  it('lets an admin cancel on a canceled event', async () => {
    const id = await seedRegistration(await seedEvent(CANCELED))

    await change(id, 'canceled', adminActor(adminId))

    expect((await loadRegistration(id))?.status).toBe('canceled')
  })

  it('does not let an admin reactivate on a canceled event', async () => {
    const id = await seedRegistration(await seedEvent(CANCELED), 'canceled')

    await expect(change(id, 'registered', adminActor(adminId))).rejects.toMatchObject({ code: 'event_canceled' })
    expect((await loadRegistration(id))?.status).toBe('canceled')
  })

  it.each(UNLOCKED)('lets a member cancel on an event %s', async (_label, state) => {
    const id = await seedRegistration(await seedEvent(state))

    await change(id, 'canceled', selfActor(athleteId, true))

    expect((await loadRegistration(id))?.status).toBe('canceled')
  })
})

describe('registration lock — updateRegistrationNotes', () => {
  const update = (registrationId: number, actor: Actor) =>
    updateRegistrationNotes({ registrationId, notes: 'Komme später' }, actor, { db })

  it.each([
    ['past', PAST, 'event_past'],
    ['canceled', CANCELED, 'event_canceled'],
  ])('rejects a member on a %s event', async (_state, state, code) => {
    const id = await seedRegistration(await seedEvent(state))

    await expect(update(id, selfActor(athleteId, true))).rejects.toMatchObject({ code })
    expect((await loadRegistration(id))?.notes).toBeNull()
  })

  it.each([
    ['past', PAST],
    ['canceled', CANCELED],
  ])('lets an admin edit the note on a %s event', async (_state, state) => {
    const id = await seedRegistration(await seedEvent(state))

    await update(id, adminActor(adminId))

    expect((await loadRegistration(id))?.notes).toBe('Komme später')
  })

  it.each(UNLOCKED)('lets a member edit the note on an event %s', async (_label, state) => {
    const id = await seedRegistration(await seedEvent(state))

    await update(id, selfActor(athleteId, true))

    expect((await loadRegistration(id))?.notes).toBe('Komme später')
  })
})

describe('registration lock — changeWishDisciplines', () => {
  const NEW_DISCIPLINES = [{ discipline: '200m', ageClass: 'M30' }]
  const change = (registrationId: number, actor: Actor) =>
    changeWishDisciplines({ registrationId, disciplines: NEW_DISCIPLINES }, actor, { db })

  it.each([
    ['past', PAST, 'event_past'],
    ['canceled', CANCELED, 'event_canceled'],
  ])('rejects a member on a %s event', async (_state, state, code) => {
    const id = await seedRegistration(await seedEvent(state))

    await expect(change(id, selfActor(athleteId, true))).rejects.toMatchObject({ code })
    expect((await loadRegistration(id))?.wishDisciplines).toEqual(DISCIPLINES)
  })

  // Der Wunschstand gehört dem Mitglied — daran ändert die Sperre nichts.
  it('still forbids an admin on a past event', async () => {
    const id = await seedRegistration(await seedEvent(PAST))

    await expect(change(id, adminActor(adminId))).rejects.toMatchObject({ code: 'forbidden' })
  })

  it.each(UNLOCKED)('lets a member change disciplines on an event %s', async (_label, state) => {
    const id = await seedRegistration(await seedEvent(state))

    await change(id, selfActor(athleteId, true))

    expect((await loadRegistration(id))?.wishDisciplines).toEqual(NEW_DISCIPLINES)
  })
})

describe('registration lock — saveCoachView', () => {
  const set = (registrationId: number, actor: Actor) =>
    saveCoachView({ registrationId, status: 'registered', disciplines: DISCIPLINES }, actor, { db })

  it.each([
    ['past', PAST],
    ['canceled', CANCELED],
    ...UNLOCKED,
  ])('lets an admin maintain the LADV stand (%s)', async (_label, state) => {
    const id = await seedRegistration(await seedEvent(state))

    await set(id, adminActor(adminId))

    expect((await loadRegistration(id))?.ladvDisciplines).toEqual(DISCIPLINES)
  })

  it('forbids a member on a past event', async () => {
    const id = await seedRegistration(await seedEvent(PAST))

    await expect(set(id, selfActor(athleteId, true))).rejects.toMatchObject({ code: 'forbidden' })
  })
})
