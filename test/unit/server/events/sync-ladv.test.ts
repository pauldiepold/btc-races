import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runSyncLadvEvents, syncEventFromLadv, withEventErrorMapping, type AppDb, type LadvSource } from '~~/server/events'
import { loadEventById } from '~~/server/events/persistence'
import { LadvNotFoundError } from '~~/server/external-apis/ladv/ladv.service'
import { normalizeLadvData } from '~~/shared/utils/ladv/ladv'
import type { LadvAusschreibung } from '~~/shared/types/ladv'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  vi.restoreAllMocks()
  await testDb.cleanup()
})

function ausschreibung(id: number, overrides: Partial<LadvAusschreibung> = {}): LadvAusschreibung {
  return {
    id,
    name: `Sportfest ${id}`,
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
    url: `https://ladv.de/ausschreibung/detail/${id}/x.htm`,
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

/** Event auf dem Stand seiner Ausschreibung. */
async function seedLadvEvent(ladvId: number) {
  const raw = ausschreibung(ladvId)
  const [event] = await testDb.db.insert(testDb.schema.events).values({
    type: 'ladv',
    name: raw.name,
    date: '2099-06-03',
    startTime: '18:00',
    location: 'Berlin · Stadion Lichterfelde',
    registrationDeadline: '2099-05-26',
    raceType: 'track',
    ladvId,
    ladvData: raw,
  }).returning()
  return event!
}

/** LADV mit genau diesen Ausschreibungen. Ein `Error` steht für einen Abruf, der so scheitert. */
function ladvWith(...entries: Array<[ladvId: number, answer: LadvAusschreibung | Error]>): LadvSource {
  const answers = new Map(entries)
  return {
    async fetchAusschreibung(ladvId) {
      const answer = answers.get(ladvId) ?? new LadvNotFoundError(ladvId)
      if (answer instanceof Error) throw answer
      return normalizeLadvData(answer)
    },
  }
}

const SECRET_ERROR = new Error('[GET] "https://ladv.de/api/geheimer-schluessel/ausDetail": 500')

describe('runSyncLadvEvents', () => {
  it('goes on with the other events after an error', async () => {
    const first = await seedLadvEvent(1)
    const missing = await seedLadvEvent(2)
    const failing = await seedLadvEvent(3)
    const last = await seedLadvEvent(4)

    const { stats } = await runSyncLadvEvents(db, ladvWith(
      [1, ausschreibung(1, { name: 'Neu 1' })],
      [3, SECRET_ERROR],
      [4, ausschreibung(4, { name: 'Neu 4' })],
    ))

    expect(stats).toMatchObject({ synced: 2, updated: 2, cancelled: 0, errors: 2 })
    expect((await loadEventById(db, first.id))?.name).toBe('Neu 1')
    expect((await loadEventById(db, missing.id))?.name).toBe('Sportfest 2')
    expect((await loadEventById(db, failing.id))?.name).toBe('Sportfest 3')
    expect((await loadEventById(db, last.id))?.name).toBe('Neu 4')
  })

  it('counts unchanged, changed and cancelled events', async () => {
    for (const ladvId of [1, 2, 3]) await seedLadvEvent(ladvId)

    const { stats } = await runSyncLadvEvents(db, ladvWith(
      [1, ausschreibung(1)],
      [2, ausschreibung(2, { name: 'Neu 2' })],
      [3, ausschreibung(3, { abgesagt: true })],
    ))

    expect(stats).toMatchObject({ synced: 3, updated: 2, cancelled: 1, errors: 0 })
  })

  it('counts nothing when there is no event to sync', async () => {
    const { stats } = await runSyncLadvEvents(db, ladvWith())
    expect(stats).toMatchObject({ synced: 0, updated: 0, cancelled: 0, errors: 0 })
  })
})

describe('syncEventFromLadv', () => {
  it('applies the Ausschreibung to the event', async () => {
    const event = await seedLadvEvent(1)

    const result = await syncEventFromLadv(event, ladvWith([1, ausschreibung(1, { name: 'Neu' })]), { db })

    expect(result).toEqual({ id: event.id, ladvDataChanged: true, cancelled: false })
    expect((await loadEventById(db, event.id))?.name).toBe('Neu')
  })

  it('reports an Ausschreibung that LADV does not know', async () => {
    const event = await seedLadvEvent(1)

    await expect(syncEventFromLadv(event, ladvWith(), { db })).rejects.toMatchObject({
      code: 'ladv_not_found',
      message: 'Diese Ausschreibung gibt es in LADV nicht.',
    })
  })

  it('reports any other failure as unreachable, without the message from LADV', async () => {
    const event = await seedLadvEvent(1)

    await expect(syncEventFromLadv(event, ladvWith([1, SECRET_ERROR]), { db })).rejects.toMatchObject({
      code: 'ladv_unreachable',
      message: 'LADV ist gerade nicht erreichbar.',
    })
  })
})

describe('withEventErrorMapping', () => {
  it.each([
    [new LadvNotFoundError(1), 404, 'Diese Ausschreibung gibt es in LADV nicht.'],
    [SECRET_ERROR, 502, 'LADV ist gerade nicht erreichbar.'],
  ])('answers a failed fetch without leaking the API key (%#)', async (failure, statusCode, statusMessage) => {
    vi.stubGlobal('createError', (input: object) => input)
    const event = await seedLadvEvent(1)

    const response = await withEventErrorMapping(() => syncEventFromLadv(event, ladvWith([1, failure]), { db }))
      .catch((err: unknown) => err)

    expect(response).toEqual({ statusCode, statusMessage, data: undefined })
  })
})
