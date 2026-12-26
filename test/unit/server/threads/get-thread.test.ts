import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { ClubRole } from '~~/shared/utils/permissions'
import { getThread, type AppDb } from '~~/server/threads'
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

async function seedThread(over: { createdBy?: number, eventId?: number, deletedAt?: Date } = {}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: 'training',
    title: over.eventId ? null : 'Schuhempfehlung?',
    body: over.eventId ? null : 'Welche **Spikes**?',
    lastActivityAt: new Date('2026-05-01'),
    ...over,
  }).returning()
  return row!.id
}

async function seedUser(over: { firstName?: string, lastName?: string, email?: string, rolesOverride?: ClubRole[], avatarSmall?: string } = {}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.users).values({
    email: `user-${Math.random()}@example.com`,
    membershipStatus: 'active',
    ...over,
  }).returning()
  return row!.id
}

describe('getThread', () => {
  it('loads a thread by id', async () => {
    const id = await seedThread()

    const thread = await getThread({ threadId: id }, { db })

    expect(thread).toMatchObject({
      id,
      roomSlug: 'training',
      title: 'Schuhempfehlung?',
      body: 'Welche **Spikes**?',
    })
  })

  it('throws thread_not_found for an unknown id', async () => {
    await expect(
      getThread({ threadId: 9999 }, { db }),
    ).rejects.toMatchObject({ code: 'thread_not_found' })
  })

  it('names the author with display name and avatar', async () => {
    const createdBy = await seedUser({ firstName: 'Robin', lastName: 'Test', avatarSmall: 'base64' })
    const threadId = await seedThread({ createdBy })

    const { author } = await getThread({ threadId }, { db })

    expect(author).toEqual({ name: 'Robin T.', avatarUrl: `/api/avatar/${createdBy}`, roleLabel: null })
  })

  it.each([
    [{ rolesOverride: ['coach' as const] }, 'Coach'],
    [{ email: 'paul@diepold.de' }, 'Admin'],
  ])('labels an author with %o as %s', async (member, roleLabel) => {
    const threadId = await seedThread({ createdBy: await seedUser({ firstName: 'Kim', ...member }) })

    expect((await getThread({ threadId }, { db })).author).toEqual({ name: 'Kim', avatarUrl: null, roleLabel })
  })

  it('has no author when the member no longer exists', async () => {
    const threadId = await seedThread()

    expect((await getThread({ threadId }, { db })).author).toBeNull()
  })

  it('does not name the creator of an event as author', async () => {
    const createdBy = await seedUser({ firstName: 'Robin' })
    const [event] = await testDb.db.insert(testDb.schema.events).values({ type: 'training', name: 'Bahntraining', createdBy }).returning()
    const threadId = await seedThread({ createdBy, eventId: event!.id })

    expect((await getThread({ threadId }, { db })).author).toBeNull()
  })

  it('returns a deleted post without title and text', async () => {
    const threadId = await seedThread({ deletedAt: new Date('2026-05-02') })

    const thread = await getThread({ threadId }, { db })

    expect(thread).toMatchObject({ id: threadId, title: null, body: null })
    expect(thread.deletedAt).not.toBeNull()
  })
})
