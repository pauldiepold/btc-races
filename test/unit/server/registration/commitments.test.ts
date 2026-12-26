import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  changeRegistrationStatus,
  changeWishDisciplines,
  listCommitments,
  registerMember,
  saveCoachView,
  updateRegistrationNotes,
  type AppDb,
} from '~~/server/registration'
import type { EventType, RegistrationStatus } from '~~/shared/utils/registration/registration'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { seedUser } from '../../../helpers/seed-user'
import { adminActor, selfActor } from '../../../helpers/registration-actors'

const FRIDAY_BEFORE = new Date('2026-05-01T08:00:00Z')
const MONDAY = new Date('2026-05-04T08:00:00Z')
const TUESDAY = new Date('2026-05-05T08:00:00Z')
const WEDNESDAY = new Date('2026-05-06T08:00:00Z')

const W800 = { discipline: 'L800', ageClass: 'W' }
const W1500 = { discipline: 'L1K5', ageClass: 'W' }

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: MONDAY })
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  vi.useRealTimers()
  await testDb.cleanup()
})

async function seedAthlete(firstName: string): Promise<number> {
  return seedUser(testDb, { email: `${firstName}@example.invalid`, firstName, lastName: 'Beispiel', hasLadvStartpass: 1 })
}

async function seedEvent(type: EventType): Promise<number> {
  const { schema } = testDb
  const [event] = await testDb.db.insert(schema.events)
    .values({ type, name: 'Test-Event', date: '2026-06-20', registrationDeadline: '2026-06-01' })
    .returning()
  return event!.id
}

/** Anmeldung aus der Zeit, als der Zeitpunkt der Zusage noch nicht gespeichert wurde. */
async function seedOldRegistration(eventId: number, userId: number, status: RegistrationStatus): Promise<number> {
  const { schema } = testDb
  const [reg] = await testDb.db.insert(schema.registrations)
    .values({ eventId, userId, status, createdAt: FRIDAY_BEFORE })
    .returning()
  return reg!.id
}

/** Wer zugesagt hat und seit wann, in der gelieferten Reihenfolge. */
async function commitments(eventId: number) {
  const list = await listCommitments({ eventId }, { db })
  return list.map(c => [c.firstName, c.committedAt])
}

describe('commitment time', () => {
  it('is the moment of registering, by the member or by an admin', async () => {
    const [robin, noa, admin] = [await seedAthlete('Robin'), await seedAthlete('Noa'), await seedAthlete('Admin')]
    const eventId = await seedEvent('training')
    await registerMember({ eventId, userId: robin }, selfActor(robin, true), { db })
    vi.setSystemTime(TUESDAY)
    await registerMember({ eventId, userId: noa }, adminActor(admin), { db })

    expect(await commitments(eventId)).toEqual([['Robin', MONDAY], ['Noa', TUESDAY]])
  })

  it('starts with the change from maybe to yes, not with the registration', async () => {
    const robin = await seedAthlete('Robin')
    const eventId = await seedEvent('training')
    const { id } = await registerMember({ eventId, userId: robin, status: 'maybe' }, selfActor(robin, true), { db })
    expect(await commitments(eventId)).toEqual([])

    vi.setSystemTime(TUESDAY)
    await changeRegistrationStatus({ registrationId: id, newStatus: 'yes' }, selfActor(robin, true), { db })
    expect(await commitments(eventId)).toEqual([['Robin', TUESDAY]])
  })

  it.each([
    ['training', 'yes', 'no'],
    ['competition', 'registered', 'maybe'],
    ['ladv', 'registered', 'canceled'],
  ] as const)('ends with the withdrawal and starts anew when committing again (%s)', async (type, committed, withdrawn) => {
    const robin = await seedAthlete('Robin')
    const eventId = await seedEvent(type)
    const { id } = await registerMember({ eventId, userId: robin, wishDisciplines: [W800] }, selfActor(robin, true), { db })

    vi.setSystemTime(TUESDAY)
    await changeRegistrationStatus({ registrationId: id, newStatus: withdrawn }, selfActor(robin, true), { db })
    expect(await commitments(eventId)).toEqual([])

    vi.setSystemTime(WEDNESDAY)
    await changeRegistrationStatus({ registrationId: id, newStatus: committed }, selfActor(robin, true), { db })
    expect(await commitments(eventId)).toEqual([['Robin', WEDNESDAY]])
  })

  it('starts anew when a cancelled member registers again', async () => {
    const robin = await seedAthlete('Robin')
    const eventId = await seedEvent('ladv')
    const { id } = await registerMember({ eventId, userId: robin, wishDisciplines: [W800] }, selfActor(robin, true), { db })
    await changeRegistrationStatus({ registrationId: id, newStatus: 'canceled' }, selfActor(robin, true), { db })

    vi.setSystemTime(TUESDAY)
    await registerMember({ eventId, userId: robin, wishDisciplines: [W800] }, selfActor(robin, true), { db })
    expect(await commitments(eventId)).toEqual([['Robin', TUESDAY]])
  })

  it('stays when notes, wish disciplines or the LADV entry change', async () => {
    const [robin, admin] = [await seedAthlete('Robin'), await seedAthlete('Admin')]
    const eventId = await seedEvent('ladv')
    const { id: registrationId } = await registerMember({ eventId, userId: robin, wishDisciplines: [W800] }, selfActor(robin, true), { db })

    vi.setSystemTime(TUESDAY)
    await updateRegistrationNotes({ registrationId, notes: 'Suche Mitfahrgelegenheit' }, selfActor(robin, true), { db })
    await changeWishDisciplines({ registrationId, disciplines: [W1500] }, selfActor(robin, true), { db })
    await saveCoachView({ registrationId, status: 'registered', disciplines: [W1500] }, adminActor(admin), { db })

    expect(await commitments(eventId)).toEqual([['Robin', MONDAY]])
  })
})

describe('listCommitments', () => {
  it('falls back to the registration date for older commitments', async () => {
    const [robin, noa] = [await seedAthlete('Robin'), await seedAthlete('Noa')]
    const eventId = await seedEvent('training')
    await registerMember({ eventId, userId: robin }, selfActor(robin, true), { db })
    await seedOldRegistration(eventId, noa, 'yes')

    expect(await commitments(eventId)).toEqual([['Noa', FRIDAY_BEFORE], ['Robin', MONDAY]])
  })

  it('moves an older commitment only when it is withdrawn and given again', async () => {
    const noa = await seedAthlete('Noa')
    const eventId = await seedEvent('training')
    const registrationId = await seedOldRegistration(eventId, noa, 'yes')
    await updateRegistrationNotes({ registrationId, notes: 'Komme später' }, selfActor(noa, true), { db })
    expect(await commitments(eventId)).toEqual([['Noa', FRIDAY_BEFORE]])

    await changeRegistrationStatus({ registrationId, newStatus: 'no' }, selfActor(noa, true), { db })
    vi.setSystemTime(TUESDAY)
    await changeRegistrationStatus({ registrationId, newStatus: 'yes' }, selfActor(noa, true), { db })
    expect(await commitments(eventId)).toEqual([['Noa', TUESDAY]])
  })

  it('returns only the member, the name and the time, and only for this event', async () => {
    const robin = await seedAthlete('Robin')
    const [eventId, otherId] = [await seedEvent('training'), await seedEvent('training')]
    await registerMember({ eventId, userId: robin, notes: 'privat' }, selfActor(robin, true), { db })

    expect(await listCommitments({ eventId }, { db }))
      .toEqual([{ userId: robin, firstName: 'Robin', lastName: 'Beispiel', committedAt: MONDAY }])
    expect(await listCommitments({ eventId: otherId }, { db })).toEqual([])
  })

  it('rejects an unknown event', async () => {
    await expect(listCommitments({ eventId: 999 }, { db })).rejects.toMatchObject({ code: 'event_not_found' })
  })
})
