import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import type { AppDb, EventRow } from '~~/server/events'
import { applyLadvSync } from '~~/server/events/apply-ladv-sync'
import { updateEvent } from '~~/server/events/persistence'
import { normalizeLadvData } from '~~/server/utils/ladv'
import type { LadvAusschreibung, NormalizedLadvData } from '~~/shared/types/ladv'
import { detectLadvDiff, toEventLadvData } from '~~/shared/utils/ladv/ladv'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'
import { seedUser } from '../../../helpers/seed-user'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

async function seedRegisteredAttendee(eventId: number): Promise<number> {
  const { schema } = testDb
  const userId = await seedUser(testDb)
  await testDb.db.insert(schema.registrations).values({
    eventId,
    userId,
    status: 'registered',
    notes: null,
    wishDisciplines: [],
    ladvDisciplines: null,
  })
  return userId
}

async function loadEvent(id: number): Promise<EventRow | undefined> {
  const { schema } = testDb
  return testDb.db.query.events.findFirst({ where: eq(schema.events.id, id) })
}

function makeRaw(overrides: Partial<LadvAusschreibung> = {}): LadvAusschreibung {
  return {
    id: 42008,
    name: 'Abendsportfest Berlin',
    sportstaette: 'Stadion Lichterfelde',
    meldAdresse: null,
    meldEmail: null,
    veranstalter: 'LG Nord',
    ausrichter: 'LG Nord',
    beschreibung: '',
    datum: new Date('2099-06-03T18:00:00+02:00').getTime(),
    datumText: '03.06.2099',
    meldDatum: new Date('2099-05-26T00:00:00+02:00').getTime(),
    meldDatumText: '26.05.2099',
    abgesagt: false,
    url: 'https://ladv.de/ausschreibung/detail/42008/x.htm',
    tags: '',
    kategorien: ['bahn'],
    ort: { id: 1, name: 'Berlin', lv: 'BLN', land: 'DE', lng: 0, lat: 0 },
    veranstaltungen: [],
    lvs: 'BLN',
    landesverband: ['BLN'],
    links: [],
    attachements: [],
    wettbewerbe: [],
    ...overrides,
  }
}

function makeLadvData(overrides: Partial<NormalizedLadvData> = {}, rawOverrides: Partial<LadvAusschreibung> = {}): NormalizedLadvData {
  const raw = makeRaw(rawOverrides)
  return {
    name: raw.name,
    date: '2099-06-03',
    start_time: '18:00',
    location: 'Berlin · Stadion Lichterfelde',
    registration_deadline: '2099-05-26',
    race_type: 'track',
    is_wrc: 0,
    championship_type: null,
    ladv_data: raw,
    ...overrides,
  }
}

type SeedLadvEventOpts = {
  createdBy: number
  ladvId?: number
  name?: string
  date?: string
  endDate?: string
  startTime?: string | null
  location?: string
  registrationDeadline?: string
  raceType?: 'track' | 'road' | 'trail'
  isWrc?: 0 | 1
  ladvData?: LadvAusschreibung
  cancelledAt?: Date | null
}

async function seedLadvEvent(opts: SeedLadvEventOpts): Promise<EventRow> {
  const { schema } = testDb
  const raw = opts.ladvData ?? makeRaw()
  const [event] = await testDb.db.insert(schema.events).values({
    type: 'ladv',
    name: opts.name ?? 'Abendsportfest Berlin',
    date: opts.date ?? '2099-06-03',
    endDate: opts.endDate ?? null,
    startTime: opts.startTime === undefined ? '18:00' : opts.startTime,
    location: opts.location ?? 'Berlin · Stadion Lichterfelde',
    registrationDeadline: opts.registrationDeadline ?? '2099-05-26',
    raceType: opts.raceType ?? 'track',
    isWrc: opts.isWrc ?? 0,
    ladvId: opts.ladvId ?? 42008,
    ladvData: raw,
    ladvLastSync: new Date('2024-01-01T00:00:00Z'),
    cancelledAt: opts.cancelledAt ?? null,
    createdBy: opts.createdBy,
  }).returning()
  return event!
}

describe('applyLadvSync — Protected-Felder', () => {
  it('Protected-Feld ohne Override wird vom LADV-Update überschrieben', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({ createdBy: ownerId, name: 'Abendsportfest Berlin' })

    const ladv = makeLadvData({ name: 'Abendsportfest Berlin — neuer Name' }, { name: 'Abendsportfest Berlin — neuer Name' })
    await applyLadvSync(dbEvent.id, ladv, { db })

    const after = await loadEvent(dbEvent.id)
    expect(after?.name).toBe('Abendsportfest Berlin — neuer Name')
  })

  it('Manueller Override eines Protected-Feldes bleibt beim Sync erhalten', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({
      createdBy: ownerId,
      name: 'Manuell umbenannt durch Admin',
      ladvData: makeRaw({ name: 'Original LADV-Name' }),
    })

    const ladv = makeLadvData({ name: 'Neuer LADV-Name' }, { name: 'Neuer LADV-Name' })
    await applyLadvSync(dbEvent.id, ladv, { db })

    const after = await loadEvent(dbEvent.id)
    expect(after?.name).toBe('Manuell umbenannt durch Admin')
  })
})

describe('applyLadvSync — start time', () => {
  /** Rohdaten mit Startzeit am 03.06.2099, `null` = LADV nennt keine Zeit (Mitternacht). */
  function rawAt(time: string | null): LadvAusschreibung {
    return makeRaw({ datum: new Date(`2099-06-03T${time ?? '00:00'}:00+02:00`).getTime() })
  }

  async function sync(id: number, ladvTime: string | null) {
    await applyLadvSync(id, normalizeLadvData(rawAt(ladvTime)), { db })
    return (await loadEvent(id))?.startTime
  }

  async function seedWithTimes(startTime: string, ladvTime: string | null): Promise<number> {
    const ownerId = await seedUser(testDb)
    const event = await seedLadvEvent({ createdBy: ownerId, startTime, ladvData: rawAt(ladvTime) })
    await seedRegisteredAttendee(event.id)
    return event.id
  }

  it('keeps an own start time and notifies nobody', async () => {
    const id = await seedWithTimes('17:15', '18:00')

    expect(await sync(id, '18:00')).toBe('17:15')
    expect(await sync(id, '19:30')).toBe('17:15')
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('lets an untouched start time follow LADV and notifies the registered members', async () => {
    const id = await seedWithTimes('18:00', '18:00')

    expect(await sync(id, '19:30')).toBe('19:30')
    const jobs = await loadNotificationJobs(testDb)
    expect(jobs.map(j => j.type)).toEqual(['event_changed'])
  })

  it('keeps our time without a notification when LADV no longer names one', async () => {
    const id = await seedWithTimes('18:00', '18:00')

    expect(await sync(id, null)).toBe('18:00')
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('treats our time as an own one, and as a difference, when LADV names another one later', async () => {
    const id = await seedWithTimes('18:00', '18:00')

    await sync(id, null)
    expect(await sync(id, '19:30')).toBe('18:00')
    expect(await sync(id, '20:00')).toBe('18:00')
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)

    const after = await loadEvent(id)
    expect(detectLadvDiff(after!, toEventLadvData(after!.ladvData as LadvAusschreibung))).toEqual({ startTime: '20:00' })
  })
})

describe('applyLadvSync — several days', () => {
  /** Rohdaten mit Beginn zu dieser Berliner Zeit, Mitternacht heißt: LADV nennt keine Startzeit. */
  const rawAt = (day: string, time = '00:00') => makeRaw({ datum: new Date(`${day}T${time}:00+02:00`).getTime() })

  async function sync(ladv: LadvAusschreibung, saved: Partial<SeedLadvEventOpts> = {}) {
    const event = await seedLadvEvent({
      createdBy: await seedUser(testDb),
      endDate: '2099-06-05',
      startTime: null,
      ladvData: rawAt('2099-06-03'),
      ...saved,
    })
    await seedRegisteredAttendee(event.id)
    await applyLadvSync(event.id, normalizeLadvData(ladv), { db })
    return loadEvent(event.id)
  }

  it('takes no start time and notifies nobody', async () => {
    expect(await sync(rawAt('2099-06-03', '18:00'))).toMatchObject({ date: '2099-06-03', endDate: '2099-06-05', startTime: null })
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('moves the last day along with the first, in a single message', async () => {
    expect(await sync(rawAt('2099-06-29', '18:00'))).toMatchObject({ date: '2099-06-29', endDate: '2099-07-01', startTime: null })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs.map(({ type, payload }) => [type, payload.changes])).toEqual([
      ['event_changed', [{ field: 'date', before: '3.–5. Juni 2099', after: '29. Juni – 1. Juli 2099' }]],
    ])
  })

  it('leaves both days alone when the first one is our own', async () => {
    const own = { date: '2099-06-02', endDate: '2099-06-05' }
    expect(await sync(rawAt('2099-06-29'), own)).toMatchObject(own)
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })
})

describe('applyLadvSync — changes saved while LADV was being fetched', () => {
  it('keeps them and notifies nobody', async () => {
    const ownerId = await seedUser(testDb)
    const { id } = await seedLadvEvent({ createdBy: ownerId })
    await seedRegisteredAttendee(id)

    const fetched = normalizeLadvData(makeRaw())
    await updateEvent(db, id, { startTime: '17:15', name: 'Eigener Name' })
    await applyLadvSync(id, fetched, { db })

    expect(await loadEvent(id)).toMatchObject({ startTime: '17:15', name: 'Eigener Name' })
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('rejects an event deleted meanwhile', async () => {
    await expect(applyLadvSync(999, makeLadvData(), { db })).rejects.toMatchObject({ code: 'event_not_found' })
  })
})

describe('applyLadvSync — cancelledAt', () => {
  it('setzt cancelledAt, wenn LADV abgesagt = true und Feld leer ist', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({ createdBy: ownerId })

    const ladv = makeLadvData({}, { abgesagt: true })
    const result = await applyLadvSync(dbEvent.id, ladv, { db })

    expect(result.cancelled).toBe(true)
    const after = await loadEvent(dbEvent.id)
    expect(after?.cancelledAt).toBeInstanceOf(Date)
  })

  it('lässt cancelledAt unverändert, wenn bereits gesetzt', async () => {
    const ownerId = await seedUser(testDb)
    const earlier = new Date('2099-05-10T12:00:00Z')
    const dbEvent = await seedLadvEvent({ createdBy: ownerId, cancelledAt: earlier })

    const ladv = makeLadvData({}, { abgesagt: true })
    const result = await applyLadvSync(dbEvent.id, ladv, { db })

    expect(result.cancelled).toBe(false)
    const after = await loadEvent(dbEvent.id)
    expect(after?.cancelledAt?.getTime()).toBe(earlier.getTime())
  })
})

describe('applyLadvSync — Notifications', () => {
  it('Core-Field-Change (date) → event_changed-Notification', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({
      createdBy: ownerId,
      date: '2099-06-03',
      ladvData: makeRaw(),
    })
    await seedRegisteredAttendee(dbEvent.id)

    const ladv = makeLadvData(
      { date: '2099-07-01' },
      { datum: new Date('2099-07-01T18:00:00+02:00').getTime() },
    )
    await applyLadvSync(dbEvent.id, ladv, { db })

    const after = await loadEvent(dbEvent.id)
    expect(after?.date).toBe('2099-07-01')

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.type).toBe('event_changed')
  })

  it('LADV abgesagt = true → event_canceled-Notification an angemeldete Mitglieder', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({ createdBy: ownerId })
    const attendeeId = await seedRegisteredAttendee(dbEvent.id)

    const ladv = makeLadvData({}, { abgesagt: true })
    await applyLadvSync(dbEvent.id, ladv, { db })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.type).toBe('event_canceled')
    expect(jobs[0]!.actorUserId).toBeNull()
    expect(jobs[0]!.payload._recipients.map(r => r.userId)).toContain(attendeeId)
  })

  it('LADV abgesagt = true bei vergangenem Event → abgesagt, aber keine Notification', async () => {
    const dbEvent = await seedLadvEvent({ createdBy: await seedUser(testDb), date: '2020-06-03' })
    await seedRegisteredAttendee(dbEvent.id)

    const ladv = makeLadvData({ date: '2020-06-03' }, { abgesagt: true })
    expect(await applyLadvSync(dbEvent.id, ladv, { db })).toMatchObject({ cancelled: true })

    expect((await loadEvent(dbEvent.id))?.cancelledAt).toBeTruthy()
    expect(await loadNotificationJobs(testDb)).toEqual([])
  })

  it('LADV abgesagt = true: auch wer das Event angelegt hat, bekommt die Absage', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({ createdBy: ownerId })
    await testDb.db.insert(testDb.schema.registrations).values({ eventId: dbEvent.id, userId: ownerId, status: 'registered' })

    await applyLadvSync(dbEvent.id, makeLadvData({}, { abgesagt: true }), { db })

    const [job] = await loadNotificationJobs(testDb)
    expect(job!.payload._recipients.map(r => r.userId)).toEqual([ownerId])
  })

  it('LADV abgesagt = true bei bereits gecanceltem Event → keine erneute Notification', async () => {
    const ownerId = await seedUser(testDb)
    const earlier = new Date('2099-05-10T12:00:00Z')
    const dbEvent = await seedLadvEvent({ createdBy: ownerId, cancelledAt: earlier })
    await seedRegisteredAttendee(dbEvent.id)

    const ladv = makeLadvData({}, { abgesagt: true })
    await applyLadvSync(dbEvent.id, ladv, { db })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(0)
  })

  it('LADV gleichzeitig abgesagt + Datum-Change → nur event_canceled, kein event_changed', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({
      createdBy: ownerId,
      date: '2099-06-03',
      ladvData: makeRaw(),
    })
    await seedRegisteredAttendee(dbEvent.id)

    const ladv = makeLadvData(
      { date: '2099-07-01' },
      { datum: new Date('2099-07-01T18:00:00+02:00').getTime(), abgesagt: true },
    )
    await applyLadvSync(dbEvent.id, ladv, { db })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.type).toBe('event_canceled')
  })

  it('Reine ladvData-Aktualisierung ohne Core-Change → keine Notification', async () => {
    const ownerId = await seedUser(testDb)
    const baseRaw = makeRaw({ beschreibung: 'alt' })
    const dbEvent = await seedLadvEvent({ createdBy: ownerId, ladvData: baseRaw })
    await seedRegisteredAttendee(dbEvent.id)

    const ladv = makeLadvData({}, { beschreibung: 'neu — nur Beschreibung' })
    await applyLadvSync(dbEvent.id, ladv, { db })

    const after = await loadEvent(dbEvent.id)
    expect((after?.ladvData as LadvAusschreibung).beschreibung).toBe('neu — nur Beschreibung')
    expect(after?.ladvLastSync).toBeInstanceOf(Date)

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(0)
  })
})

describe('applyLadvSync — ladvData & ladvLastSync', () => {
  it('schreibt ladvData (raw) und ladvLastSync immer mit', async () => {
    const ownerId = await seedUser(testDb)
    const dbEvent = await seedLadvEvent({ createdBy: ownerId })
    const oldSync = dbEvent.ladvLastSync!.getTime()

    await applyLadvSync(dbEvent.id, makeLadvData({}, { beschreibung: 'frische LADV-Daten' }), { db })

    const after = await loadEvent(dbEvent.id)
    expect((after?.ladvData as LadvAusschreibung).beschreibung).toBe('frische LADV-Daten')
    expect(after?.ladvLastSync!.getTime()).toBeGreaterThan(oldSync)
  })
})
