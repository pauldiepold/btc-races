import { and, asc, desc, eq, exists, gte, inArray, isNull, or, sql } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import type { RoomSlug } from '~~/shared/types/threads'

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
 */
export function listCommentRows(db: AppDb, threadId: number, since?: Date): Promise<CommentRow[]> {
  return db.query.comments.findMany({
    where: since
      ? and(eq(schema.comments.threadId, threadId), gte(schema.comments.updatedAt, since))
      : eq(schema.comments.threadId, threadId),
    orderBy: asc(schema.comments.createdAt),
  })
}

/**
 * Kommentaranzahl je Thread für die gegebenen IDs, ohne gelöschte Kommentare
 * (Threads ohne Kommentare fehlen in der Map).
 */
export async function countCommentsByThread(
  db: AppDb,
  threadIds: number[],
): Promise<Map<number, number>> {
  if (threadIds.length === 0) return new Map()
  const rows = await db
    .select({
      threadId: schema.comments.threadId,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(schema.comments)
    .where(and(inArray(schema.comments.threadId, threadIds), isNull(schema.comments.deletedAt)))
    .groupBy(schema.comments.threadId)
  return new Map(rows.map(r => [r.threadId, r.count]))
}

/** Setzt den denormalisierten Sort-Key `lastActivityAt` eines Threads. */
export async function touchThreadActivity(db: AppDb, threadId: number, at: Date): Promise<void> {
  await db
    .update(schema.threads)
    .set({ lastActivityAt: at })
    .where(eq(schema.threads.id, threadId))
}

/** Setzt Titel und Body eines Threads. `lastActivityAt` bleibt unberührt. */
export async function updateThreadContent(
  db: AppDb,
  threadId: number,
  content: { title: string, body: string },
): Promise<void> {
  await db
    .update(schema.threads)
    .set({ title: content.title, body: content.body })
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
 * Setzt oder entfernt den Pin-Status eines Kommentars. `null` heftet ab.
 * Hebt `updatedAt` bewusst mit an (Drizzle `$onUpdateFn`), damit Pin/Unpin per
 * Polling-Delta in andere Tabs propagieren. Das „(bearbeitet)"-Label hängt an
 * `editedAt` und bleibt davon unberührt — Pinnen ist kein Edit.
 */
export async function setCommentPin(
  db: AppDb,
  commentId: number,
  pin: { at: Date, by: number } | null,
): Promise<void> {
  await db
    .update(schema.comments)
    .set({
      pinnedAt: pin?.at ?? null,
      pinnedBy: pin?.by ?? null,
    })
    .where(eq(schema.comments.id, commentId))
}

/** Anzahl aktuell angehefteter (nicht gelöschter) Kommentare eines Threads. */
export async function countPinnedComments(db: AppDb, threadId: number): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(schema.comments)
    .where(
      and(
        eq(schema.comments.threadId, threadId),
        isNull(schema.comments.deletedAt),
        sql`${schema.comments.pinnedAt} is not null`,
      ),
    )
  return row?.count ?? 0
}

/** Eine Listen-Row inkl. optionaler Event-Metadaten für Event-Threads. */
export type ThreadListRow = ThreadRow & {
  event: { id: number, name: string, date: string | null, location: string | null } | null
}

/**
 * Nicht gelöschte Threads, neueste Aktivität zuerst. Optional auf einen Raum
 * gefiltert. Liefert sowohl Beiträge als auch Event-Threads — bei Event-Threads
 * werden Name/Datum/Ort des Events mit zurückgegeben.
 */
export type ListThreadRowsOptions = {
  roomSlug?: RoomSlug
  limit?: number
  /** Schließt Event-Threads aus, die keinen (nicht gelöschten) Kommentar haben. */
  excludeEmptyEventThreads?: boolean
}

export async function listThreadRows(db: AppDb, options: ListThreadRowsOptions = {}): Promise<ThreadListRow[]> {
  const { roomSlug, limit, excludeEmptyEventThreads } = options
  const conditions = [isNull(schema.threads.deletedAt)]
  if (roomSlug) conditions.push(eq(schema.threads.roomSlug, roomSlug))
  if (excludeEmptyEventThreads) {
    conditions.push(or(
      isNull(schema.threads.eventId),
      exists(db
        .select({ one: sql`1` })
        .from(schema.comments)
        .where(and(eq(schema.comments.threadId, schema.threads.id), isNull(schema.comments.deletedAt)))),
    )!)
  }
  const query = db
    .select({
      thread: schema.threads,
      event: {
        id: schema.events.id,
        name: schema.events.name,
        date: schema.events.date,
        location: schema.events.location,
      },
    })
    .from(schema.threads)
    .leftJoin(schema.events, eq(schema.events.id, schema.threads.eventId))
    .where(and(...conditions))
    .orderBy(desc(schema.threads.lastActivityAt))
    .$dynamic()
  const rows = await (limit === undefined ? query : query.limit(limit))

  return rows.map(r => ({
    ...r.thread,
    event: r.event && r.event.id !== null ? r.event : null,
  }))
}
