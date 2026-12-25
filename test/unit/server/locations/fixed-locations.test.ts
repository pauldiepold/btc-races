import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { EventInsert } from '~~/server/events'
import {
  createFixedLocation,
  deleteFixedLocation,
  listFixedLocations,
  listLocationSuggestions,
  loadFixedLocationLookup,
  updateFixedLocation,
} from '~~/server/locations'
import { createTestDb, D1_MAX_PARAMS, type TestDb } from '../../../helpers/test-db'

/** 2026-06-10 in Berlin (UTC noch der 9.). */
const NOW = new Date('2026-06-09T22:30:00Z')
const CHANGED = new Date('2026-06-01T08:00:00Z')

let testDb: TestDb
let db: TestDb['db']

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(() => testDb.cleanup())

async function seedEvent(location: string | null, values: Partial<EventInsert> = {}): Promise<number> {
  const [event] = await db.insert(testDb.schema.events)
    .values({ type: 'training', name: 'Training', date: '2026-06-20', updatedAt: CHANGED, ...values, location }).returning()
  return event!.id
}

const loadEvent = async (id: number) =>
  (await db.query.events.findFirst({ where: eq(testDb.schema.events.id, id) }))!

const add = (name: string, values: { address?: string | null, mapsUrl?: string | null, fromName?: string } = {}) =>
  createFixedLocation(db, { name, address: null, mapsUrl: null, ...values })

const names = async () => (await listFixedLocations(db, NOW)).map(location => location.name)
const suggestions = () => listLocationSuggestions(db, NOW)

describe('list of fixed locations', () => {
  it('puts the most used first, the rest in alphabetical order', async () => {
    for (const name of ['Zoo', 'Östlicher Park', 'Arena', 'Stadion']) await add(name)
    await seedEvent('Stadion')
    await seedEvent('stadion ')
    await seedEvent('Zoo')

    expect(await names()).toEqual(['Stadion', 'Zoo', 'Arena', 'Östlicher Park'])
  })

  it('counts events of the last twelve months and all upcoming ones', async () => {
    await add('Alt')
    await add('Neu')
    await add('Zukunft')
    for (let i = 0; i < 3; i++) await seedEvent('Alt', { date: '2025-06-09' })
    await seedEvent('Neu', { date: '2025-06-10' })
    await seedEvent('Zukunft', { date: '2028-01-01' })
    await seedEvent('Zukunft', { date: '2028-01-02' })

    expect(await names()).toEqual(['Zukunft', 'Neu', 'Alt'])
  })

  it('ignores events from LADV', async () => {
    await add('Arena')
    await add('Stadion')
    await seedEvent('Stadion', { type: 'ladv' })
    await seedEvent('Stadion', { type: 'ladv_external' })

    expect(await names()).toEqual(['Arena', 'Stadion'])
  })
})

describe('suggestions', () => {
  it('offers places entered at least twice, the most used first', async () => {
    for (const location of ['Park', 'Park', 'Stadion', 'Stadion', 'Stadion', 'Einmalig', null, null, ' ', ' ']) await seedEvent(location)

    expect(await suggestions()).toEqual([{ name: 'Stadion', eventCount: 3 }, { name: 'Park', eventCount: 2 }])
  })

  it('counts spellings together and shows the most frequent one', async () => {
    for (const location of ['ÖSTLICHER PARK', 'Östlicher Park', 'Östlicher Park ']) await seedEvent(location)

    expect(await suggestions()).toEqual([{ name: 'Östlicher Park', eventCount: 3 }])
  })

  it('leaves out existing fixed locations, old events and events from LADV', async () => {
    await add('Stadion')
    for (let i = 0; i < 2; i++) {
      await seedEvent('stadion')
      await seedEvent('Alt', { date: '2025-06-09' })
      await seedEvent('Halle', { type: 'ladv' })
    }

    expect(await suggestions()).toEqual([])
  })
})

describe('creating', () => {
  it('needs only a name, trims everything and stores empty details as null', async () => {
    await add(' Stadion ', { address: '  ', mapsUrl: '' })
    await add('Park', { address: ' Weg 1 ', mapsUrl: ' https://maps.app.goo.gl/x ' })

    expect(await listFixedLocations(db, NOW)).toEqual([
      { id: expect.any(Number), name: 'Park', address: 'Weg 1', mapsUrl: 'https://maps.app.goo.gl/x' },
      { id: expect.any(Number), name: 'Stadion', address: null, mapsUrl: null },
    ])
  })

  it('rejects a taken name in any spelling, an empty name and a foreign link', async () => {
    await add('Östlicher Park')

    await expect(add(' ÖSTLICHER park')).rejects.toMatchObject({ code: 'location_name_taken' })
    await expect(add(' ')).rejects.toMatchObject({ code: 'location_name_required' })
    await expect(add('Neu', { mapsUrl: 'https://example.org/maps' })).rejects.toMatchObject({ code: 'invalid_maps_link' })
    expect(await names()).toEqual(['Östlicher Park'])
  })

  it('takes over a suggestion under another name and renames its events', async () => {
    const one = await seedEvent('Dominicus')
    const other = await seedEvent('dominicus ')
    const ladv = await seedEvent('Dominicus', { type: 'ladv' })

    await add('Dominicus Sportplatz', { fromName: 'Dominicus' })

    expect((await loadEvent(one)).location).toBe('Dominicus Sportplatz')
    expect((await loadEvent(other)).location).toBe('Dominicus Sportplatz')
    expect((await loadEvent(ladv)).location).toBe('Dominicus')
    expect(await suggestions()).toEqual([])
  })

  it('does not take events from a location that someone added in the meantime', async () => {
    const id = await seedEvent('Dominicus')
    await add('dominicus')

    await expect(add('Sportplatz', { fromName: 'Dominicus' })).rejects.toMatchObject({ code: 'suggestion_already_used' })
    expect((await loadEvent(id)).location).toBe('Dominicus')
    expect(await names()).toEqual(['dominicus'])
  })

  it('renames nothing when a suggestion keeps a name that is already taken', async () => {
    await add('Stadion')
    const id = await seedEvent('Dominicus')

    await expect(add('Stadion', { fromName: 'Dominicus' })).rejects.toMatchObject({ code: 'location_name_taken' })
    expect(await loadEvent(id)).toMatchObject({ location: 'Dominicus', updatedAt: CHANGED })
  })
})

describe('changing', () => {
  it('renames all manual events with the old name, past ones too, and nothing else', async () => {
    const { id } = await add('Örtchen')
    const upcoming = await seedEvent('ÖRTCHEN ')
    const past = await seedEvent('Örtchen', { type: 'competition', date: '2020-01-01' })
    const undated = await seedEvent('Örtchen', { type: 'social', date: null })
    const ladv = await seedEvent('Örtchen', { type: 'ladv' })
    const elsewhere = await seedEvent('Örtchen Süd')

    await updateFixedLocation(db, id, { name: 'Platz', address: null, mapsUrl: null })

    for (const renamed of [upcoming, past, undated]) {
      const event = await loadEvent(renamed)
      expect(event.location).toBe('Platz')
      expect(event.updatedAt.getTime()).toBeGreaterThan(CHANGED.getTime())
    }
    expect(await loadEvent(ladv)).toMatchObject({ location: 'Örtchen', updatedAt: CHANGED })
    expect(await loadEvent(elsewhere)).toMatchObject({ location: 'Örtchen Süd', updatedAt: CHANGED })
    expect(await names()).toEqual(['Platz'])
  })

  it('notifies nobody', async () => {
    const { id } = await add('Stadion')
    const eventId = await seedEvent('Stadion')
    const [user] = await db.insert(testDb.schema.users).values({ email: 'a@example.com', membershipStatus: 'active' }).returning()
    await db.insert(testDb.schema.registrations).values({ eventId, userId: user!.id, status: 'yes' })

    await updateFixedLocation(db, id, { name: 'Arena', address: null, mapsUrl: null })

    expect(await db.query.notificationJobs.findMany()).toEqual([])
  })

  it('can change only the spelling, events already spelled that way stay untouched', async () => {
    const { id } = await add('stadion')
    const old = await seedEvent('stadion')
    const same = await seedEvent('Stadion')

    await updateFixedLocation(db, id, { name: 'Stadion', address: null, mapsUrl: null })

    expect((await loadEvent(old)).location).toBe('Stadion')
    expect((await loadEvent(same)).updatedAt).toEqual(CHANGED)
  })

  it('leaves the events alone when only the details change', async () => {
    const { id } = await add('Stadion')
    const eventId = await seedEvent('stadion')

    await updateFixedLocation(db, id, { name: 'Stadion', address: 'Weg 1', mapsUrl: null })

    expect(await loadEvent(eventId)).toMatchObject({ location: 'stadion', updatedAt: CHANGED })
    expect(await listFixedLocations(db, NOW)).toMatchObject([{ address: 'Weg 1' }])
  })

  it('changes only what is given, so an outdated form does not undo a rename', async () => {
    const { id } = await add('Stadion', { mapsUrl: 'https://maps.app.goo.gl/x' })
    const eventId = await seedEvent('Stadion')
    await updateFixedLocation(db, id, { name: 'Arena' })

    await updateFixedLocation(db, id, { address: 'Weg 1' })

    expect(await listFixedLocations(db, NOW)).toMatchObject([{ name: 'Arena', address: 'Weg 1', mapsUrl: 'https://maps.app.goo.gl/x' }])
    expect((await loadEvent(eventId)).location).toBe('Arena')
  })

  it('rejects the name of another fixed location and changes nothing', async () => {
    const { id } = await add('Stadion')
    await add('Arena')
    const eventId = await seedEvent('Stadion')

    await expect(updateFixedLocation(db, id, { name: 'ARENA', address: null, mapsUrl: null }))
      .rejects.toMatchObject({ code: 'location_name_taken' })
    expect((await loadEvent(eventId)).location).toBe('Stadion')
  })

  it('reports an unknown location', async () => {
    await expect(updateFixedLocation(db, 99, { name: 'Neu', address: null, mapsUrl: null }))
      .rejects.toMatchObject({ code: 'location_not_found' })
    await expect(deleteFixedLocation(db, 99)).rejects.toMatchObject({ code: 'location_not_found' })
  })

  it('stays within the parameter limit of D1 with many spellings', async () => {
    const { id } = await add('stadion am großen see')
    const letters = 'stadion am großen see'
    for (let i = 0; i < 120; i++) {
      const spelling = [...letters].map((char, at) => (i + 1) >> (at % 7) & 1 ? char.toUpperCase().slice(0, 1) : char).join('')
      await seedEvent(spelling + ' '.repeat(i))
    }
    testDb.queries.length = 0

    await updateFixedLocation(db, id, { name: 'See', address: null, mapsUrl: null })

    expect(Math.max(...testDb.queries.map(query => query.params.length))).toBeLessThanOrEqual(D1_MAX_PARAMS)
  })
})

describe('deleting', () => {
  it('keeps the place of the events as text', async () => {
    const { id } = await add('Stadion')
    const eventId = await seedEvent('Stadion')

    await deleteFixedLocation(db, id)

    expect(await names()).toEqual([])
    expect(await loadEvent(eventId)).toMatchObject({ location: 'Stadion', updatedAt: CHANGED })
  })
})

describe('fixed location of an event', () => {
  it('is found by name for manual events, with one query for any number of events', async () => {
    await add('Östlicher Park', { address: 'Weg 1' })
    testDb.queries.length = 0
    const find = await loadFixedLocationLookup(db)

    expect(find({ type: 'training', location: ' ÖSTLICHER park' })).toMatchObject({ address: 'Weg 1' })
    expect(find({ type: 'competition', location: 'Östlicher Park' })).toMatchObject({ address: 'Weg 1' })
    expect(find({ type: 'ladv', location: 'Östlicher Park' })).toBeNull()
    expect(find({ type: 'training', location: 'Park' })).toBeNull()
    expect(find({ type: 'training', location: null })).toBeNull()
    expect(testDb.queries).toHaveLength(1)
  })
})
