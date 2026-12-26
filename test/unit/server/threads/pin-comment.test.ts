import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import { deleteComment, listComments, pinComment, unpinComment, type AppDb, type ThreadActor } from '~~/server/threads'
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

async function seedUser(role: 'member' | 'admin' = 'member'): Promise<number> {
  const [user] = await testDb.db.insert(testDb.schema.users).values({
    email: `user-${Math.random()}@example.com`,
    membershipStatus: 'active',
    role,
  }).returning()
  return user!.id
}

const PAST_ACTIVITY = new Date('2026-01-01')

async function seedThread(createdBy: number | null = null): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: 'training',
    title: 'Titel',
    body: 'Body',
    lastActivityAt: PAST_ACTIVITY,
    createdBy,
  }).returning()
  return row!.id
}

async function seedComment(opts: {
  threadId: number
  userId: number | null
  body?: string
  pinnedAt?: Date | null
  pinnedBy?: number | null
  deletedAt?: Date | null
}): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.comments).values({
    threadId: opts.threadId,
    userId: opts.userId,
    body: opts.body ?? 'Inhalt',
    pinnedAt: opts.pinnedAt ?? null,
    pinnedBy: opts.pinnedBy ?? null,
    deletedAt: opts.deletedAt ?? null,
  }).returning()
  return row!.id
}

function selfActor(userId: number): ThreadActor {
  return { roles: [], isSuperuser: false, userId }
}

function adminActor(userId: number): ThreadActor {
  return { roles: ['board'], isSuperuser: false, userId }
}

async function loadComment(id: number) {
  return testDb.db.query.comments.findFirst({
    where: eq(testDb.schema.comments.id, id),
  })
}

async function loadThread(id: number) {
  return testDb.db.query.threads.findFirst({
    where: eq(testDb.schema.threads.id, id),
  })
}

/** Die Kommentare, die im Thread-Modul als angeheftet gelten. */
async function pinnedIds(threadId: number): Promise<number[]> {
  const comments = await listComments({ threadId }, { db })
  return comments.filter(c => c.pinnedAt !== null).map(c => c.id)
}

describe('pinComment', () => {
  it('pins a comment — sets pinnedAt to now and pinnedBy to the actor', async () => {
    const admin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const commentId = await seedComment({ threadId, userId: author })
    const before = Date.now()

    await pinComment({ commentId }, adminActor(admin), { db })

    const comment = await loadComment(commentId)
    expect(comment!.pinnedAt).toBeInstanceOf(Date)
    expect(comment!.pinnedAt!.getTime()).toBeGreaterThanOrEqual(before - 1000)
    expect(comment!.pinnedBy).toBe(admin)
  })

  it('bumps updatedAt when pinning (sync cursor) but leaves editedAt null — pinning is not an edit', async () => {
    const admin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const commentId = await seedComment({ threadId, userId: author })

    // Kommentar in die Vergangenheit setzen, damit der updatedAt-Bump
    // (Drizzle $onUpdateFn) zuverlässig sichtbar ist.
    const past = new Date('2026-01-01T00:00:00Z')
    await testDb.db
      .update(testDb.schema.comments)
      .set({ createdAt: past, updatedAt: past })
      .where(eq(testDb.schema.comments.id, commentId))

    await pinComment({ commentId }, adminActor(admin), { db })

    const comment = await loadComment(commentId)
    expect(comment!.updatedAt.getTime()).toBeGreaterThan(past.getTime())
    expect(comment!.editedAt).toBeNull()
  })

  it('bumps updatedAt when unpinning but leaves editedAt null', async () => {
    const admin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const commentId = await seedComment({ threadId, userId: author, pinnedAt: new Date() })

    const past = new Date('2026-01-01T00:00:00Z')
    await testDb.db
      .update(testDb.schema.comments)
      .set({ createdAt: past, updatedAt: past })
      .where(eq(testDb.schema.comments.id, commentId))

    await unpinComment({ commentId }, adminActor(admin), { db })

    const comment = await loadComment(commentId)
    expect(comment!.updatedAt.getTime()).toBeGreaterThan(past.getTime())
    expect(comment!.editedAt).toBeNull()
  })

  it('lets the thread author pin a foreign comment in their own thread', async () => {
    const author = await seedUser()
    const stranger = await seedUser()
    const threadId = await seedThread(author)
    const commentId = await seedComment({ threadId, userId: stranger })

    await pinComment({ commentId }, selfActor(author), { db })

    expect((await loadComment(commentId))!.pinnedAt).toBeInstanceOf(Date)
  })

  it('forbids a non-author non-admin from pinning', async () => {
    const author = await seedUser()
    const stranger = await seedUser()
    const threadId = await seedThread(author)
    const commentId = await seedComment({ threadId, userId: author })

    await expect(
      pinComment({ commentId }, selfActor(stranger), { db }),
    ).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('refuses to pin a soft-deleted comment', async () => {
    const admin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const commentId = await seedComment({
      threadId,
      userId: author,
      deletedAt: new Date(),
    })

    await expect(
      pinComment({ commentId }, adminActor(admin), { db }),
    ).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('replaces the previously pinned comment of the thread', async () => {
    const admin = await seedUser('admin')
    const threadId = await seedThread()
    const first = await seedComment({ threadId, userId: admin })
    const second = await seedComment({ threadId, userId: admin })

    await pinComment({ commentId: first }, adminActor(admin), { db })
    await pinComment({ commentId: second }, adminActor(admin), { db })

    expect(await pinnedIds(threadId)).toEqual([second])
    expect((await loadComment(first))!.pinnedAt).toBeNull()
    expect((await loadComment(first))!.pinnedBy).toBeNull()
  })

  it('leaves the pinned comment of another thread alone', async () => {
    const admin = await seedUser('admin')
    const otherThread = await seedThread()
    const other = await seedComment({ threadId: otherThread, userId: admin, pinnedAt: new Date() })
    const threadId = await seedThread()
    const candidate = await seedComment({ threadId, userId: admin })

    await pinComment({ commentId: candidate }, adminActor(admin), { db })

    expect(await pinnedIds(otherThread)).toEqual([other])
    expect(await pinnedIds(threadId)).toEqual([candidate])
  })

  it('delivers both affected comments in the polling delta', async () => {
    const admin = await seedUser('admin')
    const threadId = await seedThread()
    const first = await seedComment({ threadId, userId: admin, pinnedAt: PAST_ACTIVITY })
    const second = await seedComment({ threadId, userId: admin })
    await seedComment({ threadId, userId: admin, body: 'unbeteiligt' })
    await testDb.db.update(testDb.schema.comments)
      .set({ createdAt: PAST_ACTIVITY, updatedAt: PAST_ACTIVITY })
    const since = new Date('2026-01-02')

    await pinComment({ commentId: second }, adminActor(admin), { db })

    const delta = await listComments({ threadId, since }, { db })
    expect(delta.map(c => [c.id, c.pinnedAt !== null])).toEqual([[first, false], [second, true]])
  })

  it('is a no-op when the comment is already pinned (does not overwrite pinnedAt/pinnedBy)', async () => {
    const admin = await seedUser('admin')
    const otherAdmin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const originalAt = new Date('2026-02-01T12:00:00Z')
    const commentId = await seedComment({
      threadId,
      userId: author,
      pinnedAt: originalAt,
      pinnedBy: admin,
    })

    await pinComment({ commentId }, adminActor(otherAdmin), { db })

    const comment = await loadComment(commentId)
    expect(comment!.pinnedAt!.getTime()).toBe(originalAt.getTime())
    expect(comment!.pinnedBy).toBe(admin)
  })

  it('does not touch the threads lastActivityAt', async () => {
    const admin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const commentId = await seedComment({ threadId, userId: author })

    await pinComment({ commentId }, adminActor(admin), { db })

    expect((await loadThread(threadId))!.lastActivityAt.getTime()).toBe(PAST_ACTIVITY.getTime())
  })

  it('throws comment_not_found for an unknown id', async () => {
    const admin = await seedUser('admin')

    await expect(
      pinComment({ commentId: 9999 }, adminActor(admin), { db }),
    ).rejects.toMatchObject({ code: 'comment_not_found' })
  })
})

describe('unpinComment', () => {
  it('clears pinnedAt and pinnedBy', async () => {
    const admin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const commentId = await seedComment({
      threadId,
      userId: author,
      pinnedAt: new Date('2026-02-01'),
      pinnedBy: admin,
    })

    await unpinComment({ commentId }, adminActor(admin), { db })

    const comment = await loadComment(commentId)
    expect(comment!.pinnedAt).toBeNull()
    expect(comment!.pinnedBy).toBeNull()
  })

  it('lets the thread author unpin', async () => {
    const author = await seedUser()
    const otherAdmin = await seedUser('admin')
    const threadId = await seedThread(author)
    const commentId = await seedComment({
      threadId,
      userId: author,
      pinnedAt: new Date(),
      pinnedBy: otherAdmin,
    })

    await unpinComment({ commentId }, selfActor(author), { db })

    expect((await loadComment(commentId))!.pinnedAt).toBeNull()
  })

  it('forbids a non-author non-admin from unpinning', async () => {
    const author = await seedUser()
    const stranger = await seedUser()
    const admin = await seedUser('admin')
    const threadId = await seedThread(author)
    const commentId = await seedComment({
      threadId,
      userId: author,
      pinnedAt: new Date(),
      pinnedBy: admin,
    })

    await expect(
      unpinComment({ commentId }, selfActor(stranger), { db }),
    ).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('is a no-op when the comment is not pinned', async () => {
    const admin = await seedUser('admin')
    const author = await seedUser()
    const threadId = await seedThread()
    const commentId = await seedComment({ threadId, userId: author })

    await unpinComment({ commentId }, adminActor(admin), { db })

    const comment = await loadComment(commentId)
    expect(comment!.pinnedAt).toBeNull()
  })

  it('throws comment_not_found for an unknown id', async () => {
    const admin = await seedUser('admin')

    await expect(
      unpinComment({ commentId: 9999 }, adminActor(admin), { db }),
    ).rejects.toMatchObject({ code: 'comment_not_found' })
  })
})

describe('pinning in a soft-deleted thread', () => {
  async function softDeleteThread(threadId: number) {
    await testDb.db.update(testDb.schema.threads)
      .set({ deletedAt: new Date() })
      .where(eq(testDb.schema.threads.id, threadId))
  }

  it('refuses to pin a comment once its thread is deleted', async () => {
    const admin = await seedUser('admin')
    const threadId = await seedThread()
    const commentId = await seedComment({ threadId, userId: admin })
    await softDeleteThread(threadId)

    await expect(
      pinComment({ commentId }, adminActor(admin), { db }),
    ).rejects.toMatchObject({ code: 'thread_deleted' })
    expect((await loadComment(commentId))?.pinnedAt).toBeNull()
  })

  it('refuses to unpin a comment once its thread is deleted', async () => {
    const admin = await seedUser('admin')
    const threadId = await seedThread()
    const commentId = await seedComment({ threadId, userId: admin, pinnedAt: new Date(), pinnedBy: admin })
    await softDeleteThread(threadId)

    await expect(
      unpinComment({ commentId }, adminActor(admin), { db }),
    ).rejects.toMatchObject({ code: 'thread_deleted' })
    expect((await loadComment(commentId))?.pinnedAt).not.toBeNull()
  })
})

describe('legacy threads with several pinned comments', () => {
  async function seedLegacy() {
    const admin = await seedUser('admin')
    const threadId = await seedThread()
    const older = await seedComment({ threadId, userId: admin, pinnedAt: new Date('2026-02-01'), pinnedBy: admin })
    const newer = await seedComment({ threadId, userId: admin, pinnedAt: new Date('2026-03-01'), pinnedBy: admin })
    return { admin, threadId, older, newer }
  }

  /** Rohstand der Rows: was auch ohne Lese-Regel noch ein `pinnedAt` trägt. */
  async function storedPins(ids: number[]): Promise<number[]> {
    const rows = await Promise.all(ids.map(loadComment))
    return rows.filter(c => c!.pinnedAt !== null).map(c => c!.id)
  }

  it('only the most recently pinned one counts', async () => {
    const { threadId, newer } = await seedLegacy()

    expect(await pinnedIds(threadId)).toEqual([newer])
  })

  it('the newer comment wins when both were pinned at the same time', async () => {
    const admin = await seedUser('admin')
    const threadId = await seedThread()
    const at = new Date('2026-02-01')
    await seedComment({ threadId, userId: admin, pinnedAt: at })
    const second = await seedComment({ threadId, userId: admin, pinnedAt: at })

    expect(await pinnedIds(threadId)).toEqual([second])
  })

  it('only the most recently pinned one counts in the polling delta', async () => {
    const { threadId, older } = await seedLegacy()
    await testDb.db.update(testDb.schema.comments).set({ updatedAt: PAST_ACTIVITY })
    await testDb.db.update(testDb.schema.comments)
      .set({ updatedAt: new Date('2026-04-01') })
      .where(eq(testDb.schema.comments.id, older))

    const delta = await listComments({ threadId, since: new Date('2026-03-15') }, { db })

    expect(delta.map(c => [c.id, c.pinnedAt, c.pinnedBy])).toEqual([[older, null, null]])
  })

  it('deleting the pinned comment does not bring back an older one', async () => {
    const { admin, threadId, newer } = await seedLegacy()

    await deleteComment({ commentId: newer }, adminActor(admin), { db })

    const comments = await listComments({ threadId }, { db })
    expect(comments.filter(c => c.pinnedAt !== null && c.deletedAt === null)).toEqual([])
  })

  it('a pinned comment that was already deleted does not displace a visible one', async () => {
    const { admin, threadId, newer } = await seedLegacy()
    await seedComment({ threadId, userId: admin, pinnedAt: new Date('2026-04-01'), deletedAt: new Date('2026-04-02') })

    expect(await pinnedIds(threadId)).toEqual([newer])
  })

  it('pinning a comment that no longer counts clears all others', async () => {
    const { admin, threadId, older, newer } = await seedLegacy()

    await pinComment({ commentId: older }, adminActor(admin), { db })

    expect(await pinnedIds(threadId)).toEqual([older])
    expect(await storedPins([older, newer])).toEqual([older])
  })

  it('pinning the current one again clears the others', async () => {
    const { admin, older, newer } = await seedLegacy()

    await pinComment({ commentId: newer }, adminActor(admin), { db })

    expect(await storedPins([older, newer])).toEqual([newer])
    expect((await loadComment(newer))!.pinnedAt).toEqual(new Date('2026-03-01'))
  })

  it('unpinning clears all, so no older one comes back', async () => {
    const { admin, threadId, older, newer } = await seedLegacy()

    await unpinComment({ commentId: newer }, adminActor(admin), { db })

    expect(await pinnedIds(threadId)).toEqual([])
    expect(await storedPins([older, newer])).toEqual([])
  })

  it('unpinning a comment that no longer counts keeps the current one', async () => {
    const { admin, threadId, older, newer } = await seedLegacy()

    await unpinComment({ commentId: older }, adminActor(admin), { db })

    expect(await pinnedIds(threadId)).toEqual([newer])
    expect(await storedPins([older, newer])).toEqual([newer])
  })

  it('clears nothing when the actor lacks permission', async () => {
    const { older, newer } = await seedLegacy()
    const stranger = await seedUser()

    await expect(pinComment({ commentId: newer }, selfActor(stranger), { db }))
      .rejects.toMatchObject({ code: 'forbidden' })
    expect(await storedPins([older, newer])).toEqual([older, newer])
  })
})
