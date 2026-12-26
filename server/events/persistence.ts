import { and, eq, gte, isNotNull, sql } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { berlinDay } from '~~/shared/utils/event/deadlines'

export type AppDb = typeof hubDb

export type EventRow = typeof schema.events.$inferSelect
export type EventInsert = typeof schema.events.$inferInsert

/** Letzter Tag eines Events, beim eintägigen der einzige. Danach ist es vergangen, wie in `isEventPast`. */
export const lastDayColumn = sql<string | null>`coalesce(${schema.events.endDate}, ${schema.events.date})`

export function loadEventById(db: AppDb, id: number): Promise<EventRow | undefined> {
  return db.query.events.findFirst({ where: eq(schema.events.id, id) })
}

export function findByLadvId(db: AppDb, ladvId: number): Promise<EventRow | undefined> {
  return db.query.events.findFirst({ where: eq(schema.events.ladvId, ladvId) })
}

/** Events, die der LADV-Sync erfasst: alle aus LADV, die noch nicht vergangen sind. */
export function loadEventsForLadvSync(db: AppDb, now: Date = new Date()) {
  return db.query.events.findMany({
    where: and(isNotNull(schema.events.ladvId), gte(lastDayColumn, berlinDay(now))),
  })
}

export async function insertEvent(db: AppDb, values: EventInsert): Promise<EventRow> {
  const [row] = await db.insert(schema.events).values(values).returning()
  return row!
}

/** Wie `insertEvent`. `null`, wenn es zu dieser LADV-Ausschreibung schon ein Event gibt, auch eines aus demselben Moment. */
export async function insertLadvEvent(db: AppDb, values: EventInsert & { ladvId: number }): Promise<EventRow | null> {
  const [row] = await db.insert(schema.events).values(values)
    .onConflictDoNothing({ target: schema.events.ladvId })
    .returning()
  return row ?? null
}

export async function updateEvent(
  db: AppDb,
  id: number,
  patch: Partial<EventInsert>,
): Promise<void> {
  await db.update(schema.events).set(patch).where(eq(schema.events.id, id))
}

/** `false`, wenn das Event nicht (mehr) abgesagt ist: Sonst bliebe an einem gerade reaktivierten ein Grund hängen. */
export async function updateCancelReason(db: AppDb, id: number, cancelReason: string | null, now: Date): Promise<boolean> {
  const rows = await db.update(schema.events).set({ cancelReason, updatedAt: now })
    .where(and(eq(schema.events.id, id), isNotNull(schema.events.cancelledAt)))
    .returning({ id: schema.events.id })
  return rows.length > 0
}

export async function deleteEventById(db: AppDb, id: number): Promise<void> {
  await db.delete(schema.events).where(eq(schema.events.id, id))
}
