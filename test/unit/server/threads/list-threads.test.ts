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

/** Die gespeicherte Spalte zählt in der Liste nicht mehr und darf sie nicht beeinflussen. */
const STORED_ACTIVITY = new Date('2030-01-01')

async function seedUser(opts: { firstName?: string | null, lastName?: string | null, avatarSmall?: string } = {}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.users).values({
    email: `user-${Math.random()}@example.com`,
    firstName: opts.firstName === undefined ? 'Robin' : opts.firstName,
    lastName: opts.lastName === undefined ? 'Tal' : opts.lastName,
    avatarSmall: opts.avatarSmall,
  }).returning()
  return row!.id
}

async function seedThread(opts: {
  roomSlug?: RoomSlug
  title?: string
  createdAt?: Date
  createdBy?: number
  deletedAt?: Date | null
} = {}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: opts.roomSlug ?? 'training',
    title: opts.title ?? 'Titel',
    body: 'Body',
    createdAt: opts.createdAt ?? new Date('2026-01-01'),
    createdBy: opts.createdBy,
    lastActivityAt: STORED_ACTIVITY,
    deletedAt: opts.deletedAt ?? null,
  }).returning()
  return row!.id
}

async function seedEvent(opts: {
  name?: string
  type?: 'training' | 'competition' | 'ladv' | 'ladv_external' | 'social'
  date?: string | null
  location?: string | null
  cancelledAt?: Date
} = {}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.events).values({
    name: opts.name ?? 'Test-Event',
    type: opts.type ?? 'training',
    date: opts.date ?? '2026-06-01',
    location: opts.location ?? null,
    cancelledAt: opts.cancelledAt,
  }).returning()
  return row!.id
}

async function seedEventThread(opts: { eventId: number, roomSlug?: RoomSlug, createdBy?: number }): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: opts.roomSlug ?? 'training',
    title: null,
    body: null,
    eventId: opts.eventId,
    createdAt: new Date('2026-01-01'),
    createdBy: opts.createdBy,
    lastActivityAt: STORED_ACTIVITY,
  }).returning()
  return row!.id
}

async function seedComment(threadId: number, opts: {
  body?: string
  userId?: number
  createdAt?: Date
  deletedAt?: Date
} = {}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.comments).values({
    threadId,
    body: opts.body ?? 'Kommentar',
    userId: opts.userId,
    createdAt: opts.createdAt ?? new Date('2026-01-02'),
    deletedAt: opts.deletedAt,
  }).returning()
  return row!.id
}

describe('listThreads', () => {
  it('orders posts without comments by creation, newest first', async () => {
    await seedThread({ title: 'älter', createdAt: new Date('2026-01-01') })
    await seedThread({ title: 'neuer', createdAt: new Date('2026-05-01') })
    await seedThread({ title: 'mittel', createdAt: new Date('2026-03-01') })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.title)).toEqual(['neuer', 'mittel', 'älter'])
  })

  it('filters to a single room when a room slug is given', async () => {
    await seedThread({ roomSlug: 'training', title: 'Training-Thread', createdAt: new Date('2026-01-01') })
    await seedThread({ roomSlug: 'social', title: 'Social-Thread', createdAt: new Date('2026-01-02') })

    const threads = await listThreads({ roomSlug: 'social' }, { db })

    expect(threads.map(t => t.title)).toEqual(['Social-Thread'])
  })

  it('returns threads from every room when no filter is given', async () => {
    await seedThread({ roomSlug: 'training', createdAt: new Date('2026-01-01') })
    await seedThread({ roomSlug: 'races', createdAt: new Date('2026-01-02') })

    const threads = await listThreads({}, { db })

    expect(threads).toHaveLength(2)
  })

  it('includes the comment count per thread', async () => {
    const rege = await seedThread({ title: 'rege', createdAt: new Date('2026-02-01') })
    await seedThread({ title: 'still', createdAt: new Date('2026-01-01') })
    await seedComment(rege)
    await seedComment(rege)

    const threads = await listThreads({}, { db })

    const counts = Object.fromEntries(threads.map(t => [t.title, t.commentCount]))
    expect(counts).toEqual({ rege: 2, still: 0 })
  })

  it('does not count soft-deleted comments', async () => {
    const threadId = await seedThread({ title: 'mit Tombstone', createdAt: new Date('2026-02-01') })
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
    await seedComment(await seedEventThread({ eventId, roomSlug: 'races' }), { createdAt: new Date('2026-03-01') })

    const threads = await listThreads({}, { db })

    expect(threads).toHaveLength(1)
    // Event-Links laufen über die Sqid (`/:sqid`), nicht über die numerische ID.
    expect(threads[0]!.event).toEqual({
      id: encodeEventId(eventId),
      name: 'BBM 5000m',
      date: '2026-06-15',
      location: 'Mommsenstadion',
      cancelled: false,
    })
  })

  it('sets event to null on regular post threads', async () => {
    await seedThread({ title: 'Beitrag', createdAt: new Date('2026-01-01') })

    const threads = await listThreads({}, { db })

    expect(threads[0]!.event).toBeNull()
  })

  it('orders event threads and posts together by last activity', async () => {
    const eventId = await seedEvent({ name: 'Event A' })
    await seedThread({ title: 'älter', createdAt: new Date('2026-01-01') })
    await seedComment(await seedEventThread({ eventId }), { createdAt: new Date('2026-04-01') })
    await seedThread({ title: 'neuer', createdAt: new Date('2026-02-01') })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.event?.name ?? t.title)).toEqual(['Event A', 'neuer', 'älter'])
  })

  it('filters event threads by room slug', async () => {
    const trainingEvent = await seedEvent({ type: 'training', name: 'Bahntraining' })
    const racesEvent = await seedEvent({ type: 'competition', name: 'BBM' })
    await seedComment(await seedEventThread({ eventId: trainingEvent, roomSlug: 'training' }), { createdAt: new Date('2026-01-01') })
    await seedComment(await seedEventThread({ eventId: racesEvent, roomSlug: 'races' }), { createdAt: new Date('2026-01-02') })

    const threads = await listThreads({ roomSlug: 'races' }, { db })

    expect(threads.map(t => t.event?.name)).toEqual(['BBM'])
  })

  it('excludes soft-deleted threads', async () => {
    await seedThread({ title: 'sichtbar', createdAt: new Date('2026-01-01') })
    await seedThread({ title: 'gelöscht', createdAt: new Date('2026-02-01'), deletedAt: new Date() })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.title)).toEqual(['sichtbar'])
  })

  it('takes the last activity from the newest comment', async () => {
    const old = await seedThread({ title: 'alt, aber rege', createdAt: new Date('2026-01-01') })
    await seedThread({ title: 'neu', createdAt: new Date('2026-02-01') })
    await seedComment(old, { createdAt: new Date('2026-03-01') })
    await seedComment(old, { createdAt: new Date('2026-01-15') })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => [t.title, t.lastActivityAt])).toEqual([
      ['alt, aber rege', new Date('2026-03-01')],
      ['neu', new Date('2026-02-01')],
    ])
  })

  it('falls back to the comment before when the newest one is deleted', async () => {
    const thread = await seedThread({ title: 'rutscht zurück', createdAt: new Date('2026-01-01') })
    await seedThread({ title: 'anderer', createdAt: new Date('2026-02-01') })
    await seedComment(thread, { body: 'bleibt', createdAt: new Date('2026-01-10') })
    await seedComment(thread, { body: 'weg', createdAt: new Date('2026-03-01'), deletedAt: new Date('2026-03-02') })

    const threads = await listThreads({}, { db })

    expect(threads.map(t => t.title)).toEqual(['anderer', 'rutscht zurück'])
    expect(threads[1]).toMatchObject({
      lastActivityAt: new Date('2026-01-10'),
      latestComment: { body: 'bleibt' },
    })
  })

  it('returns the newest comment with its author', async () => {
    const userId = await seedUser({ firstName: 'Sascha', lastName: 'Berg' })
    const thread = await seedThread()
    await seedComment(thread, { body: 'erster', createdAt: new Date('2026-01-02') })
    await seedComment(thread, { body: 'zweiter', userId, createdAt: new Date('2026-01-03') })

    const [item] = await listThreads({}, { db })

    expect(item!.latestComment).toEqual({
      body: 'zweiter',
      createdAt: new Date('2026-01-03'),
      userId,
      authorFirstName: 'Sascha',
    })
  })

  it('takes the later of two comments written in the same second', async () => {
    const thread = await seedThread()
    await seedComment(thread, { body: 'erster' })
    await seedComment(thread, { body: 'zweiter' })

    expect((await listThreads({}, { db }))[0]!.latestComment?.body).toBe('zweiter')
  })

  it('keeps the comment of a member who no longer exists, without a name', async () => {
    await seedComment(await seedThread())

    expect((await listThreads({}, { db }))[0]!.latestComment).toMatchObject({ userId: null, authorFirstName: null })
  })

  it('has no newest comment on a post without comments', async () => {
    await seedThread()

    expect((await listThreads({}, { db }))[0]!.latestComment).toBeNull()
  })

  it('returns the author of a post with display name and avatar', async () => {
    const createdBy = await seedUser({ firstName: 'Kim', lastName: 'Moor', avatarSmall: 'base64' })
    await seedThread({ createdBy })

    expect((await listThreads({}, { db }))[0]!.author).toEqual({ name: 'Kim M.', avatarUrl: `/api/avatar/${createdBy}` })
  })

  it('has no avatar url for an author without a picture', async () => {
    await seedThread({ createdBy: await seedUser() })

    expect((await listThreads({}, { db }))[0]!.author).toEqual({ name: 'Robin T.', avatarUrl: null })
  })

  it('has no author when the member no longer exists', async () => {
    await seedThread()

    expect((await listThreads({}, { db }))[0]!.author).toBeNull()
  })

  it('does not name the creator of an event as author', async () => {
    const createdBy = await seedUser()
    await seedComment(await seedEventThread({ eventId: await seedEvent(), createdBy }))

    expect((await listThreads({}, { db }))[0]!.author).toBeNull()
  })

  it('marks cancelled events', async () => {
    await seedComment(await seedEventThread({ eventId: await seedEvent({ cancelledAt: new Date('2026-01-05') }) }))

    expect((await listThreads({}, { db }))[0]!.event?.cancelled).toBe(true)
  })

  it('leaves out event threads without a visible comment', async () => {
    await seedEventThread({ eventId: await seedEvent({ name: 'leer' }) })
    const onlyDeleted = await seedEventThread({ eventId: await seedEvent({ name: 'nur gelöschte' }) })
    await seedComment(onlyDeleted, { deletedAt: new Date('2026-01-03') })
    await seedComment(await seedEventThread({ eventId: await seedEvent({ name: 'rege' }) }))

    expect((await listThreads({}, { db })).map(t => t.event?.name)).toEqual(['rege'])
  })

  it('returns more than 100 threads, each with its own author, count and newest comment', async () => {
    for (let i = 0; i < 101; i++) {
      const createdBy = await seedUser({ firstName: `Mitglied${i}`, lastName: null })
      const thread = await seedThread({ title: `${i}`, createdBy })
      await seedComment(thread, { body: `Kommentar ${i}` })
    }

    const threads = await listThreads({}, { db })

    expect(threads).toHaveLength(101)
    for (const thread of threads) {
      expect(thread).toMatchObject({
        author: { name: `Mitglied${thread.title}` },
        commentCount: 1,
        latestComment: { body: `Kommentar ${thread.title}` },
      })
    }
  })
})
