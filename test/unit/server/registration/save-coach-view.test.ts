import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import {
  saveCoachView,
  type Actor,
  type AppDb,
} from '~~/server/registration'
import type { EventType, RegistrationStatus } from '~~/shared/utils/registration/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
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

type SeedEventOpts = {
  type?: EventType
  registrationDeadline?: string | null
  cancelledAt?: Date
  createdBy: number
}

async function seedEvent(opts: SeedEventOpts): Promise<number> {
  const { schema } = testDb
  const [event] = await testDb.db.insert(schema.events).values({
    type: opts.type ?? 'ladv',
    name: 'Test-Event',
    date: todayPlus(40),
    registrationDeadline: opts.registrationDeadline ?? todayPlus(20),
    cancelledAt: opts.cancelledAt,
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

const D100: RegistrationDisciplinePair = { discipline: '100', ageClass: 'M30' }
const D200: RegistrationDisciplinePair = { discipline: '200', ageClass: 'M30' }

describe('saveCoachView', () => {
  let coachId: number
  let memberId: number

  beforeEach(async () => {
    coachId = await seedUser(testDb)
    memberId = await seedUser(testDb, { hasLadvStartpass: 1 })
  })

  async function seed(reg: Omit<SeedRegOpts, 'eventId' | 'userId'> = {}, event: Partial<SeedEventOpts> = {}, userId = memberId) {
    return seedRegistration({ ...reg, userId, eventId: await seedEvent({ createdBy: coachId, ...event }) })
  }

  const report = (registrationId: number, disciplines: RegistrationDisciplinePair[], actor: Actor = adminActor(coachId)) =>
    saveCoachView({ registrationId, status: 'registered', disciplines }, actor, { db })
  const cancel = (registrationId: number, actor: Actor = adminActor(coachId)) =>
    saveCoachView({ registrationId, status: 'canceled' }, actor, { db })

  const sent = async () => (await loadNotificationJobs(testDb)).map(job => job.type)
  const coachActions = async () => (await loadNotificationJobs(testDb)).map(job => job.payload.coachAction)

  it('stores the LADV entry, adopts it as the wish and tells the member', async () => {
    const id = await seed({ wishDisciplines: [D100] })

    await report(id, [D100, D200])

    expect(await loadReg(id)).toMatchObject({
      status: 'registered', ladvDisciplines: [D100, D200], wishDisciplines: [D100, D200],
    })
    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'ladv_registered', actorUserId: coachId, payload: { coachAction: 'reported' } })
    expect(jobs[0]!.payload._recipients[0]?.userId).toBe(memberId)
    expect(jobs[0]!.payload.disciplines).toEqual([{ label: '100 (M30)' }, { label: '200 (M30)' }])
  })

  it('cancels status and LADV entry together, keeps the wish and sends one message', async () => {
    const id = await seed({ wishDisciplines: [D100, D200], ladvDisciplines: [D100, D200] })

    await cancel(id)

    expect(await loadReg(id)).toMatchObject({
      status: 'canceled', ladvDisciplines: null, wishDisciplines: [D100, D200], committedAt: null,
    })
    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'ladv_canceled', actorUserId: coachId, payload: { coachAction: 'canceled_and_withdrawn' } })
    expect(jobs[0]!.payload.disciplines).toEqual([{ label: '100 (M30)' }, { label: '200 (M30)' }])
  })

  it('withdraws the LADV entry of a member who canceled before', async () => {
    const id = await seed({ status: 'canceled', wishDisciplines: [D100], ladvDisciplines: [D100] })

    await cancel(id)

    expect(await loadReg(id)).toMatchObject({ status: 'canceled', ladvDisciplines: null })
    expect(await sent()).toEqual(['ladv_canceled'])
    expect(await coachActions()).toEqual(['withdrawn'])
  })

  it('sends nothing for an unchanged LADV entry, but still adopts it as the wish', async () => {
    const id = await seed({ wishDisciplines: [D100], ladvDisciplines: [D100, D200] })

    await report(id, [D200, D100])

    expect((await loadReg(id))?.wishDisciplines).toEqual([D200, D100])
    expect(await sent()).toEqual([])
  })

  it('sends nothing when nothing was reported and nothing is now', async () => {
    const id = await seed({ status: 'canceled', wishDisciplines: [D100] })

    await cancel(id)

    expect(await sent()).toEqual([])
  })

  it('sends the general message when only the status changes', async () => {
    const id = await seed({ wishDisciplines: [D100] })

    await cancel(id)

    expect((await loadReg(id))?.status).toBe('canceled')
    expect(await sent()).toEqual(['admin_changed_member_registration'])
    expect(await coachActions()).toEqual(['canceled'])
  })

  it('sends one message when a retry repeats a save that had worked', async () => {
    const id = await seed({ wishDisciplines: [D100] })

    await report(id, [D100])
    await report(id, [D100])

    expect(await sent()).toEqual(['ladv_registered'])
  })

  it('reactivates and reports in one go, with one message', async () => {
    const id = await seed({ status: 'canceled', wishDisciplines: [D100] })

    await report(id, [D200])

    const reg = await loadReg(id)
    expect(reg).toMatchObject({ status: 'registered', ladvDisciplines: [D200], wishDisciplines: [D200] })
    expect(reg?.committedAt).toBeInstanceOf(Date)
    expect(await sent()).toEqual(['ladv_registered'])
    expect(await coachActions()).toEqual(['registered_and_reported'])
  })

  describe('rejected reactivation', () => {
    async function expectUntouched(id: number, code: string) {
      await expect(report(id, [D200])).rejects.toMatchObject({ code })
      expect(await loadReg(id)).toMatchObject({ status: 'canceled', ladvDisciplines: [D100], wishDisciplines: [D100] })
      expect(await sent()).toEqual([])
    }
    const canceled = { status: 'canceled', wishDisciplines: [D100], ladvDisciplines: [D100] } as const satisfies Partial<SeedRegOpts>

    it('saves nothing without a Startpass', async () => {
      await expectUntouched(await seed(canceled, {}, await seedUser(testDb, { hasLadvStartpass: 0 })), 'no_ladv_startpass')
    })

    it('saves nothing for an inactive member', async () => {
      const inactive = await seedUser(testDb, { hasLadvStartpass: 1, membershipStatus: 'inactive' })
      await expectUntouched(await seed(canceled, {}, inactive), 'inactive_member')
    })

    it('saves nothing for a canceled event', async () => {
      await expectUntouched(await seed(canceled, { cancelledAt: new Date() }), 'event_canceled')
    })
  })

  it('still corrects registrations of members who could not register anew', async () => {
    const inactive = await seedUser(testDb, { hasLadvStartpass: 0, membershipStatus: 'inactive' })
    const id = await seed({ wishDisciplines: [D100] }, { cancelledAt: new Date() }, inactive)

    await report(id, [D100])
    expect((await loadReg(id))?.ladvDisciplines).toEqual([D100])

    await cancel(id)
    expect(await loadReg(id)).toMatchObject({ status: 'canceled', ladvDisciplines: null })
  })

  it('ignores an expired deadline', async () => {
    const id = await seed({ status: 'canceled' }, { registrationDeadline: '2000-01-01' })

    await report(id, [D100])

    expect(await loadReg(id)).toMatchObject({ status: 'registered', ladvDisciplines: [D100] })
  })

  it('rejects a registration without disciplines', async () => {
    await expect(report(await seed(), [])).rejects.toMatchObject({ code: 'no_ladv_disciplines' })
  })

  it('is for admins only', async () => {
    await expect(report(await seed(), [D100], selfActor(memberId, true))).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('is for events with LADV reporting only', async () => {
    await expect(report(await seed({}, { type: 'competition' }), [D100])).rejects.toMatchObject({ code: 'not_a_ladv_event' })
  })

  it('rejects an unknown registration', async () => {
    await expect(cancel(99999)).rejects.toMatchObject({ code: 'registration_not_found' })
  })
})
