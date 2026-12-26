import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { Access } from '~~/shared/utils/permissions'
import { listEvents, type AppDb, type EventInsert, type EventListViewer } from '~~/server/events'
import { createFixedLocation } from '~~/server/locations'
import { encodeEventId } from '~~/server/utils/sqids'
import type { EventListTimeRange } from '~~/shared/types/events'
import { createTestDb, D1_MAX_PARAMS, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

/** 2026-06-10 in Berlin (UTC noch der 9.). */
const NOW = new Date('2026-06-09T22:30:00Z')

let userCounter = 0

async function seedUser(): Promise<number> {
  const [user] = await testDb.db.insert(testDb.schema.users).values({
    email: `user${++userCounter}@example.com`,
    membershipStatus: 'active',
  }).returning()
  return user!.id
}

async function seedEvent(values: Partial<EventInsert> = {}): Promise<number> {
  const [event] = await testDb.db.insert(testDb.schema.events).values({
    type: 'competition',
    name: 'Test-Event',
    date: '2026-07-01',
    ...values,
  }).returning()
  return event!.id
}

type SeedRegistration = Partial<typeof import('~~/server/db/schema').registrations.$inferInsert>

async function seedRegistration(eventId: number, values: SeedRegistration = {}): Promise<number> {
  const userId = values.userId ?? await seedUser()
  const [registration] = await testDb.db.insert(testDb.schema.registrations).values({
    eventId,
    userId,
    status: 'registered',
    ...values,
  }).returning()
  return registration!.id
}

function member(userId = 999): EventListViewer {
  return { userId, roles: [], isSuperuser: false }
}

async function names(viewer: EventListViewer, timeRange: EventListTimeRange = 'upcoming') {
  const events = await listEvents(db, { viewer, timeRange, now: NOW })
  return events.map(e => e.name)
}

describe('listEvents — time range', () => {
  beforeEach(async () => {
    await seedEvent({ name: 'gestern', date: '2026-06-09' })
    await seedEvent({ name: 'heute', date: '2026-06-10' })
    await seedEvent({ name: 'ohne Datum', date: null })
    await seedEvent({ name: 'bald', date: '2026-06-20' })
  })

  it('keeps a multi-day event among the upcoming ones through its last day, sorted by its first', async () => {
    await seedEvent({ name: 'letzter Tag heute', date: '2026-06-06', endDate: '2026-06-10' })
    await seedEvent({ name: 'läuft', date: '2026-06-08', endDate: '2026-06-14' })
    await seedEvent({ name: 'Lager bald', date: '2026-06-19', endDate: '2026-06-25' })
    await seedEvent({ name: 'gestern vorbei', date: '2026-06-01', endDate: '2026-06-09' })

    expect(await names(member())).toEqual(['letzter Tag heute', 'läuft', 'heute', 'Lager bald', 'bald', 'ohne Datum'])
    expect(await names(member(), 'past')).toEqual(['gestern', 'gestern vorbei'])
  })

  it('upcoming contains today and events without a date, the latter last', async () => {
    expect(await names(member())).toEqual(['heute', 'bald', 'ohne Datum'])
  })

  it('past contains only events before today in Berlin', async () => {
    expect(await names(member(), 'past')).toEqual(['gestern'])
  })
})

describe('listEvents — participant count', () => {
  it('counts registered and yes only, so it matches the event page', async () => {
    const eventId = await seedEvent()
    for (const status of ['registered', 'yes', 'maybe', 'no', 'canceled'] as const) {
      await seedRegistration(eventId, { status })
    }

    const [asMember] = await listEvents(db, { viewer: member(), now: NOW })
    const [asGuest] = await listEvents(db, { viewer: null, now: NOW })

    expect(asMember!.participantCount).toBe(2)
    expect(asGuest!.participantCount).toBe(2)
  })

  it('is zero for an event without registrations', async () => {
    await seedEvent()

    const [event] = await listEvents(db, { viewer: member(), now: NOW })

    expect(event!.participantCount).toBe(0)
  })
})

describe('listEvents — order within a day', () => {
  beforeEach(async () => {
    for (const date of ['2026-06-01', '2026-06-20', null]) {
      const day = date ?? 'offen'
      await seedEvent({ name: `${day} ohne Zeit`, date, startTime: null })
      await seedEvent({ name: `${day} 18:00`, date, startTime: '18:00' })
      await seedEvent({ name: `${day} 09:30`, date, startTime: '09:30' })
    }
    await seedEvent({ name: '2026-06-02', date: '2026-06-02', startTime: '07:00' })
  })

  it('upcoming: start time ascending, without start time last, undated events at the end', async () => {
    expect(await names(member())).toEqual([
      '2026-06-20 09:30', '2026-06-20 18:00', '2026-06-20 ohne Zeit',
      'offen 09:30', 'offen 18:00', 'offen ohne Zeit',
    ])
  })

  it('past: newest day first, start time still ascending within a day', async () => {
    expect(await names(member(), 'past')).toEqual([
      '2026-06-02',
      '2026-06-01 09:30', '2026-06-01 18:00', '2026-06-01 ohne Zeit',
    ])
  })

  it('applies to guests as well', async () => {
    expect((await names(null, 'past'))[1]).toBe('2026-06-01 09:30')
  })
})

describe('listEvents — own registration', () => {
  it('returns status and id of the viewer, not of others', async () => {
    const viewerId = await seedUser()
    const eventId = await seedEvent()
    await seedRegistration(eventId, { status: 'registered' })
    const registrationId = await seedRegistration(eventId, { userId: viewerId, status: 'maybe' })

    const [event] = await listEvents(db, { viewer: member(viewerId), now: NOW })

    expect(event).toMatchObject({ ownRegistrationStatus: 'maybe', ownRegistrationId: registrationId })
  })

  it('returns null without an own registration', async () => {
    await seedRegistration(await seedEvent())

    const [event] = await listEvents(db, { viewer: member(), now: NOW })

    expect(event).toMatchObject({ ownRegistrationStatus: null, ownRegistrationId: null })
  })

  it('identifies the event by its public id', async () => {
    const eventId = await seedEvent()

    const [event] = await listEvents(db, { viewer: member(), now: NOW })

    expect(event!.id).toBe(encodeEventId(eventId))
  })
})

describe('listEvents — guests', () => {
  beforeEach(async () => {
    for (const type of ['ladv', 'ladv_external', 'competition', 'training', 'social'] as const) {
      await seedEvent({ type, name: type })
    }
  })

  it('see only publicly visible event types', async () => {
    const events = await listEvents(db, { viewer: null, now: NOW })

    expect(events.map(e => e.type)).toEqual(['ladv', 'ladv_external', 'competition'])
  })

  it('get no personal data', async () => {
    const [event] = await listEvents(db, { viewer: null, now: NOW })

    expect(event).not.toHaveProperty('ownRegistrationStatus')
    expect(event).not.toHaveProperty('ownRegistrationId')
    expect(event).not.toHaveProperty('createdBy')
    expect(event).not.toHaveProperty('adminTodoCount')
  })

  it('members see all types', async () => {
    expect(await names(member())).toHaveLength(5)
  })
})

describe('listEvents — LADV todos', () => {
  const pair = { discipline: '100', ageClass: 'M' }

  beforeEach(async () => {
    const eventId = await seedEvent({ type: 'ladv', date: '2026-06-01' })
    // offen: noch nicht gemeldet
    await seedRegistration(eventId, { wishDisciplines: [pair] })
    // offen: storniert, aber noch bei LADV gemeldet
    await seedRegistration(eventId, { status: 'canceled', ladvDisciplines: [pair] })
    // erledigt
    await seedRegistration(eventId, { wishDisciplines: [pair], ladvDisciplines: [pair] })
  })

  it.each<[string, Access]>([
    ['coaches', { roles: ['coach'], isSuperuser: false }],
    ['superusers', { roles: [], isSuperuser: true }],
  ])('counts open todos for %s, also on past events', async (_, access) => {
    const [event] = await listEvents(db, { viewer: { userId: 999, ...access }, timeRange: 'past', now: NOW })

    expect(event!.adminTodoCount).toBe(2)
  })

  it('does not show todos to the board', async () => {
    const [event] = await listEvents(db, { viewer: { userId: 999, roles: ['board'], isSuperuser: false }, timeRange: 'past', now: NOW })

    expect(event).not.toHaveProperty('adminTodoCount')
  })

  it('counts todos within the D1 parameter limit for more than 100 LADV events', async () => {
    const userId = await seedUser()
    const events = await testDb.db.insert(testDb.schema.events).values(
      Array.from({ length: 205 }, (_, i) => ({ type: 'ladv' as const, name: `LADV ${i}`, date: '2026-07-01' })),
    ).returning({ id: testDb.schema.events.id })
    await testDb.db.insert(testDb.schema.registrations).values(
      events.map(({ id }) => ({ eventId: id, userId, status: 'registered' as const, wishDisciplines: [pair] })),
    )
    testDb.queries.length = 0

    const listed = await listEvents(db, { viewer: { userId: 999, roles: ['coach'], isSuperuser: false }, now: NOW })

    const paramCounts = testDb.queries.map(q => q.params.length)
    expect(Math.max(...paramCounts)).toBeLessThanOrEqual(D1_MAX_PARAMS)
    expect(listed).toHaveLength(205)
    expect(listed.every(e => e.adminTodoCount === 1)).toBe(true)
  })

  it('are not exposed to members', async () => {
    const [event] = await listEvents(db, { viewer: member(), timeRange: 'past', now: NOW })

    expect(event).not.toHaveProperty('adminTodoCount')
  })
})

describe('listEvents — disciplines', () => {
  it('lists each discipline and age class of the LADV announcement once', async () => {
    await seedEvent({
      type: 'ladv',
      ladvData: { wettbewerbe: [
        { disziplinNew: '100', klasseNew: 'M' },
        { disziplinNew: '100', klasseNew: 'W' },
        { disziplinNew: '200', klasseNew: 'M' },
      ] },
    })

    const [event] = await listEvents(db, { viewer: null, now: NOW })

    expect(event).toMatchObject({ disciplines: ['100', '200'], ageClasses: ['M', 'W'] })
    expect(event).not.toHaveProperty('ladvData')
  })
})

describe('listEvents — fixed locations', () => {
  it('brings address and link for members and guests, never for places from LADV', async () => {
    await createFixedLocation(db, { name: 'Stadion', address: 'Weg 1', mapsUrl: 'https://maps.app.goo.gl/x' })
    await seedEvent({ location: 'stadion ' })
    await seedEvent({ location: 'Park' })
    await seedEvent({ type: 'ladv', location: 'Stadion' })

    for (const viewer of [member(), null]) {
      expect(await listEvents(db, { viewer, now: NOW })).toMatchObject([
        { location: 'stadion ', locationAddress: 'Weg 1', locationMapsUrl: 'https://maps.app.goo.gl/x' },
        { location: 'Park', locationAddress: null, locationMapsUrl: null },
        { location: 'Stadion', locationAddress: null, locationMapsUrl: null },
      ])
    }
  })
})
