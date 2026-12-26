import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  createComment,
  deleteComment,
  editComment,
  setOverride,
  type AppDb,
  type ThreadActor,
} from '~~/server/threads'
import { getNotificationJob, listNotificationJobs } from '~~/server/notifications/job-overview'
import { processQueue, type OutgoingDelivery } from '~~/server/notifications/process'
import { getNotificationDefinition, type AnyNotificationDefinition } from '~~/server/notifications/registry'
import { createTestDb, D1_MAX_PARAMS, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

async function seedUser(suffix: string): Promise<number> {
  const [user] = await testDb.db.insert(testDb.schema.users).values({
    email: `${suffix}-${Math.random()}@example.com`,
    firstName: suffix,
    membershipStatus: 'active',
  }).returning()
  return user!.id
}

async function seedBeitrag(opts: { createdBy: number }): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: 'training',
    title: 'Über das Training',
    body: 'Body',
    lastActivityAt: new Date('2026-01-01'),
    createdBy: opts.createdBy,
  }).returning()
  return row!.id
}

async function seedEvent(opts: { createdBy: number }): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.events).values({
    type: 'training',
    name: 'Bahntraining',
    date: '2026-06-01',
    createdBy: opts.createdBy,
  }).returning()
  return row!.id
}

async function seedEventThread(eventId: number): Promise<number> {
  const [row] = await testDb.db.insert(testDb.schema.threads).values({
    roomSlug: 'training',
    eventId,
    lastActivityAt: new Date('2026-01-01'),
  }).returning()
  return row!.id
}

async function seedRegistration(opts: { eventId: number, userId: number, status: 'registered' | 'yes' | 'maybe' | 'no' | 'canceled' }): Promise<void> {
  await testDb.db.insert(testDb.schema.registrations).values({
    eventId: opts.eventId,
    userId: opts.userId,
    status: opts.status,
  })
}

function selfActor(userId: number): ThreadActor {
  return { roles: [], isSuperuser: false, userId }
}

async function newCommentJobRecipientIds(): Promise<number[]> {
  const jobs = await loadNotificationJobs(testDb)
  const job = [...jobs].reverse().find(j => j.type === 'thread_new_comment')
  if (!job) return []
  return job.payload._recipients.map(r => r.userId).sort((a, b) => a - b)
}

describe('createComment — notification trigger', () => {
  it('enqueues thread_new_comment for the thread author', async () => {
    const author = await seedUser('autor')
    const commenter = await seedUser('kommentator')
    const threadId = await seedBeitrag({ createdBy: author })

    await createComment({ threadId, body: 'Hallo' }, selfActor(commenter), { db })

    const jobs = await loadNotificationJobs(testDb)
    const job = jobs.find(j => j.type === 'thread_new_comment')
    expect(job).toBeDefined()
    expect(job!.actorUserId).toBe(commenter)
    expect(job!.payload._recipients.map(r => r.userId)).toEqual([author])
  })

  it('links to the comments page of the event for event threads', async () => {
    const participant = await seedUser('teilnehmer')
    const eventId = await seedEvent({ createdBy: participant })
    const threadId = await seedEventThread(eventId)
    await seedRegistration({ eventId, userId: participant, status: 'yes' })

    await createComment({ threadId, body: 'Hallo' }, selfActor(await seedUser('kommentator')), { db })

    const [job] = await loadNotificationJobs(testDb)
    expect(job!.payload.threadLink).toMatch(/^http:\/\/test\.local\/[a-z]{4,}\/kommentare$/)
  })

  it('links to the newest comments for posts', async () => {
    const author = await seedUser('autor')
    const threadId = await seedBeitrag({ createdBy: author })

    await createComment({ threadId, body: 'Hallo' }, selfActor(await seedUser('kommentator')), { db })

    const [job] = await loadNotificationJobs(testDb)
    expect(job!.payload.threadLink).toBe(`http://test.local/beitraege/${threadId}#neueste`)
  })

  it('calls a post without a title „Beitrag“', async () => {
    const author = await seedUser('autor')
    const [thread] = await testDb.db.insert(testDb.schema.threads).values({
      roomSlug: 'training',
      lastActivityAt: new Date('2026-01-01'),
      createdBy: author,
    }).returning()

    await createComment({ threadId: thread!.id, body: 'Hallo' }, selfActor(await seedUser('kommentator')), { db })

    const [job] = await loadNotificationJobs(testDb)
    expect(job!.payload.threadTitle).toBe('Beitrag')
  })

  it('does not notify the triggering author', async () => {
    const author = await seedUser('autor')
    const threadId = await seedBeitrag({ createdBy: author })

    await createComment({ threadId, body: 'Selbstgespräch' }, selfActor(author), { db })

    const jobs = await loadNotificationJobs(testDb)
    const newCommentJobs = jobs.filter(j => j.type === 'thread_new_comment')
    // Entweder kein Job, oder ein Job mit leerer Recipients-Liste — beides ist akzeptabel.
    const recipients = newCommentJobs.flatMap(j => j.payload._recipients.map(r => r.userId))
    expect(recipients).not.toContain(author)
  })

  it('does not enqueue when there are no recipients', async () => {
    const author = await seedUser('autor')
    const threadId = await seedBeitrag({ createdBy: author })

    await createComment({ threadId, body: 'Selbstgespräch' }, selfActor(author), { db })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs.filter(j => j.type === 'thread_new_comment')).toHaveLength(0)
  })

  it('includes previous commenters as recipients', async () => {
    const author = await seedUser('autor')
    const c1 = await seedUser('c1')
    const c2 = await seedUser('c2')
    const threadId = await seedBeitrag({ createdBy: author })

    await createComment({ threadId, body: 'erste antwort' }, selfActor(c1), { db })
    await createComment({ threadId, body: 'zweite antwort' }, selfActor(c2), { db })

    // letzter Trigger c2 → Empfänger sind author + c1.
    const recipients = await newCommentJobRecipientIds()
    expect(recipients).toEqual([author, c1].sort((a, b) => a - b))
  })

  it('subtracts muted users from the recipients', async () => {
    const author = await seedUser('autor')
    const muter = await seedUser('muter')
    const trigger = await seedUser('trigger')
    const threadId = await seedBeitrag({ createdBy: author })

    // muter wäre als bisheriger Kommentator Empfänger, schaltet aber stumm.
    await createComment({ threadId, body: 'erst' }, selfActor(muter), { db })
    await setOverride({ threadId, state: 'muted' }, selfActor(muter), { db })

    await createComment({ threadId, body: 'neuer kommentar' }, selfActor(trigger), { db })

    const recipients = await newCommentJobRecipientIds()
    expect(recipients).not.toContain(muter)
    expect(recipients).toContain(author)
  })

  it('adds following users that are not automatic recipients', async () => {
    const author = await seedUser('autor')
    const follower = await seedUser('follower')
    const trigger = await seedUser('trigger')
    const threadId = await seedBeitrag({ createdBy: author })

    await setOverride({ threadId, state: 'following' }, selfActor(follower), { db })
    await createComment({ threadId, body: 'neu' }, selfActor(trigger), { db })

    const recipients = await newCommentJobRecipientIds()
    expect(recipients).toContain(follower)
  })

  it('includes event participants with status registered/yes/maybe on event threads', async () => {
    const eventOwner = await seedUser('owner')
    const eventId = await seedEvent({ createdBy: eventOwner })
    const threadId = await seedEventThread(eventId)

    const reg = await seedUser('registered')
    const yes = await seedUser('yes')
    const maybe = await seedUser('maybe')
    const no = await seedUser('no')
    const canceled = await seedUser('canceled')
    await seedRegistration({ eventId, userId: reg, status: 'registered' })
    await seedRegistration({ eventId, userId: yes, status: 'yes' })
    await seedRegistration({ eventId, userId: maybe, status: 'maybe' })
    await seedRegistration({ eventId, userId: no, status: 'no' })
    await seedRegistration({ eventId, userId: canceled, status: 'canceled' })

    const trigger = await seedUser('trigger')
    await createComment({ threadId, body: 'Wann gehts los?' }, selfActor(trigger), { db })

    const recipients = await newCommentJobRecipientIds()
    expect(recipients).toContain(reg)
    expect(recipients).toContain(yes)
    expect(recipients).toContain(maybe)
    expect(recipients).not.toContain(no)
    expect(recipients).not.toContain(canceled)
  })

  it('enqueues one job with all recipients within the D1 parameter limit when there are more than 100', async () => {
    const trigger = await seedUser('trigger')
    const eventId = await seedEvent({ createdBy: trigger })
    const threadId = await seedEventThread(eventId)
    const participants = await testDb.db.insert(testDb.schema.users).values(
      Array.from({ length: 205 }, (_, i) => ({ email: `teilnehmer${i}@example.com`, membershipStatus: 'active' as const })),
    ).returning({ id: testDb.schema.users.id })
    await testDb.db.insert(testDb.schema.registrations).values(
      participants.map(({ id }) => ({ eventId, userId: id, status: 'yes' as const })),
    )
    testDb.queries.length = 0

    await createComment({ threadId, body: 'Wann gehts los?' }, selfActor(trigger), { db })

    const paramCounts = testDb.queries.map(q => q.params.length)
    expect(Math.max(...paramCounts)).toBeLessThanOrEqual(D1_MAX_PARAMS)
    expect(await loadNotificationJobs(testDb)).toHaveLength(1)
    expect(await newCommentJobRecipientIds()).toEqual(participants.map(p => p.id).sort((a, b) => a - b))
  })

  it('does not enqueue a notification when a comment is edited', async () => {
    const author = await seedUser('autor')
    const commenter = await seedUser('kommentator')
    const threadId = await seedBeitrag({ createdBy: author })

    const { id } = await createComment({ threadId, body: 'erst' }, selfActor(commenter), { db })

    const jobsBefore = await loadNotificationJobs(testDb)
    const newCommentBefore = jobsBefore.filter(j => j.type === 'thread_new_comment').length

    await editComment({ commentId: id, body: 'nachbearbeitet' }, selfActor(commenter), { db })

    const jobsAfter = await loadNotificationJobs(testDb)
    const newCommentAfter = jobsAfter.filter(j => j.type === 'thread_new_comment').length

    expect(newCommentAfter).toBe(newCommentBefore)
  })
})

describe('createComment — notification for a reply', () => {
  /** Robin antwortet auf den Kommentar von `quoted`; `author` hat den Beitrag geschrieben. */
  async function seedConversation() {
    const author = await seedUser('autor')
    const quoted = await seedUser('zitiert')
    const [robin] = await testDb.db.insert(testDb.schema.users).values({
      email: 'robin@example.com', firstName: 'Robin', lastName: 'Tester', membershipStatus: 'active',
    }).returning()
    const [thread] = await testDb.db.insert(testDb.schema.threads).values({
      roomSlug: 'training', title: 'Parklauf Nord', lastActivityAt: new Date('2026-01-01'), createdBy: author,
    }).returning()
    const threadId = thread!.id
    const { id: replyToId } = await createComment({ threadId, body: 'Wer kommt mit?' }, selfActor(quoted), { db })
    await testDb.db.delete(testDb.schema.notificationJobs)
    await testDb.db.insert(testDb.schema.pushSubscriptions).values([author, quoted, robin!.id].map(userId => ({
      userId, endpoint: `https://push.test/${userId}`, keysP256dh: 'p', keysAuth: 'a',
    })))
    await testDb.db.insert(testDb.schema.notificationPreferences).values([author, quoted, robin!.id].map(userId => ({
      userId, notificationType: 'thread_new_comment' as const, channel: 'email' as const, enabled: 1,
    })))
    return { author, quoted, robin: robin!.id, threadId, replyToId }
  }

  /** Läuft durch die Queue und sammelt, was jede Person liest. Es geht nichts raus. */
  async function deliver(opts: { now?: Date, failFor?: (d: OutgoingDelivery) => boolean } = {}) {
    const read: { userId: number, channel: string, title: string }[] = []
    await processQueue(db, {
      now: () => opts.now ?? new Date(),
      sendDelivery: async (d) => {
        if (opts.failFor?.(d)) throw new Error('provider down')
        const definition: AnyNotificationDefinition = getNotificationDefinition(d.type)
        const ctx = { actor: d.actor }
        const title = d.channel === 'email' ? definition.email.subject(d.payload, ctx) : definition.push(d.payload, ctx).title
        read.push({ userId: d.recipient.userId, channel: d.channel, title })
      },
    })
    return read.sort((a, b) => a.userId - b.userId || a.channel.localeCompare(b.channel))
  }

  const REPLY = 'Robin T. hat dir geantwortet: Parklauf Nord'
  const general = (userId: number) => [
    { userId, channel: 'email', title: 'Neuer Kommentar von Robin T.: Parklauf Nord' },
    { userId, channel: 'push', title: 'Robin T. in „Parklauf Nord"' },
  ]
  const reply = (userId: number) => [
    { userId, channel: 'email', title: REPLY },
    { userId, channel: 'push', title: REPLY },
  ]

  it('tells the quoted person about the reply, everyone else about a new comment', async () => {
    const { author, quoted, robin, threadId, replyToId } = await seedConversation()

    await createComment({ threadId, body: 'Ich!', replyToId }, selfActor(robin), { db })

    expect(await deliver()).toEqual([...general(author), ...reply(quoted)])
    expect(await deliver()).toEqual([])
  })

  it('retries only the failed message and keeps its wording', async () => {
    const { author, quoted, robin, threadId, replyToId } = await seedConversation()
    await createComment({ threadId, body: 'Ich!', replyToId }, selfActor(robin), { db })

    const first = await deliver({ failFor: d => d.recipient.userId === quoted && d.channel === 'push' })
    expect(first).toEqual([...general(author), { userId: quoted, channel: 'email', title: REPLY }])

    expect(await deliver({ now: new Date(Date.now() + 5 * 60_000) })).toEqual([{ userId: quoted, channel: 'push', title: REPLY }])
  })

  it('sends only the reply when the quoted person is the only recipient', async () => {
    const { author, robin, threadId } = await seedConversation()
    await testDb.db.delete(testDb.schema.comments)
    const { id } = await createComment({ threadId, body: 'Los?' }, selfActor(author), { db })

    await createComment({ threadId, body: 'Ja', replyToId: id }, selfActor(robin), { db })

    expect(await deliver()).toEqual(reply(author))
    expect(await loadNotificationJobs(testDb)).toHaveLength(1)
  })

  it('stays silent for a quoted person who muted the thread', async () => {
    const { author, quoted, robin, threadId, replyToId } = await seedConversation()
    await setOverride({ threadId, state: 'muted' }, selfActor(quoted), { db })

    await createComment({ threadId, body: 'Ich!', replyToId }, selfActor(robin), { db })

    expect(await deliver()).toEqual(general(author))
  })

  it('stays silent for a quoted person who switched comments off', async () => {
    const { author, quoted, robin, threadId, replyToId } = await seedConversation()
    await testDb.db.insert(testDb.schema.notificationPreferences).values([
      { userId: quoted, notificationType: 'thread_new_comment', channel: 'push', enabled: 0 },
      { userId: quoted, notificationType: 'thread_new_comment', channel: 'email', enabled: 0 },
    ]).onConflictDoUpdate({
      target: [
        testDb.schema.notificationPreferences.userId,
        testDb.schema.notificationPreferences.notificationType,
        testDb.schema.notificationPreferences.channel,
      ],
      set: { enabled: 0 },
    })

    await createComment({ threadId, body: 'Ich!', replyToId }, selfActor(robin), { db })

    expect(await deliver()).toEqual(general(author))
  })

  it('does not notify members who reply to themselves', async () => {
    const { author, quoted, threadId, replyToId } = await seedConversation()

    await createComment({ threadId, body: 'Niemand?', replyToId }, selfActor(quoted), { db })

    expect((await deliver()).map(({ userId }) => userId)).toEqual([author, author])
  })

  it('uses the general wording when the quoted comment is already deleted', async () => {
    const { author, quoted, robin, threadId, replyToId } = await seedConversation()
    await deleteComment({ commentId: replyToId }, selfActor(quoted), { db })

    await createComment({ threadId, body: 'Ich!', replyToId }, selfActor(robin), { db })

    expect(await deliver()).toEqual([...general(author), ...general(quoted)])
  })

  it('shows admins both jobs with their own recipients', async () => {
    const { author, quoted, robin, threadId, replyToId } = await seedConversation()
    await createComment({ threadId, body: 'Ich!', replyToId }, selfActor(robin), { db })
    await deliver()

    const { items } = await listNotificationJobs(db, { state: null, type: 'thread_new_comment', limit: 10 })
    expect(items).toMatchObject([
      { subject: 'Parklauf Nord', status: 'done', recipientCount: 1, deliveryCount: 2 },
      { subject: 'Parklauf Nord', status: 'done', recipientCount: 1, deliveryCount: 2 },
    ])
    const [replyJob, generalJob] = await Promise.all(items.map(({ id }) => getNotificationJob(db, id)))
    expect(replyJob!.deliveries.map(d => d.recipientId)).toEqual([quoted, quoted])
    expect(replyJob!.payload.isReply).toBe(true)
    expect(generalJob!.deliveries.map(d => d.recipientId)).toEqual([author, author])
    expect(generalJob!.payload).not.toHaveProperty('isReply')
  })
})
