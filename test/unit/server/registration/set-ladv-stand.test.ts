import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import {
  setLadvStand,
  type Actor,
  type AppDb,
} from '~~/server/registration'
import type { EventType, RegistrationStatus } from '~~/shared/utils/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'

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

async function seedUser(opts: { emailSuffix?: string } = {}): Promise<number> {
  const { schema } = testDb
  const [user] = await testDb.db.insert(schema.users).values({
    email: `user${opts.emailSuffix ?? Date.now()}-${Math.random()}@example.com`,
    firstName: 'Test',
    lastName: 'User',
    role: 'member',
    membershipStatus: 'active',
    hasLadvStartpass: 0,
  }).returning()
  return user!.id
}

type SeedEventOpts = {
  type?: EventType
  registrationDeadline?: string | null
  createdBy: number
}

async function seedEvent(opts: SeedEventOpts): Promise<number> {
  const { schema } = testDb
  const [event] = await testDb.db.insert(schema.events).values({
    type: opts.type ?? 'ladv',
    name: 'Test-Event',
    date: todayPlus(40),
    registrationDeadline: opts.registrationDeadline ?? todayPlus(20),
    createdBy: opts.createdBy,
  }).returning()
  return event!.id
}

type SeedRegOpts = {
  eventId: number
  userId: number
  status?: RegistrationStatus
  wishDisciplines?: RegistrationDisciplinePair[]
  ladvDisciplines?: RegistrationDisciplinePair[] | null
}

async function seedRegistration(opts: SeedRegOpts): Promise<number> {
  const { schema } = testDb
  const [reg] = await testDb.db.insert(schema.registrations).values({
    eventId: opts.eventId,
    userId: opts.userId,
    status: opts.status ?? 'registered',
    notes: null,
    wishDisciplines: opts.wishDisciplines ?? [],
    ladvDisciplines: opts.ladvDisciplines ?? null,
  }).returning()
  return reg!.id
}

async function loadReg(id: number) {
  const { schema } = testDb
  return testDb.db.query.registrations.findFirst({
    where: eq(schema.registrations.id, id),
  })
}

function selfActor(userId: number): Actor {
  return { kind: 'self', userId, hasLadvStartpass: false }
}

function adminActor(userId: number): Actor {
  return { kind: 'admin', userId }
}

const D100: RegistrationDisciplinePair = { discipline: '100', ageClass: 'M30' }
const D200: RegistrationDisciplinePair = { discipline: '200', ageClass: 'M30' }

describe('setLadvStand', () => {
  it('Admin setzt Stand mit Disziplinen → ladvDisciplines + wishDisciplines harmonisiert + ladv_registered', async () => {
    const adminId = await seedUser({ emailSuffix: 'admin' })
    const memberId = await seedUser({ emailSuffix: 'member' })
    const eventId = await seedEvent({ createdBy: adminId, type: 'ladv' })
    const regId = await seedRegistration({
      eventId,
      userId: memberId,
      wishDisciplines: [D100],
      ladvDisciplines: null,
    })

    await setLadvStand(
      { registrationId: regId, disciplines: [D100, D200] },
      adminActor(adminId),
      { db },
    )

    const reg = await loadReg(regId)
    expect(reg?.ladvDisciplines).toEqual([D100, D200])
    expect(reg?.wishDisciplines).toEqual([D100, D200])

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'ladv_registered', actorUserId: adminId })
    expect(jobs[0]!.payload._recipients[0]?.userId).toBe(memberId)
    expect(jobs[0]!.payload.disciplines).toEqual(['100 (M30)', '200 (M30)'])
  })

  it('Admin setzt Stand null → ladvDisciplines = null, wishDisciplines unverändert + ladv_canceled', async () => {
    const adminId = await seedUser({ emailSuffix: 'admin' })
    const memberId = await seedUser({ emailSuffix: 'member' })
    const eventId = await seedEvent({ createdBy: adminId, type: 'ladv' })
    const regId = await seedRegistration({
      eventId,
      userId: memberId,
      wishDisciplines: [D100, D200],
      ladvDisciplines: [D100, D200],
    })

    await setLadvStand(
      { registrationId: regId, disciplines: null },
      adminActor(adminId),
      { db },
    )

    const reg = await loadReg(regId)
    expect(reg?.ladvDisciplines).toBeNull()
    expect(reg?.wishDisciplines).toEqual([D100, D200])

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'ladv_canceled', actorUserId: adminId })
    expect(jobs[0]!.payload._recipients[0]?.userId).toBe(memberId)
  })

  it('Self → forbidden', async () => {
    const userId = await seedUser()
    const eventId = await seedEvent({ createdBy: userId, type: 'ladv' })
    const regId = await seedRegistration({ eventId, userId })

    await expect(setLadvStand(
      { registrationId: regId, disciplines: [D100] },
      selfActor(userId),
      { db },
    )).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('Event-Typ competition → not_a_ladv_event', async () => {
    const adminId = await seedUser({ emailSuffix: 'admin' })
    const memberId = await seedUser({ emailSuffix: 'member' })
    const eventId = await seedEvent({ createdBy: adminId, type: 'competition' })
    const regId = await seedRegistration({ eventId, userId: memberId })

    await expect(setLadvStand(
      { registrationId: regId, disciplines: [D100] },
      adminActor(adminId),
      { db },
    )).rejects.toMatchObject({ code: 'not_a_ladv_event' })
  })

  it('Kein Deadline-Check: abgelaufene Deadline + Admin → erfolgreich', async () => {
    const adminId = await seedUser({ emailSuffix: 'admin' })
    const memberId = await seedUser({ emailSuffix: 'member' })
    const eventId = await seedEvent({
      createdBy: adminId,
      type: 'ladv',
      registrationDeadline: '2000-01-01',
    })
    const regId = await seedRegistration({ eventId, userId: memberId })

    await setLadvStand(
      { registrationId: regId, disciplines: [D100] },
      adminActor(adminId),
      { db },
    )

    const reg = await loadReg(regId)
    expect(reg?.ladvDisciplines).toEqual([D100])
  })

  it('Nicht-existente Reg → registration_not_found', async () => {
    await expect(setLadvStand(
      { registrationId: 99999, disciplines: [D100] },
      adminActor(1),
      { db },
    )).rejects.toMatchObject({ code: 'registration_not_found' })
  })
})
