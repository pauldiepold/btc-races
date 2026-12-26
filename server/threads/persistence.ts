import { and, asc, count, desc, eq, exists, gte, inArray, isNotNull, isNull, ne, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { accessColumns, type AccessSource } from '~~/server/members/roles'
import type { EventType } from '~~/shared/utils/registration/registration'

export type AppDb = typeof hubDb

export type ThreadRow = typeof schema.threads.$inferSelect
export type ThreadInsert = typeof schema.threads.$inferInsert

export type EventRow = typeof schema.events.$inferSelect

export type CommentRow = typeof schema.comments.$inferSelect
export type CommentInsert = typeof schema.comments.$inferInsert

export async function insertThread(db: AppDb, values: ThreadInsert): Promise<ThreadRow> {
  const [row] = await db.insert(schema.threads).values(values).returning()
  return row!
}

/**
 * Legt einen Event-Thread an, sofern das Event noch keinen hat. Bei Konflikt auf
 * dem UNIQUE `eventId` (paralleler Erst-Aufruf) wird nichts eingefügt und
 * `undefined` geliefert; der Aufrufer liest dann den bestehenden Thread.
 */
export async function insertEventThreadIfAbsent(
  db: AppDb,
  values: ThreadInsert,
): Promise<ThreadRow | undefined> {
  const [row] = await db
    .insert(schema.threads)
    .values(values)
    .onConflictDoNothing({ target: schema.threads.eventId })
    .returning()
  return row
}

/** Eine einzelne Thread-Row per ID, oder `undefined`. */
export function findThreadById(db: AppDb, id: number): Promise<ThreadRow | undefined> {
  return db.query.threads.findFirst({ where: eq(schema.threads.id, id) })
}

/** Den Event-Thread eines Events finden, oder `undefined`. */
export function findThreadByEventId(db: AppDb, eventId: number): Promise<ThreadRow | undefined> {
  return db.query.threads.findFirst({ where: eq(schema.threads.eventId, eventId) })
}

/** Eine einzelne Event-Row per ID, oder `undefined`. */
export function findEventById(db: AppDb, id: number): Promise<EventRow | undefined> {
  return db.query.events.findFirst({ where: eq(schema.events.id, id) })
}

/** IDs aller Events, die noch keinen Event-Thread besitzen. */
export async function findEventIdsWithoutThread(db: AppDb): Promise<number[]> {
  const rows = await db
    .select({ id: schema.events.id })
    .from(schema.events)
    .leftJoin(schema.threads, eq(schema.threads.eventId, schema.events.id))
    .where(isNull(schema.threads.eventId))
  return rows.map(r => r.id)
}

export async function insertComment(db: AppDb, values: CommentInsert): Promise<CommentRow> {
  const [row] = await db.insert(schema.comments).values(values).returning()
  return row!
}

/**
 * Kommentare eines Threads, älteste zuerst (Chat-Reihenfolge). `since` grenzt per
 * `updatedAt` ein („Row zuletzt berührt") — fängt damit neue *und* an Bestands-
 * kommentaren geänderte Rows (Edit/Soft-Delete/Pin/Unpin) in einem Delta ein.
 * Bewusst `gte` statt `gt`: Timestamps haben Sekunden-Auflösung (`unixepoch`);
 * bei `gt` würde eine zweite Änderung derselben Sekunde durchs Polling-Fenster
 * fallen. Den Randkommentar gibt es dadurch doppelt — `mergeComments` ersetzt per `id`.
 * Ist der Thread gelöscht, kommt nichts mehr.
 */
export function listCommentRows(db: AppDb, threadId: number, since?: Date): Promise<CommentRow[]> {
  const { threads, comments } = schema
  const liveThread = db.select({ id: threads.id }).from(threads).where(and(eq(threads.id, threadId), isNull(threads.deletedAt)))
  return db
    .select()
    .from(comments)
    .where(and(
      eq(comments.threadId, threadId),
      since ? gte(comments.updatedAt, since) : undefined,
      exists(liveThread),
    ))
    .orderBy(asc(comments.createdAt))
}

/** Spalten, aus denen `author.ts` Name, Avatar und Rolle ableitet. */
const authorColumns = {
  id: schema.users.id,
  firstName: schema.users.firstName,
  lastName: schema.users.lastName,
  ...accessColumns,
  // Nicht das Bild selbst: Es liegt als Base64 in der Spalte.
  hasAvatar: sql<boolean>`${schema.users.avatarSmall} is not null`.mapWith(Boolean),
}

export type AuthorRow = Pick<typeof schema.users.$inferSelect, 'id' | 'firstName' | 'lastName'> & AccessSource & { hasAvatar: boolean }

/** Ein Thread mit dem Mitglied, das ihn angelegt hat, oder `undefined`. */
export async function findThreadWithAuthor(db: AppDb, id: number): Promise<{ thread: ThreadRow, author: AuthorRow | null } | undefined> {
  const { threads, users } = schema
  const [row] = await db
    .select({ thread: threads, author: authorColumns })
    .from(threads)
    .leftJoin(users, eq(users.id, threads.createdBy))
    .where(eq(threads.id, id))
  return row
}

/** Alle, die in einem Thread kommentiert haben. */
export function listCommentAuthors(db: AppDb, threadId: number): Promise<AuthorRow[]> {
  const { comments, users } = schema
  const authorIds = db.select({ id: comments.userId }).from(comments).where(eq(comments.threadId, threadId))
  return db.select(authorColumns).from(users).where(inArray(users.id, authorIds))
}

export type ReactionRow = Pick<typeof schema.commentReactions.$inferSelect, 'commentId' | 'userId' | 'emoji'>

/**
 * Reaktionen auf die nicht gelöschten Kommentare eines Threads, in der Reihenfolge der Vergabe.
 * `since` wie bei `listCommentRows`. Nach den Kommentaren lesen: Was dazwischen dazukommt, ist
 * dann schon dabei statt zu fehlen.
 */
export function listReactionRows(
  db: AppDb,
  threadId: number,
  since?: Date,
): Promise<(ReactionRow & Pick<AuthorRow, 'firstName' | 'lastName'>)[]> {
  const { commentReactions: reactions, comments, users } = schema
  return db
    .select({
      commentId: reactions.commentId,
      userId: reactions.userId,
      emoji: reactions.emoji,
      firstName: users.firstName,
      lastName: users.lastName,
    })
    .from(reactions)
    .innerJoin(comments, eq(comments.id, reactions.commentId))
    .innerJoin(users, eq(users.id, reactions.userId))
    .where(and(
      eq(comments.threadId, threadId),
      isNull(comments.deletedAt),
      since ? gte(comments.updatedAt, since) : undefined,
    ))
    .orderBy(asc(reactions.id))
}

/** Hebt nur `updatedAt`, damit ein Kommentar im Polling-Delta ankommt. */
function touchComment(db: AppDb, commentId: number) {
  return db
    .update(schema.comments)
    .set({ updatedAt: new Date() })
    .where(eq(schema.comments.id, commentId))
}

/** Speichert eine Reaktion, falls es sie noch nicht gibt. In einem Batch mit `updatedAt`: Sonst bliebe sie für andere unsichtbar, wenn der zweite Schritt scheitert. */
export async function insertReaction(db: AppDb, reaction: ReactionRow): Promise<void> {
  await db.batch([
    db.insert(schema.commentReactions).values(reaction).onConflictDoNothing(),
    touchComment(db, reaction.commentId),
  ])
}

/** Löscht eine Reaktion, falls es sie gibt; Batch wie bei `insertReaction`. */
export async function deleteReaction(db: AppDb, { commentId, userId, emoji }: ReactionRow): Promise<void> {
  const { commentReactions: reactions } = schema
  await db.batch([
    db.delete(reactions).where(and(
      eq(reactions.commentId, commentId),
      eq(reactions.userId, userId),
      eq(reactions.emoji, emoji),
    )),
    touchComment(db, commentId),
  ])
}

/** Setzt `lastActivityAt` eines Threads. Die Liste leitet die letzte Aktivität beim Lesen ab und nutzt die Spalte nicht. */
export async function touchThreadActivity(db: AppDb, threadId: number, at: Date): Promise<void> {
  await db
    .update(schema.threads)
    .set({ lastActivityAt: at })
    .where(eq(schema.threads.id, threadId))
}

/** Setzt Titel und Body eines Threads und merkt sich den Zeitpunkt in `editedAt`. `lastActivityAt` bleibt unberührt. */
export async function updateThreadContent(
  db: AppDb,
  threadId: number,
  content: { title: string, body: string },
): Promise<void> {
  await db
    .update(schema.threads)
    .set({ title: content.title, body: content.body, editedAt: new Date() })
    .where(eq(schema.threads.id, threadId))
}

/** Setzt `deletedAt` (Soft-Delete) auf einem Thread. */
export async function softDeleteThread(db: AppDb, threadId: number, at: Date): Promise<void> {
  await db
    .update(schema.threads)
    .set({ deletedAt: at })
    .where(eq(schema.threads.id, threadId))
}

/** Eine einzelne Comment-Row per ID, oder `undefined`. */
export function findCommentById(db: AppDb, id: number): Promise<CommentRow | undefined> {
  return db.query.comments.findFirst({ where: eq(schema.comments.id, id) })
}

/**
 * Setzt den Body eines Kommentars. `editedAt` markiert den Body-Edit (speist das
 * „(bearbeitet)"-Label); `updatedAt` zieht Drizzle zusätzlich automatisch nach.
 */
export async function updateCommentBody(db: AppDb, commentId: number, body: string): Promise<void> {
  await db
    .update(schema.comments)
    .set({ body, editedAt: new Date() })
    .where(eq(schema.comments.id, commentId))
}

/** Setzt `deletedAt` (Soft-Delete / Tombstone) auf einem Kommentar. */
export async function softDeleteComment(db: AppDb, commentId: number, at: Date): Promise<void> {
  await db
    .update(schema.comments)
    .set({ deletedAt: at })
    .where(eq(schema.comments.id, commentId))
}

/**
 * Der angeheftete Kommentar eines Threads (höchstens einer gilt): der zuletzt
 * angeheftete, bei gleichem Zeitstempel der neuere. Bestandsdaten können mehrere
 * Rows mit `pinnedAt` haben. Gelöschte zählen nicht.
 */
export async function findPinnedCommentId(db: AppDb, threadId: number): Promise<number | null> {
  const [row] = await db
    .select({ id: schema.comments.id })
    .from(schema.comments)
    .where(and(
      eq(schema.comments.threadId, threadId),
      isNotNull(schema.comments.pinnedAt),
      isNull(schema.comments.deletedAt),
    ))
    .orderBy(desc(schema.comments.pinnedAt), desc(schema.comments.id))
    .limit(1)
  return row?.id ?? null
}

/**
 * Heftet `commentId` an und löst alle anderen des Threads, in einem Statement
 * (D1 kennt keine interaktiven Transaktionen). Alle berührten Rows bekommen ein
 * neues `updatedAt` (Drizzle `$onUpdateFn`), damit der Wechsel per Polling-Delta
 * in andere Tabs kommt. `editedAt` bleibt: Anheften ist kein Edit.
 */
export async function replacePinnedComment(
  db: AppDb,
  threadId: number,
  commentId: number,
  pin: { at: Date, by: number },
): Promise<void> {
  const { id, pinnedAt, pinnedBy } = schema.comments
  await db
    .update(schema.comments)
    .set({
      pinnedAt: sql`case when ${id} = ${commentId} then ${sql.param(pin.at, pinnedAt)} end`,
      pinnedBy: sql`case when ${id} = ${commentId} then ${sql.param(pin.by, pinnedBy)} end`,
    })
    .where(and(
      eq(schema.comments.threadId, threadId),
      or(eq(id, commentId), isNotNull(pinnedAt)),
    ))
}

/** Löst alle angehefteten Kommentare eines Threads, optional bis auf `keepId`. */
export async function clearPinnedComments(
  db: AppDb,
  threadId: number,
  keepId: number | null = null,
): Promise<void> {
  await db
    .update(schema.comments)
    .set({ pinnedAt: null, pinnedBy: null })
    .where(and(
      eq(schema.comments.threadId, threadId),
      isNotNull(schema.comments.pinnedAt),
      keepId === null ? undefined : ne(schema.comments.id, keepId),
    ))
}

/** Eine Listen-Row: Thread, Autor, neuester sichtbarer Kommentar und bei Event-Threads das Event. */
export type ThreadListRow = {
  thread: ThreadRow
  author: AuthorRow | null
  latestComment: { body: string, createdAt: Date, userId: number | null } | null
  latestCommentAuthor: { firstName: string | null, lastName: string | null } | null
  commentCount: number
  event: { id: number, name: string, type: EventType, date: string | null, endDate: string | null, location: string | null, cancelledAt: Date | null } | null
}

/**
 * Nicht gelöschte Threads, Letzte Aktivität (Glossar) zuerst: Beiträge und Event-Threads,
 * letztere nur mit sichtbaren Kommentaren.
 * Alles in einer Abfrage: D1 erlaubt höchstens 100 Parameter, eine Liste von Thread-IDs
 * nachzureichen bräche ab 100 Threads.
 */
export async function listThreadRows(db: AppDb): Promise<ThreadListRow[]> {
  const { threads, events, comments, users } = schema
  const latest = alias(comments, 'latest_comment')
  const latestAuthor = alias(users, 'latest_comment_author')

  const ofThread = and(eq(comments.threadId, threads.id), isNull(comments.deletedAt))
  const latestId = db
    .select({ id: comments.id })
    .from(comments)
    .where(ofThread)
    .orderBy(desc(comments.createdAt), desc(comments.id))
    .limit(1)
  const commentCount = db.select({ count: count() }).from(comments).where(ofThread)

  return db
    .select({
      thread: threads,
      author: authorColumns,
      latestComment: { body: latest.body, createdAt: latest.createdAt, userId: latest.userId },
      latestCommentAuthor: { firstName: latestAuthor.firstName, lastName: latestAuthor.lastName },
      commentCount: sql<number>`(${commentCount})`.mapWith(Number),
      event: {
        id: events.id,
        name: events.name,
        type: events.type,
        date: events.date,
        endDate: events.endDate,
        location: events.location,
        cancelledAt: events.cancelledAt,
      },
    })
    .from(threads)
    .leftJoin(users, eq(users.id, threads.createdBy))
    .leftJoin(latest, eq(latest.id, sql`(${latestId})`))
    .leftJoin(latestAuthor, eq(latestAuthor.id, latest.userId))
    .leftJoin(events, eq(events.id, threads.eventId))
    .where(and(
      isNull(threads.deletedAt),
      or(isNull(threads.eventId), isNotNull(latest.id)),
    ))
    .orderBy(desc(sql`coalesce(${latest.createdAt}, ${threads.createdAt})`), desc(threads.id))
}
