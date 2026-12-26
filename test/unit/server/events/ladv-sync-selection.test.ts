import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AppDb, EventInsert } from '~~/server/events'
import { loadEventsForLadvSync } from '~~/server/events/persistence'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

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

let nextLadvId = 1

async function isSelected(values: Partial<EventInsert>): Promise<boolean> {
  const [event] = await testDb.db.insert(testDb.schema.events).values({
    type: 'ladv',
    name: 'Meisterschaften',
    ladvId: nextLadvId++,
    ...values,
  }).returning()
  return (await loadEventsForLadvSync(db, NOW)).some(({ id }) => id === event!.id)
}

describe('loadEventsForLadvSync', () => {
  it('selects events from today on, in Berlin time', async () => {
    expect(await isSelected({ date: '2026-06-10' })).toBe(true)
    expect(await isSelected({ date: '2026-07-01' })).toBe(true)
    expect(await isSelected({ date: '2026-06-09' })).toBe(false)
  })

  it('selects a running multi-day event up to its last day', async () => {
    expect(await isSelected({ date: '2026-06-08', endDate: '2026-06-10' })).toBe(true)
    expect(await isSelected({ date: '2026-06-07', endDate: '2026-06-09' })).toBe(false)
  })

  it('leaves out events that are not from LADV', async () => {
    expect(await isSelected({ type: 'competition', date: '2026-07-01', ladvId: null })).toBe(false)
  })
})
