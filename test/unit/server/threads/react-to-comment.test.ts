import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  addReaction,
  deleteComment,
  getThread,
  listCommentsWithAuthors,
  listThreads,
  removeReaction,
  type AppDb,
  type ThreadActor,
} from '~~/server/threads'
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

const PAST = new Date('2026-01-02T10:00:00Z')

async function seedMember(firstName: string, lastName: string): Promise<ThreadActor> {
  const [user] = await testDb.db.insert(testDb.schema.users).values({
    email: `${firstName}@example.com`, membershipStatus: 'active', firstName, lastName,
  }).returning()
  return { roles: [], isSuperuser: false, userId: user!.id }
}

async function seedThread(deletedAt: Date | null = null): Promise<number> {
  const [thread] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: 'training', title: 'Titel', body: 'Body', lastActivityAt: PAST, deletedAt,
  }).returning()
  return thread!.id
}

async function seedComment(threadId: number, author: ThreadActor, over: { deletedAt?: Date } = {}): Promise<number> {
  const [comment] = await testDb.db.insert(testDb.schema.comments).values({
    threadId, userId: author.userId, body: 'Ich bringe Kuchen mit.', createdAt: PAST, updatedAt: PAST, ...over,
  }).returning()
  return comment!.id
}

/** Ein Beitrag mit einem Kommentar von Noa, dazu Robin. */
async function setup() {
  const noa = await seedMember('Noa', 'Winter')
  const robin = await seedMember('Robin', 'Tal')
  const threadId = await seedThread()
  const commentId = await seedComment(threadId, noa)
  return { noa, robin, threadId, commentId }
}

/** Reaktionen eines Kommentars als „Emoji: Namen“. */
async function reactionsOf(threadId: number, commentId: number, since?: Date): Promise<string[] | undefined> {
  const comments = await listCommentsWithAuthors({ threadId, since }, { db })
  return comments.find(c => c.id === commentId)
    ?.reactions.map(r => `${r.emoji}: ${r.members.map(m => m.name).join(', ')}`)
}

describe('addReaction', () => {
  it('shows on the comment who reacted with what', async () => {
    const { robin, threadId, commentId } = await setup()

    await addReaction({ commentId, emoji: '👍' }, robin, { db })

    const [comment] = await listCommentsWithAuthors({ threadId }, { db })
    expect(comment!.reactions).toEqual([{ emoji: '👍', members: [{ userId: robin.userId, name: 'Robin T.' }] }])
  })

  it('allows several different emojis, also on your own comment', async () => {
    const { noa, threadId, commentId } = await setup()

    await addReaction({ commentId, emoji: '👍' }, noa, { db })
    await addReaction({ commentId, emoji: '🎉' }, noa, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual(['👍: Noa W.', '🎉: Noa W.'])
  })

  it('counts the same emoji of one person only once', async () => {
    const { robin, threadId, commentId } = await setup()

    await addReaction({ commentId, emoji: '👍' }, robin, { db })
    await addReaction({ commentId, emoji: '👍' }, robin, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual(['👍: Robin T.'])
  })

  it('orders emojis and members by when they were first added', async () => {
    const { noa, robin, threadId, commentId } = await setup()

    await addReaction({ commentId, emoji: '🎉' }, robin, { db })
    await addReaction({ commentId, emoji: '👍' }, robin, { db })
    await addReaction({ commentId, emoji: '👍' }, noa, { db })
    await addReaction({ commentId, emoji: '🎉' }, noa, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual(['🎉: Robin T., Noa W.', '👍: Robin T., Noa W.'])
  })

  it('treats both spellings of the heart as one', async () => {
    const { noa, robin, threadId, commentId } = await setup()

    await addReaction({ commentId, emoji: '\u2764\uFE0F' }, noa, { db })
    await addReaction({ commentId, emoji: '\u2764' }, robin, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual(['\u2764\uFE0F: Noa W., Robin T.'])
  })

  it('accepts every offered emoji and normalises its spelling', async () => {
    const { noa, robin, threadId, commentId } = await setup()

    await addReaction({ commentId, emoji: '🥕' }, noa, { db })
    await addReaction({ commentId, emoji: '🏃\u200D♀\uFE0F' }, noa, { db })
    await addReaction({ commentId, emoji: '🏃\u200D♀' }, robin, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual(['🥕: Noa W.', '🏃\u200D♀\uFE0F: Noa W., Robin T.'])
  })

  // Zuletzt: Hautfarbe, Emoji 15.1 und 16.0. Die Auswahl bietet sie nicht an.
  it.each(['', 'a', '1', '👍👍', '<b>', '👍🏽', '🐦\u200D🔥', '🫩'])('rejects unknown characters: "%s"', async (emoji) => {
    const { robin, threadId, commentId } = await setup()

    await expect(addReaction({ commentId, emoji }, robin, { db })).rejects.toMatchObject({ code: 'emoji_not_allowed' })
    expect(await reactionsOf(threadId, commentId)).toEqual([])
  })
})

describe('removeReaction', () => {
  it('removes only your own reaction with this emoji', async () => {
    const { noa, robin, threadId, commentId } = await setup()
    await addReaction({ commentId, emoji: '👍' }, robin, { db })
    await addReaction({ commentId, emoji: '👍' }, noa, { db })
    await addReaction({ commentId, emoji: '🎉' }, robin, { db })

    await removeReaction({ commentId, emoji: '👍' }, robin, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual(['👍: Noa W.', '🎉: Robin T.'])
  })

  it('does no harm when repeated', async () => {
    const { robin, threadId, commentId } = await setup()
    await addReaction({ commentId, emoji: '👍' }, robin, { db })

    await removeReaction({ commentId, emoji: '👍' }, robin, { db })
    await removeReaction({ commentId, emoji: '👍' }, robin, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual([])
  })
})

describe.each([['addReaction', addReaction], ['removeReaction', removeReaction]] as const)('%s: limits', (_name, change) => {
  it('is refused on a deleted comment', async () => {
    const { noa, robin, threadId } = await setup()
    const commentId = await seedComment(threadId, noa, { deletedAt: PAST })

    await expect(change({ commentId, emoji: '👍' }, robin, { db })).rejects.toMatchObject({ code: 'comment_deleted' })
  })

  it('is refused in a deleted thread', async () => {
    const { noa, robin } = await setup()
    const commentId = await seedComment(await seedThread(PAST), noa)

    await expect(change({ commentId, emoji: '👍' }, robin, { db })).rejects.toMatchObject({ code: 'thread_deleted' })
  })

  it('reports an unknown comment', async () => {
    const { robin } = await setup()

    await expect(change({ commentId: 9999, emoji: '👍' }, robin, { db })).rejects.toMatchObject({ code: 'comment_not_found' })
  })
})

describe('reactions in the thread', () => {
  const SINCE = new Date('2026-01-03')

  async function rewindUpdatedAt() {
    await testDb.db.update(testDb.schema.comments).set({ updatedAt: PAST })
  }

  it('arrive with the polling delta, unaffected comments do not', async () => {
    const { noa, robin, threadId, commentId } = await setup()
    await seedComment(threadId, noa)

    await addReaction({ commentId, emoji: '👍' }, robin, { db })

    const delta = await listCommentsWithAuthors({ threadId, since: SINCE }, { db })
    expect(delta.map(c => c.id)).toEqual([commentId])
    expect(await reactionsOf(threadId, commentId, SINCE)).toEqual(['👍: Robin T.'])
  })

  it('also report the removal of the last one in the delta', async () => {
    const { robin, threadId, commentId } = await setup()
    await addReaction({ commentId, emoji: '👍' }, robin, { db })
    await rewindUpdatedAt()

    await removeReaction({ commentId, emoji: '👍' }, robin, { db })

    expect(await reactionsOf(threadId, commentId, SINCE)).toEqual([])
  })

  it('disappear with the deleted comment', async () => {
    const { noa, robin, threadId, commentId } = await setup()
    await addReaction({ commentId, emoji: '👍' }, robin, { db })

    await deleteComment({ commentId }, noa, { db })

    expect(await reactionsOf(threadId, commentId)).toEqual([])
  })

  it('leave last activity, edited marker and comment count untouched', async () => {
    const { robin, threadId, commentId } = await setup()
    const before = await listThreads({ db })

    await addReaction({ commentId, emoji: '👍' }, robin, { db })
    await addReaction({ commentId, emoji: '🎉' }, robin, { db })
    await removeReaction({ commentId, emoji: '👍' }, robin, { db })

    expect(await listThreads({ db })).toEqual(before)
    expect((await getThread({ threadId }, { db })).lastActivityAt).toEqual(PAST)
    const [comment] = await listCommentsWithAuthors({ threadId }, { db })
    expect(comment!.editedAt).toBeNull()
  })

  it('notify nobody', async () => {
    const { robin, commentId } = await setup()

    await addReaction({ commentId, emoji: '👍' }, robin, { db })

    expect(await testDb.db.select().from(testDb.schema.notificationJobs)).toEqual([])
  })

  it('stay within the D1 parameter limit with many comments', async () => {
    const { noa, robin, threadId } = await setup()
    for (let i = 0; i < D1_MAX_PARAMS; i++) {
      await addReaction({ commentId: await seedComment(threadId, noa), emoji: '👍' }, robin, { db })
    }
    testDb.queries.length = 0

    const comments = await listCommentsWithAuthors({ threadId }, { db })

    expect(comments.filter(c => c.reactions.length)).toHaveLength(D1_MAX_PARAMS)
    expect(Math.max(...testDb.queries.map(q => q.params.length))).toBeLessThanOrEqual(D1_MAX_PARAMS)
  })
})
