import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emailService } from '~~/server/email/service'
import { processQueue } from '~~/server/notifications/process'
import { pushService } from '~~/server/notifications/push'
import { sendDelivery } from '~~/server/notifications/service'
import { connectDevice } from '~~/server/push/subscriptions'
import { changeRegistrationStatus, changeWishDisciplines, registerMember, saveCoachView, updateRegistrationNotes } from '~~/server/registration'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import { loadNotificationDeliveries, loadNotificationJobs } from '../../../helpers/notification-jobs'
import { adminActor, selfActor } from '../../../helpers/registration-actors'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let coach: number
let kim: number

const sendEmail = vi.spyOn(emailService, 'sendEmail')
const sendPush = vi.spyOn(pushService, 'sendPushToUser')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-05-15T10:00:00Z') })
  sendEmail.mockResolvedValue()
  sendPush.mockResolvedValue()
  testDb = await createTestDb()
  coach = await seedUser(testDb, { firstName: 'Lena', lastName: 'Voss', rolesOverride: ['coach'], hasLadvStartpass: 1 })
  kim = await seedUser(testDb, { firstName: 'Kim', lastName: 'Beck', hasLadvStartpass: 1 })
})

afterEach(async () => {
  vi.useRealTimers()
  vi.clearAllMocks()
  await testDb.cleanup()
})

const LADV_100 = { discipline: 'L100', ageClass: 'M' }
const LADV_100_M35 = { discipline: 'L100', ageClass: 'M35' }
const LADV_800 = { discipline: 'L800', ageClass: 'M' }

type EventValues = Partial<typeof testDb.schema.events.$inferInsert>
type RegistrationValues = Partial<typeof testDb.schema.registrations.$inferInsert>

/** LADV-Wettkampf am 20. Mai, Meldeschluss morgen. Heute ist der 15. Mai. */
async function seedEvent(values: EventValues = {}) {
  const [event] = await testDb.db.insert(testDb.schema.events)
    .values({ type: 'ladv', name: 'Sportfest', date: '2026-05-20', registrationDeadline: '2026-05-16', createdBy: coach, ...values })
    .returning()
  return event!.id
}

/** Kim ist angemeldet und passend in LADV gemeldet. */
async function seedRegistration(values: RegistrationValues = {}, event: EventValues = {}) {
  const [registration] = await testDb.db.insert(testDb.schema.registrations)
    .values({ eventId: await seedEvent(event), userId: kim, status: 'registered', wishDisciplines: [LADV_100], ladvDisciplines: [LADV_100], ...values })
    .returning()
  return registration!.id
}

const db = () => ({ db: testDb.db })
const register = (eventId: number, wishDisciplines: RegistrationDisciplinePair[] = [LADV_100]) =>
  registerMember({ eventId, userId: kim, wishDisciplines }, selfActor(kim, true), db())
const setStatus = (registrationId: number, newStatus: 'registered' | 'canceled', actor = selfActor(kim, true)) =>
  changeRegistrationStatus({ registrationId, newStatus }, actor, db())
const setDisciplines = (registrationId: number, disciplines: RegistrationDisciplinePair[]) =>
  changeWishDisciplines({ registrationId, disciplines }, selfActor(kim, true), db())

const createdTypes = async () => (await loadNotificationJobs(testDb)).map(({ type }) => type)

/** Leert die Queue mit echtem Transport und liefert die E-Mails, Leerraum zusammengefasst. */
async function mails() {
  await processQueue(testDb.db, { sendDelivery: delivery => sendDelivery(delivery, testDb.db) })
  return sendEmail.mock.calls.map(([{ subject, text }]) => ({ subject, text: text!.replace(/\s+/g, ' ') }))
}

describe('what a member does shortly before the deadline', () => {
  it('registering asks to report them', async () => {
    await register(await seedEvent())

    const [mail] = await mails()
    expect(mail!.subject).toBe('Kim Beck in LADV nachmelden: Sportfest')
    expect(mail!.text).toContain('Hallo Lena, Kim Beck ist angemeldet, steht aber noch nicht in LADV.')
    expect(mail!.text).toContain('Meldeschluss: 16. Mai')
    expect(mail!.text).toContain('Anmelden: 100 m, Männer')
  })

  it('cancelling after the LADV report asks to withdraw it', async () => {
    await setStatus(await seedRegistration(), 'canceled')

    const [mail] = await mails()
    expect(mail!.subject).toBe('Kim Beck in LADV abmelden: Sportfest')
    expect(mail!.text).toContain('Hallo Lena, Kim Beck hat sich abgemeldet, steht aber noch in LADV.')
    expect(mail!.text).toContain('Abmelden: 100 m, Männer')
  })

  it('choosing other disciplines after the LADV report asks to change it', async () => {
    await setDisciplines(await seedRegistration(), [LADV_800])

    const [mail] = await mails()
    expect(mail!.subject).toBe('LADV-Meldung von Kim Beck ändern: Sportfest')
    expect(mail!.text).toContain('Hallo Lena, die Anmeldung von Kim Beck passt nicht zur Meldung in LADV.')
    expect(mail!.text).toContain('Abmelden: 100 m, Männer Anmelden: 800 m, Männer')
  })

  it('choosing another age class asks to change it, too', async () => {
    await setDisciplines(await seedRegistration(), [LADV_100_M35])

    expect((await mails())[0]!.subject).toBe('LADV-Meldung von Kim Beck ändern: Sportfest')
  })

  it('choosing other disciplines before the LADV report asks to report the new ones', async () => {
    await setDisciplines(await seedRegistration({ ladvDisciplines: null }), [LADV_800])

    const [mail] = await mails()
    expect(mail!.subject).toBe('Kim Beck in LADV nachmelden: Sportfest')
    expect(mail!.text).toContain('Anmelden: 800 m, Männer')
  })

  it.each<[string, (registrationId: number, eventId: number) => Promise<unknown>]>([
    ['with the status', registrationId => setStatus(registrationId, 'registered')],
    ['with the form', (_, eventId) => register(eventId)],
  ])('registering again %s asks to report them, unless the LADV report still fits', async (_, reactivate) => {
    async function reactivateWith(ladvDisciplines: RegistrationDisciplinePair[] | null) {
      const registrationId = await seedRegistration({ status: 'canceled', ladvDisciplines })
      const registration = await testDb.db.query.registrations.findFirst({ where: (table, { eq }) => eq(table.id, registrationId) })
      await reactivate(registrationId, registration!.eventId)
    }

    await reactivateWith([LADV_100])
    expect(await createdTypes()).toEqual([])

    await reactivateWith([LADV_800])
    await reactivateWith(null)
    expect((await mails()).map(({ subject }) => subject).sort()).toEqual([
      'Kim Beck in LADV nachmelden: Sportfest',
      'LADV-Meldung von Kim Beck ändern: Sportfest',
    ])
  })

  it.each<[string, () => Promise<unknown>]>([
    ['cancels without an LADV report', async () => setStatus(await seedRegistration({ ladvDisciplines: null }), 'canceled')],
    ['returns to what LADV has', async () => setDisciplines(await seedRegistration({ wishDisciplines: [LADV_800] }), [LADV_100])],
    ['saves the same disciplines while a todo is open', async () => setDisciplines(await seedRegistration({ wishDisciplines: [LADV_100, LADV_800] }), [LADV_800, LADV_100])],
    ['changes the note while a todo is open', async () => updateRegistrationNotes({ registrationId: await seedRegistration({ ladvDisciplines: null }), notes: 'Komme später' }, selfActor(kim), db())],
  ])('nothing new is to do when the member %s', async (_, act) => {
    await act()
    expect(await createdTypes()).toEqual([])
  })
})

describe('when it is urgent', () => {
  it.each([
    ['2026-05-19', 0],
    ['2026-05-18', 1],
    ['2026-05-15', 1],
    ['2026-05-14', 1],
    [null, 0],
  ])('on May 15 with a deadline on %s: %i messages', async (registrationDeadline, count) => {
    await setStatus(await seedRegistration({}, { registrationDeadline }), 'canceled')
    expect(await createdTypes()).toHaveLength(count)
  })

  it.each<[string, EventValues, number]>([
    ['on the last day of the event', { date: '2026-05-14', endDate: '2026-05-15', registrationDeadline: '2026-05-01' }, 1],
    ['after the event', { date: '2026-05-14', registrationDeadline: '2026-05-01' }, 0],
    ['when it is cancelled', { cancelledAt: new Date('2026-05-10T10:00:00Z') }, 0],
  ])('%s (%o): %i messages', async (_, event, count) => {
    // Nur Coaches kommen dann noch an die eigene Anmeldung.
    const registrationId = await seedRegistration({ userId: coach }, event)
    await seedUser(testDb, { rolesOverride: ['coach'] })
    await setStatus(registrationId, 'canceled', adminActor(coach))
    expect(await createdTypes()).toHaveLength(count)
  })

  it('never for competitions the coach does not report', async () => {
    const eventId = await seedEvent({ type: 'competition' })
    await registerMember({ eventId, userId: kim }, selfActor(kim, true), db())
    expect(await createdTypes()).toEqual([])
  })
})

describe('who gets it, and how', () => {
  const connect = (userId: number) =>
    connectDevice(testDb.db, userId, { endpoint: `https://push.test/${userId}`, keys: { auth: 'a', p256dh: 'p' }, deviceHint: 'Android' })
  async function arrived() {
    await mails()
    return (await loadNotificationDeliveries(testDb)).map(({ recipientId, channel }) => ({ recipientId, channel }))
  }

  it('active coaches by email and push, nobody else', async () => {
    await connect(coach)
    await seedUser(testDb, { rolesOverride: ['coach'], membershipStatus: 'inactive' })
    await seedUser(testDb, { rolesOverride: ['board'] })
    // Superuser ohne die Rolle
    await seedUser(testDb, { email: 'paul@diepold.de' })
    await setDisciplines(await seedRegistration({}, { date: '2026-05-20', endDate: '2026-05-21' }), [LADV_800])

    expect((await arrived()).sort((a, b) => a.channel.localeCompare(b.channel))).toEqual([
      { recipientId: coach, channel: 'email' },
      { recipientId: coach, channel: 'push' },
    ])
    expect(sendPush.mock.lastCall!.slice(0, 2)).toEqual([coach, {
      title: 'LADV-Meldung von Kim Beck ändern',
      body: 'Sportfest (20.–21. Mai 2026), Meldeschluss 16. Mai. Abmelden: 100 m, Männer. Anmelden: 800 m, Männer',
      url: expect.stringMatching(/\/\w+$/),
    }])
  })

  // Beim Ändern des Status handelt ein Coach auch an der eigenen Anmeldung als „Admin“ (`actorFromSession`).
  it.each([['self', selfActor], ['admin', adminActor]] as const)('only the other coaches when a coach cancels the own registration (%s)', async (_, actor) => {
    const other = await seedUser(testDb, { rolesOverride: ['coach'] })
    await setStatus(await seedRegistration({ userId: coach }), 'canceled', actor(coach))

    expect(await createdTypes()).toEqual(['urgent_ladv_todo'])
    expect(await arrived()).toEqual([{ recipientId: other, channel: 'email' }])
  })

  it.each<[string, () => Promise<unknown>]>([
    ['registers a member', async () => registerMember({ eventId: await seedEvent(), userId: kim, wishDisciplines: [LADV_100] }, adminActor(coach), db())],
    ['registers themselves in the coach form', async () => registerMember({ eventId: await seedEvent(), userId: coach, wishDisciplines: [LADV_100] }, adminActor(coach), db())],
    ['cancels for a member', async () => setStatus(await seedRegistration(), 'canceled', adminActor(coach))],
    ['reactivates a member', async () => setStatus(await seedRegistration({ status: 'canceled', ladvDisciplines: null }), 'registered', adminActor(coach))],
    ['saves the coach view', async () => saveCoachView({ registrationId: await seedRegistration(), status: 'registered', disciplines: [LADV_800] }, adminActor(coach), db())],
  ])('no coach when a coach %s', async (_, act) => {
    await seedUser(testDb, { rolesOverride: ['coach'] })
    await act()
    expect(await createdTypes()).not.toContain('urgent_ladv_todo')
  })
})
