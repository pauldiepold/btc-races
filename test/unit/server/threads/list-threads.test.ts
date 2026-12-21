import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { listThreads, type AppDb } from '~~/server/threads'
import type { RoomSlug } from '~~/shared/types/threads'
import { encodeEventId } from '~~/server/utils/sqids'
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

async function seedThread(opts: {
  roomSlug?: RoomSlug
  title?: string
  lastActivityAt: Date
  deletedAt?: Date | null
}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: opts.roomSlug ?? 'training',
    title: opts.title ?? 'Titel',
    body: 'Body',
    lastActivityAt: opts.lastActivityAt,
    deletedAt: opts.deletedAt ?? null,
  }).returning()
  return row.id
}

async function seedEvent(opts: {
  name?: string
  type?: 'training' | 'competition' | 'ladv' | 'ladv_external' | 'social'
  date?: string | null
  location?: string | null
} = {}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.events).values({
    name: opts.name ?? 'Test-Event',
    type: opts.type ?? 'training',
    date: opts.date ?? '2026-06-01',
    location: opts.location ?? null,
  }).returning()
  return row.id
}

async function seedEventThread(opts: {
  eventId: number
  roomSlug?: RoomSlug
  lastActivityAt: Date
}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: opts.roomSlug ?? 'training',
    title: null,
    body: null,
    eventId: opts.eventId,
    lastActivityAt: opts.lastActivityAt,
  }).returning()
  return row.id
}

async function seedComment(threadId: number): Promise<void> {
  await testDb.db.insert(testDb.schema.comments).values({ threadId, body: 'Kommentar' })
}

describe('listThreads', () => {
  it('returns threads ordered by last activity, newest first', async () => {
    await seedThread({ title: 'älter', lastActivityAt: new Date('2026-01-01') })
    await seedThread({ title: 'neuer', lastActivityAt: new Date('2026-05-01') })
    await seedThread({ title: 'mittel', lastActivityAt: new Date('2026-03-01') })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.title)).toEqual(['neuer', 'mittel', 'älter'])
  })

  it('filters to a single room when a room slug is given', async () => {
    await seedThread({ roomSlug: 'training', title: 'Training-Thread', lastActivityAt: new Date('2026-01-01') })
    await seedThread({ roomSlug: 'social', title: 'Social-Thread', lastActivityAt: new Date('2026-01-02') })

    const threads = await listThreads({ roomSlug: 'social' }, { db })

    expect(threads.map(t => t.title)).toEqual(['Social-Thread'])
  })

  it('returns threads from every room when no filter is given', async () => {
    await seedThread({ roomSlug: 'training', lastActivityAt: new Date('2026-01-01') })
    await seedThread({ roomSlug: 'races', lastActivityAt: new Date('2026-01-02') })

    const threads = await listThreads({}, { db })

    expect(threads).toHaveLength(2)
  })

  it('includes the comment count per thread', async () => {
    const rege = await seedThread({ title: 'rege', lastActivityAt: new Date('2026-02-01') })
    await seedThread({ title: 'still', lastActivityAt: new Date('2026-01-01') })
    await seedComment(rege)
    await seedComment(rege)

    const threads = await listThreads({}, { db })

    const counts = Object.fromEntries(threads.map(t => [t.title, t.commentCount]))
    expect(counts).toEqual({ rege: 2, still: 0 })
  })

  it('does not count soft-deleted comments', async () => {
    const threadId = await seedThread({ title: 'mit Tombstone', lastActivityAt: new Date('2026-02-01') })
    await seedComment(threadId)
    await testDb.db.insert(testDb.schema.comments).values({ threadId, body: 'weg', deletedAt: new Date() })

    const [thread] = await listThreads({}, { db })

    expect(thread?.commentCount).toBe(1)
  })

  it('includes event threads with their event data joined', async () => {
    const eventId = await seedEvent({
      name: 'BBM 5000m',
      type: 'competition',
      date: '2026-06-15',
      location: 'Mommsenstadion',
    })
    await seedEventThread({ eventId, roomSlug: 'races', lastActivityAt: new Date('2026-03-01') })

    const threads = await listThreads({}, { db })

    expect(threads).toHaveLength(1)
    // Event-Links laufen über die Sqid (`/:sqid`), nicht über die numerische ID.
    expect(threads[0]!.event).toEqual({
      id: encodeEventId(eventId),
      name: 'BBM 5000m',
      date: '2026-06-15',
      location: 'Mommsenstadion',
    })
  })

  it('sets event to null on regular post threads', async () => {
    await seedThread({ title: 'Beitrag', lastActivityAt: new Date('2026-01-01') })

    const threads = await listThreads({}, { db })

    expect(threads[0]!.event).toBeNull()
  })

  it('orders event threads and posts together by last activity', async () => {
    const eventId = await seedEvent({ name: 'Event A' })
    await seedThread({ title: 'älter', lastActivityAt: new Date('2026-01-01') })
    await seedEventThread({ eventId, lastActivityAt: new Date('2026-04-01') })
    await seedThread({ title: 'neuer', lastActivityAt: new Date('2026-02-01') })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.event?.name ?? t.title)).toEqual(['Event A', 'neuer', 'älter'])
  })

  it('filters event threads by room slug', async () => {
    const trainingEvent = await seedEvent({ type: 'training', name: 'Bahntraining' })
    const racesEvent = await seedEvent({ type: 'competition', name: 'BBM' })
    await seedEventThread({ eventId: trainingEvent, roomSlug: 'training', lastActivityAt: new Date('2026-01-01') })
    await seedEventThread({ eventId: racesEvent, roomSlug: 'races', lastActivityAt: new Date('2026-01-02') })

    const threads = await listThreads({ roomSlug: 'races' }, { db })

    expect(threads.map(t => t.event?.name)).toEqual(['BBM'])
  })

  it('excludes soft-deleted threads', async () => {
    await seedThread({ title: 'sichtbar', lastActivityAt: new Date('2026-01-01') })
    await seedThread({ title: 'gelöscht', lastActivityAt: new Date('2026-02-01'), deletedAt: new Date() })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.title)).toEqual(['sichtbar'])
  })

  describe('limit', () => {
    it('returns only the most recently active threads up to the limit', async () => {
      await seedThread({ title: 'a', lastActivityAt: new Date('2026-01-01') })
      await seedThread({ title: 'b', lastActivityAt: new Date('2026-04-01') })
      await seedThread({ title: 'c', lastActivityAt: new Date('2026-03-01') })
      await seedThread({ title: 'd', lastActivityAt: new Date('2026-02-01') })

      const threads = await listThreads({ limit: 2 }, { db })

      expect(threads.map(t => t.title)).toEqual(['b', 'c'])
    })

    it('returns everything when the limit exceeds the thread count', async () => {
      await seedThread({ title: 'a', lastActivityAt: new Date('2026-01-01') })

      const threads = await listThreads({ limit: 5 }, { db })

      expect(threads).toHaveLength(1)
    })
  })

  describe('excludeEmptyEventThreads', () => {
    it('drops event threads without comments', async () => {
      const eventId = await seedEvent({ name: 'Leeres Event' })
      await seedEventThread({ eventId, lastActivityAt: new Date('2026-04-01') })

      const threads = await listThreads({ excludeEmptyEventThreads: true }, { db })

      expect(threads).toEqual([])
    })

    it('keeps event threads that have comments', async () => {
      const eventId = await seedEvent({ name: 'Rege' })
      const threadId = await seedEventThread({ eventId, lastActivityAt: new Date('2026-04-01') })
      await seedComment(threadId)

      const threads = await listThreads({ excludeEmptyEventThreads: true }, { db })

      expect(threads.map(t => t.event?.name)).toEqual(['Rege'])
    })

    it('treats an event thread with only soft-deleted comments as empty', async () => {
      const eventId = await seedEvent({ name: 'Nur Tombstone' })
      const threadId = await seedEventThread({ eventId, lastActivityAt: new Date('2026-04-01') })
      await testDb.db.insert(testDb.schema.comments).values({ threadId, body: 'weg', deletedAt: new Date() })

      const threads = await listThreads({ excludeEmptyEventThreads: true }, { db })

      expect(threads).toEqual([])
    })

    it('keeps posts without comments', async () => {
      await seedThread({ title: 'Ohne Kommentar', lastActivityAt: new Date('2026-01-01') })

      const threads = await listThreads({ excludeEmptyEventThreads: true }, { db })

      expect(threads.map(t => t.title)).toEqual(['Ohne Kommentar'])
    })

    it('applies the limit after excluding empty event threads and keeps the activity order', async () => {
      const emptyEvent = await seedEvent({ name: 'Leer' })
      await seedEventThread({ eventId: emptyEvent, lastActivityAt: new Date('2026-05-01') })
      const activeEvent = await seedEvent({ name: 'Aktiv' })
      const activeThread = await seedEventThread({ eventId: activeEvent, lastActivityAt: new Date('2026-04-01') })
      await seedComment(activeThread)
      await seedThread({ title: 'Beitrag', lastActivityAt: new Date('2026-03-01') })
      await seedThread({ title: 'Alt', lastActivityAt: new Date('2026-01-01') })

      const threads = await listThreads({ excludeEmptyEventThreads: true, limit: 2 }, { db })

      expect(threads.map(t => t.event?.name ?? t.title)).toEqual(['Aktiv', 'Beitrag'])
    })
  })

  it('leaves the result unchanged without options', async () => {
    const eventId = await seedEvent({ name: 'Leeres Event' })
    await seedEventThread({ eventId, lastActivityAt: new Date('2026-04-01') })
    await seedThread({ title: 'Beitrag', lastActivityAt: new Date('2026-03-01') })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.event?.name ?? t.title)).toEqual(['Leeres Event', 'Beitrag'])
  })
})
