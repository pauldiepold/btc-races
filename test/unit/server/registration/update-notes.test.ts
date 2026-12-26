import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import {
  updateRegistrationNotes,
  type AppDb,
} from '~~/server/registration'
import type { EventType, RegistrationStatus } from '~~/shared/utils/registration/registration'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'
import { adminActor, selfActor } from '../../../helpers/registration-actors'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

const berlinDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' })
function todayPlus(days: number): string {
  return berlinDate.format(new Date(Date.now() + days * 86_400_000))
}

async function seedEvent(createdBy: number, type: EventType = 'competition'): Promise<number> {
  const { schema } = testDb
  const [event] = await testDb.db.insert(schema.events).values({
    type,
    name: 'Test-Event',
    date: todayPlus(40),
    registrationDeadline: todayPlus(20),
    createdBy,
  }).returning()
  return event!.id
}

async function seedRegistration(
  eventId: number,
  userId: number,
  status: RegistrationStatus = 'registered',
  notes: string | null = null,
): Promise<number> {
  const { schema } = testDb
  const [reg] = await testDb.db.insert(schema.registrations).values({
    eventId, userId, status, notes,
    wishDisciplines: [],
    ladvDisciplines: null,
  }).returning()
  return reg!.id
}

async function loadReg(id: number) {
  const { schema } = testDb
  return testDb.db.query.registrations.findFirst({
    where: eq(schema.registrations.id, id),
  })
}

describe('updateRegistrationNotes', () => {
  it('Self ändert eigene Notes: persistiert, keine Decision', async () => {
    const userId = await seedUser(testDb)
    const eventId = await seedEvent(userId)
    const regId = await seedRegistration(eventId, userId)

    await updateRegistrationNotes(
      { registrationId: regId, notes: 'meine Notiz' },
      selfActor(userId),
      { db },
    )

    expect((await loadReg(regId))?.notes).toBe('meine Notiz')
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Admin ändert fremde Notes: admin_changed_member_registration', async () => {
    const adminId = await seedUser(testDb)
    const memberId = await seedUser(testDb)
    const eventId = await seedEvent(adminId)
    const regId = await seedRegistration(eventId, memberId)

    await updateRegistrationNotes(
      { registrationId: regId, notes: 'admin notiz' },
      adminActor(adminId),
      { db },
    )

    expect((await loadReg(regId))?.notes).toBe('admin notiz')
    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'admin_changed_member_registration', actorUserId: adminId, payload: { coachAction: 'note' } })
    expect(jobs[0]!.payload._recipients[0]?.userId).toBe(memberId)
  })

  it('tells nobody when an admin saves the same note again', async () => {
    const adminId = await seedUser(testDb)
    const memberId = await seedUser(testDb)
    const eventId = await seedEvent(adminId)
    const regId = await seedRegistration(eventId, memberId, 'registered', 'Komme später')

    await updateRegistrationNotes({ registrationId: regId, notes: 'Komme später' }, adminActor(adminId), { db })

    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Admin ändert fremde Notes + silent: keine Decision', async () => {
    const adminId = await seedUser(testDb)
    const memberId = await seedUser(testDb)
    const eventId = await seedEvent(adminId)
    const regId = await seedRegistration(eventId, memberId)

    await updateRegistrationNotes(
      { registrationId: regId, notes: 'foo' },
      adminActor(adminId),
      { db },
      { silent: true },
    )

    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Admin ändert eigene Notes: keine Decision', async () => {
    const adminId = await seedUser(testDb)
    const eventId = await seedEvent(adminId)
    const regId = await seedRegistration(eventId, adminId)

    await updateRegistrationNotes(
      { registrationId: regId, notes: 'eigene notiz' },
      adminActor(adminId),
      { db },
    )

    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Self auf fremde Reg: forbidden', async () => {
    const ownerId = await seedUser(testDb)
    const otherId = await seedUser(testDb)
    const eventId = await seedEvent(ownerId)
    const regId = await seedRegistration(eventId, ownerId)

    await expect(updateRegistrationNotes(
      { registrationId: regId, notes: 'foo' },
      selfActor(otherId),
      { db },
    )).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('notes: null löscht bestehende Notes', async () => {
    const userId = await seedUser(testDb)
    const eventId = await seedEvent(userId)
    const regId = await seedRegistration(eventId, userId, 'registered', 'alte notiz')

    await updateRegistrationNotes(
      { registrationId: regId, notes: null },
      selfActor(userId),
      { db },
    )

    expect((await loadReg(regId))?.notes).toBeNull()
  })

  it('Nicht existierende Reg: registration_not_found', async () => {
    await expect(updateRegistrationNotes(
      { registrationId: 99999, notes: 'foo' },
      selfActor(1),
      { db },
    )).rejects.toMatchObject({ code: 'registration_not_found' })
  })
})
