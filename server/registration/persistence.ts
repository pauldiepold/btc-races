import { and, asc, eq, sql } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { Commitment } from '~~/shared/types/events'
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'

export type AppDb = typeof hubDb

export type EventRow = typeof schema.events.$inferSelect
export type UserRow = typeof schema.users.$inferSelect
export type RegistrationRow = typeof schema.registrations.$inferSelect

export function loadEventById(db: AppDb, id: number): Promise<EventRow | undefined> {
  return db.query.events.findFirst({ where: eq(schema.events.id, id) })
}

export function loadUserById(db: AppDb, id: number): Promise<UserRow | undefined> {
  return db.query.users.findFirst({ where: eq(schema.users.id, id) })
}

export function loadRegistrationByEventUser(
  db: AppDb,
  eventId: number,
  userId: number,
): Promise<RegistrationRow | undefined> {
  return db.query.registrations.findFirst({
    where: and(
      eq(schema.registrations.eventId, eventId),
      eq(schema.registrations.userId, userId),
    ),
  })
}

export function loadRegistrationById(
  db: AppDb,
  id: number,
): Promise<RegistrationRow | undefined> {
  return db.query.registrations.findFirst({
    where: eq(schema.registrations.id, id),
  })
}

export type InsertRegistrationValues = {
  eventId: number
  userId: number
  status: RegistrationStatus
  notes: string | null
  wishDisciplines: RegistrationDisciplinePair[]
  ladvDisciplines: RegistrationDisciplinePair[] | null
  committedAt: Date | null
  now: Date
}

export async function insertRegistration(
  db: AppDb,
  values: InsertRegistrationValues,
): Promise<number> {
  const inserted = await db.insert(schema.registrations).values({
    eventId: values.eventId,
    userId: values.userId,
    status: values.status,
    notes: values.notes,
    wishDisciplines: values.wishDisciplines,
    ladvDisciplines: values.ladvDisciplines,
    committedAt: values.committedAt,
    createdAt: values.now,
    updatedAt: values.now,
  }).returning({ id: schema.registrations.id })
  return inserted[0]!.id
}

export type ReactivateRegistrationPatch = {
  status: RegistrationStatus
  notes: string | null
  wishDisciplines: RegistrationDisciplinePair[]
  ladvDisciplines?: RegistrationDisciplinePair[]
  committedAt: Date | null
  now: Date
}

export async function reactivateRegistration(
  db: AppDb,
  id: number,
  patch: ReactivateRegistrationPatch,
): Promise<void> {
  await db.update(schema.registrations)
    .set({
      status: patch.status,
      notes: patch.notes,
      wishDisciplines: patch.wishDisciplines,
      ...(patch.ladvDisciplines !== undefined ? { ladvDisciplines: patch.ladvDisciplines } : {}),
      committedAt: patch.committedAt,
      updatedAt: patch.now,
    })
    .where(eq(schema.registrations.id, id))
}

export async function updateRegistrationStatusField(
  db: AppDb,
  id: number,
  { status, committedAt }: { status: RegistrationStatus, committedAt: Date | null },
  now: Date,
): Promise<void> {
  await db.update(schema.registrations)
    .set({ status, committedAt, updatedAt: now })
    .where(eq(schema.registrations.id, id))
}

export async function updateRegistrationNotesField(
  db: AppDb,
  id: number,
  notes: string | null,
  now: Date,
): Promise<void> {
  await db.update(schema.registrations)
    .set({ notes, updatedAt: now })
    .where(eq(schema.registrations.id, id))
}

export async function updateRegistrationWish(
  db: AppDb,
  id: number,
  wishDisciplines: RegistrationDisciplinePair[],
  now: Date,
): Promise<void> {
  await db.update(schema.registrations)
    .set({ wishDisciplines, updatedAt: now })
    .where(eq(schema.registrations.id, id))
}

export type CoachViewPatch = {
  ladvDisciplines: RegistrationDisciplinePair[] | null
  wishDisciplines?: RegistrationDisciplinePair[]
  status?: RegistrationStatus
  committedAt?: Date | null
}

export async function updateRegistrationFromCoachView(
  db: AppDb,
  id: number,
  patch: CoachViewPatch,
  now: Date,
): Promise<void> {
  await db.update(schema.registrations)
    .set({ ...patch, updatedAt: now })
    .where(eq(schema.registrations.id, id))
}

/** Anmeldungen eines Events in diesem Status, nach Zeitpunkt der Zusage. Ohne gespeicherten Zeitpunkt gilt der der Anmeldung. */
export function loadCommitments(db: AppDb, eventId: number, status: RegistrationStatus): Promise<Commitment[]> {
  const committedAt = sql`coalesce(${schema.registrations.committedAt}, ${schema.registrations.createdAt})`
    .mapWith(schema.registrations.createdAt)
  return db
    .select({
      userId: schema.registrations.userId,
      firstName: schema.users.firstName,
      lastName: schema.users.lastName,
      committedAt,
    })
    .from(schema.registrations)
    .innerJoin(schema.users, eq(schema.registrations.userId, schema.users.id))
    .where(and(eq(schema.registrations.eventId, eventId), eq(schema.registrations.status, status)))
    .orderBy(asc(committedAt), asc(schema.registrations.id))
}
