import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listCommentsWithAuthors, type AppDb } from '~~/server/threads'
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

async function seedThread() {
  const [t] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: 'training', title: 'Titel', body: 'Body', lastActivityAt: new Date('2026-01-01'),
  }).returning()
  return t!
}

async function seedComment(threadId: number, userId: number | null, over: { body?: string, updatedAt?: Date, deletedAt?: Date | null } = {}) {
  const at = new Date('2026-01-02')
  const [c] = await testDb.db.insert(testDb.schema.comments).values({
    threadId, userId, body: over.body ?? 'Hallo', createdAt: at, updatedAt: over.updatedAt ?? at, deletedAt: over.deletedAt ?? null,
  }).returning()
  return c!
}

describe('listCommentsWithAuthors', () => {
  it('formats the author name as "Vorname N."', async () => {
    const t = await seedThread()
    const u = await seedUser(testDb, { firstName: 'Anna', lastName: 'Schmidt' })
    await seedComment(t.id, u)
    const [c] = await listCommentsWithAuthors({ threadId: t.id }, { db })
    expect(c!.authorName).toBe('Anna S.')
  })

  it('returns avatar url only when an avatar exists', async () => {
    const t = await seedThread()
    const withAvatar = await seedUser(testDb, { firstName: 'A', avatarSmall: 'base64' })
    const without = await seedUser(testDb, { firstName: 'B' })
    await seedComment(t.id, withAvatar)
    await seedComment(t.id, without)
    const list = await listCommentsWithAuthors({ threadId: t.id }, { db })
    const urls = list.map(c => c.authorAvatarUrl)
    expect(urls).toContain(`/api/avatar/${withAvatar}`)
    expect(urls).toContain(null)
  })

  it('labels authors with their roles', async () => {
    const t = await seedThread()
    const m = await seedUser(testDb)
    const a = await seedUser(testDb, { rolesOverride: ['coach', 'board'] })
    const s = await seedUser(testDb, { email: 'paul@diepold.de' })
    for (const u of [m, a, s]) await seedComment(t.id, u)
    const list = await listCommentsWithAuthors({ threadId: t.id }, { db })
    expect(list.map(c => c.authorRoleLabel)).toEqual([null, 'Vorstand · Coach', 'Admin'])
  })

  it('handles a missing author', async () => {
    const t = await seedThread()
    await seedComment(t.id, null)
    const [c] = await listCommentsWithAuthors({ threadId: t.id }, { db })
    expect(c).toMatchObject({ authorName: null, authorAvatarUrl: null, authorRoleLabel: null })
  })

  it('enriches the since delta', async () => {
    const t = await seedThread()
    const u = await seedUser(testDb, { firstName: 'Anna', lastName: 'Schmidt', rolesOverride: ['coach'] })
    await seedComment(t.id, u, { body: 'alt', updatedAt: new Date('2026-01-02') })
    await seedComment(t.id, u, { body: 'neu', updatedAt: new Date('2026-02-01') })
    const list = await listCommentsWithAuthors({ threadId: t.id, since: new Date('2026-01-15') }, { db })
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ body: 'neu', authorName: 'Anna S.', authorRoleLabel: 'Coach' })
  })

  it('keeps empty body for deleted comments', async () => {
    const t = await seedThread()
    const u = await seedUser(testDb, { firstName: 'Anna' })
    await seedComment(t.id, u, { body: 'geheim', deletedAt: new Date('2026-01-03') })
    const [c] = await listCommentsWithAuthors({ threadId: t.id }, { db })
    expect(c!.body).toBe('')
    expect(c!.authorName).toBe('Anna')
  })
})
