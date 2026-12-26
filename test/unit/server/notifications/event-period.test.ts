import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createFixedLocation } from '~~/server/locations'
import { buildEventPayload } from '~~/server/notifications/payload-helpers'
import { getNotificationDefinition, NOTIFICATION_TYPES, type AnyNotificationDefinition } from '~~/server/notifications/registry'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb

beforeEach(async () => {
  testDb = await createTestDb()
})

afterEach(() => testDb.cleanup())

const event = {
  id: 1,
  name: 'Trainingslager',
  type: 'ladv' as const,
  date: '2026-05-01',
  endDate: '2026-05-05' as string | null,
  location: null,
  registrationDeadline: '2026-04-20',
}

const actor = { userId: 2, name: 'Alex B.' }
const extras = { athleteName: 'Kim', action: 'registered', disciplines: [], wishDisciplines: [], ladvDisciplines: [], changes: [] }

/** Titel und Text der Push-Nachricht, wie er aus dem geprüften Payload entsteht. */
async function pushText(type: typeof NOTIFICATION_TYPES[number], endDate: string | null) {
  const definition: AnyNotificationDefinition = getNotificationDefinition(type)
  const payload = definition.payload.parse({ ...await buildEventPayload({ ...event, endDate }, 'http://test.local', testDb.db), ...extras })
  const { title, body } = definition.push!(payload, { actor })
  return `${title}\n${body}`
}

describe('event notifications', () => {
  it('name the period of a multi-day event and the day of any other', async () => {
    expect(await buildEventPayload(event, '', testDb.db)).toMatchObject({ eventDate: '1.–5. Mai 2026', eventStart: '2026-05-01', registrationDeadline: 'Mo, 20. Apr. 2026' })
    expect((await buildEventPayload({ ...event, endDate: null }, '', testDb.db)).eventDate).toBe('Fr, 1. Mai 2026')
  })

  // Beiträge und Kommentare gehören nicht zu einem Termin, die Wochenübersicht hat keinen Push. Bei
  // den täglichen LADV-Todos geht es um den Meldeschluss mehrerer Events.
  it.each(NOTIFICATION_TYPES.filter(type => !type.startsWith('thread_') && type !== 'weekly_overview' && type !== 'daily_ladv_todos'))('%s: the push names the period only for several days', async (type) => {
    const severalDays = await pushText(type, event.endDate)
    expect(severalDays).toContain('Trainingslager')
    expect(severalDays).toContain('1.–5. Mai 2026')
    const oneDay = await pushText(type, null)
    expect(oneDay).toContain('Trainingslager')
    expect(oneDay).not.toMatch(/\(|–/)
  })
})

describe('place in event notifications', () => {
  const payloadFor = (type: 'training' | 'ladv', location: string | null) =>
    buildEventPayload({ ...event, type, location }, '', testDb.db)

  it('brings address and link of the fixed location, also after validation', async () => {
    await createFixedLocation(testDb.db, { name: 'Stadion', address: 'Weg 1', mapsUrl: 'https://maps.app.goo.gl/x' })
    const payload = await payloadFor('training', 'stadion ')

    expect(getNotificationDefinition('new_training').payload.parse(payload))
      .toMatchObject({ eventLocation: 'stadion ', eventAddress: 'Weg 1', eventMapsUrl: 'https://maps.app.goo.gl/x' })
  })

  it('has only the name for any other place and for events from LADV', async () => {
    await createFixedLocation(testDb.db, { name: 'Stadion', address: 'Weg 1', mapsUrl: null })

    for (const payload of [await payloadFor('training', 'Park'), await payloadFor('ladv', 'Stadion')]) {
      expect(payload).toMatchObject({ eventAddress: undefined, eventMapsUrl: undefined })
    }
    expect((await payloadFor('ladv', 'Stadion')).eventLocation).toBe('Stadion')
  })
})
