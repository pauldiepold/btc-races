import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { isSessionUserAllowed } from '~~/server/members/session-access'
import type { CalendarSubscription } from '~~/shared/types/calendar'
import { DEFAULT_CALENDAR_SELECTION, type CalendarSelection } from '~~/shared/utils/calendar-selection'

export type AppDb = typeof hubDb

const newToken = () => randomBytes(32).toString('base64url')

/** Das Kalender-Abo des Mitglieds, beim ersten Mal legt es den Link an. */
export async function openCalendarSubscription(db: AppDb, userId: number): Promise<CalendarSubscription> {
  const { calendarSubscriptions } = schema
  const load = () => db.query.calendarSubscriptions.findFirst({ where: eq(calendarSubscriptions.userId, userId) })

  let row = await load()
  if (!row) {
    // Öffnen zwei Geräte die Seite zugleich, gewinnt der erste Link, und beide lesen ihn.
    await db.insert(calendarSubscriptions)
      .values({ userId, token: newToken(), ...DEFAULT_CALENDAR_SELECTION })
      .onConflictDoNothing({ target: calendarSubscriptions.userId })
    row = (await load())!
  }
  const { token, competition, training, social } = row
  return { token, selection: { competition, training, social } }
}

/** Übernimmt nur die genannten Event-Arten: Zwei schnelle Wechsel überschreiben sich so nicht. */
export async function saveCalendarSelection(
  db: AppDb,
  userId: number,
  selection: Partial<CalendarSelection>,
): Promise<CalendarSubscription> {
  await openCalendarSubscription(db, userId)
  await db.update(schema.calendarSubscriptions).set(selection).where(eq(schema.calendarSubscriptions.userId, userId))
  return openCalendarSubscription(db, userId)
}

/** Neuer Link, der alte ist sofort ungültig. Die Auswahl bleibt. */
export async function resetCalendarLink(db: AppDb, userId: number): Promise<CalendarSubscription> {
  await openCalendarSubscription(db, userId)
  await db.update(schema.calendarSubscriptions).set({ token: newToken() }).where(eq(schema.calendarSubscriptions.userId, userId))
  return openCalendarSubscription(db, userId)
}

/** Wessen Abo hinter dem Link steckt, mit dem aktuellen Stand der Mitgliedschaft. */
export async function findCalendarOwner(db: AppDb, token: string) {
  const { calendarSubscriptions, users } = schema
  const [owner] = await db
    .select({
      userId: calendarSubscriptions.userId,
      competition: calendarSubscriptions.competition,
      training: calendarSubscriptions.training,
      social: calendarSubscriptions.social,
      membershipStatus: users.membershipStatus,
    })
    .from(calendarSubscriptions)
    .innerJoin(users, eq(users.id, calendarSubscriptions.userId))
    .where(eq(calendarSubscriptions.token, token))
  if (!owner) return null
  const { userId, membershipStatus, ...selection } = owner
  return { userId, selection: selection satisfies CalendarSelection, isActive: isSessionUserAllowed(membershipStatus) }
}
