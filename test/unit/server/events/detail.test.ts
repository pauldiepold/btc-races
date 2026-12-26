import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { loadEventDetail, type AppDb, type EventInsert, type EventListViewer, type EventRow } from '~~/server/events'
import { createFixedLocation } from '~~/server/locations'
import { encodeEventId } from '~~/server/utils/sqids'
import type { EventResponse, RegistrationDetail } from '~~/shared/types/events'
import type { Access } from '~~/shared/utils/member/permissions'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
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

async function seedEvent(values: Partial<EventInsert> = {}): Promise<EventRow> {
  const [event] = await testDb.db.insert(testDb.schema.events).values({
    type: 'competition',
    name: 'Test-Event',
    date: '2026-07-01',
    ...values,
  }).returning()
  return event!
}

type RegistrationValues = Partial<TestDb['schema']['registrations']['$inferInsert']>

async function seedRegistration(eventId: number, values: RegistrationValues = {}): Promise<number> {
  const userId = values.userId ?? await seedUser(testDb)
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

function registrationsOf(detail: EventResponse): RegistrationDetail[] {
  if (!('registrations' in detail) || !detail.registrations) throw new Error('response has no registrations')
  return detail.registrations
}

describe('loadEventDetail — guest, internal event', () => {
  it('gets only the link preview', async () => {
    const event = await seedEvent({ type: 'training', name: 'Bahntraining', location: 'Stadion', description: 'intern' })

    expect(await loadEventDetail(db, event, null)).toStrictEqual({
      id: encodeEventId(event.id),
      type: 'training',
      name: 'Bahntraining',
      date: '2026-07-01',
      endDate: null,
      cancelledAt: null,
      location: 'Stadion',
    })
  })

  it('does not learn where a social takes place', async () => {
    const event = await seedEvent({ type: 'social', name: 'Grillen', location: 'Privatweg 1' })

    expect(await loadEventDetail(db, event, null)).toStrictEqual({
      id: encodeEventId(event.id),
      type: 'social',
      name: 'Grillen',
      date: '2026-07-01',
      endDate: null,
      cancelledAt: null,
    })
  })
})

describe('loadEventDetail — guest, public event', () => {
  it('gets the event with registration counts per status, but no names and no registrations', async () => {
    const creatorId = await seedUser(testDb, { firstName: 'Clara', lastName: 'Anleger' })
    const event = await seedEvent({ name: 'Meeting', createdBy: creatorId })
    for (const status of ['registered', 'registered', 'maybe', 'canceled'] as const) {
      const userId = await seedUser(testDb, { firstName: 'Anna', lastName: 'Geheim' })
      await seedRegistration(event.id, { userId, status, notes: 'Notiz' })
    }
    // zählt nicht mit: anderes Event
    await seedRegistration((await seedEvent()).id)

    const detail = await loadEventDetail(db, event, null)

    const { createdBy: _createdBy, ladvData: _ladvData, ...columns } = event
    expect(detail).toStrictEqual({
      ...columns,
      id: encodeEventId(event.id),
      locationAddress: null,
      locationMapsUrl: null,
      ladvData: null,
      registrationCounts: { registered: 2, maybe: 1, canceled: 1 },
    })
    expect(detail).not.toHaveProperty('createdBy')
    expect(detail).not.toHaveProperty('createdByName')
    expect(detail).not.toHaveProperty('registrations')
    expect(JSON.stringify(detail)).not.toMatch(/Clara|Anleger|Anna|Geheim|Notiz/)
  })

  it('gets address and link of a fixed location and only the running disciplines of the LADV announcement', async () => {
    await createFixedLocation(db, { name: 'Stadion', address: 'Weg 1', mapsUrl: 'https://maps.app.goo.gl/x' })
    const manual = await seedEvent({ location: 'stadion ' })
    const ladv = await seedEvent({
      type: 'ladv',
      ladvData: { id: 1, wettbewerbe: [
        { disziplinNew: 'L100', klasseNew: 'M' },
        { disziplinNew: 'WEI', klasseNew: 'M' },
      ] },
    })

    expect(await loadEventDetail(db, manual, null)).toMatchObject({
      locationAddress: 'Weg 1',
      locationMapsUrl: 'https://maps.app.goo.gl/x',
      registrationCounts: {},
    })
    expect(await loadEventDetail(db, ladv, null)).toHaveProperty('ladvData', {
      id: 1,
      raceType: 'track',
      wettbewerbe: [{ disziplinNew: 'L100', klasseNew: 'M' }],
    })
  })
})

const wish = [{ discipline: 'L100', ageClass: 'M' }]
const reported = [{ discipline: 'L200', ageClass: 'M' }]

describe('loadEventDetail — member', () => {
  it('gets the whole event, internal ones too, with all registrations of this event', async () => {
    const userId = await seedUser(testDb, { firstName: 'Anna', lastName: 'Adler', avatarSmall: 'bild' })
    const event = await seedEvent({ type: 'training', location: 'Park' })
    const createdAt = new Date('2026-05-01T10:00:00Z')
    const registrationId = await seedRegistration(event.id, {
      userId, status: 'maybe', notes: 'komme später', createdAt,
    })
    await seedRegistration((await seedEvent()).id)

    expect(await loadEventDetail(db, event, member())).toStrictEqual({
      ...event,
      id: encodeEventId(event.id),
      locationAddress: null,
      locationMapsUrl: null,
      ladvData: null,
      createdByName: null,
      registrations: [{
        id: registrationId,
        userId,
        firstName: 'Anna',
        lastName: 'Adler',
        avatarUrl: `/api/avatar/${userId}`,
        status: 'maybe',
        notes: 'komme später',
        createdAt,
        wishDisciplines: [],
        ladvDisciplines: null,
      }],
    })
  })

  it('gets the registrations sorted by first and then last name', async () => {
    const event = await seedEvent()
    for (const [firstName, lastName] of [['Clara', 'Alt'], ['Berta', 'Zimmer'], ['Anna', 'Zimmer'], ['Anna', 'Adler']]) {
      await seedRegistration(event.id, { userId: await seedUser(testDb, { firstName, lastName }) })
    }

    const registrations = registrationsOf(await loadEventDetail(db, event, member()))

    expect(registrations.map(r => `${r.firstName} ${r.lastName}`))
      .toEqual(['Anna Adler', 'Anna Zimmer', 'Berta Zimmer', 'Clara Alt'])
  })

  it('sees the LADV stand only of the own registration', async () => {
    const ownId = await seedUser(testDb, { firstName: 'Anna' })
    const otherId = await seedUser(testDb, { firstName: 'Berta' })
    const event = await seedEvent({ type: 'ladv' })
    for (const userId of [ownId, otherId]) {
      await seedRegistration(event.id, { userId, wishDisciplines: wish, ladvDisciplines: reported })
    }

    const registrations = registrationsOf(await loadEventDetail(db, event, member(ownId)))

    expect(registrations.map(r => [r.userId, r.wishDisciplines, r.ladvDisciplines])).toStrictEqual([
      [ownId, wish, reported],
      [otherId, wish, null],
    ])
  })
})

describe('loadEventDetail — LADV stand of others', () => {
  async function ladvStands(access: Access) {
    const event = await seedEvent({ type: 'ladv' })
    for (const firstName of ['Anna', 'Berta']) {
      await seedRegistration(event.id, { userId: await seedUser(testDb, { firstName }), ladvDisciplines: reported })
    }
    const detail = await loadEventDetail(db, event, { userId: 999, ...access })
    return registrationsOf(detail).map(r => r.ladvDisciplines)
  }

  it.each<[string, Access]>([
    ['coaches', { roles: ['coach'], isSuperuser: false }],
    ['superusers', { roles: [], isSuperuser: true }],
  ])('is visible to %s, who manage registrations', async (_, access) => {
    expect(await ladvStands(access)).toStrictEqual([reported, reported])
  })

  it('is hidden from the board, which does not manage registrations', async () => {
    expect(await ladvStands({ roles: ['board'], isSuperuser: false })).toStrictEqual([null, null])
  })
})

describe('loadEventDetail — creator', () => {
  it('names the person who created the event', async () => {
    const creatorId = await seedUser(testDb, { firstName: 'Clara', lastName: 'Anleger' })
    const event = await seedEvent({ createdBy: creatorId })

    expect(await loadEventDetail(db, event, member())).toMatchObject({ createdBy: creatorId, createdByName: 'Clara A.' })
  })

  it('has the name field also without a creator', async () => {
    const event = await seedEvent({ createdBy: null })

    const detail = await loadEventDetail(db, event, member())

    expect(detail).toHaveProperty('createdByName', null)
    expect(detail).toHaveProperty('createdBy', null)
  })
})
