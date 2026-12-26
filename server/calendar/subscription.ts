import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { isSessionUserAllowed } from '~~/server/members/session-access'
import type { CalendarSubscription } from '~~/shared/types/calendar'
import { DEFAULT_CALENDAR_SETTINGS, type CalendarSettings } from '~~/shared/utils/calendar/calendar-settings'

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
      .values({ userId, token: newToken(), ...DEFAULT_CALENDAR_SETTINGS })
      .onConflictDoNothing({ target: calendarSubscriptions.userId })
    row = (await load())!
  }
  const { token, competition, training, social, blocksTime } = row
  return { token, settings: { competition, training, social, blocksTime } }
}

/** Übernimmt nur die genannten Einstellungen: Zwei schnelle Wechsel überschreiben sich so nicht. */
export async function saveCalendarSettings(
  db: AppDb,
  userId: number,
  settings: Partial<CalendarSettings>,
): Promise<CalendarSubscription> {
  await openCalendarSubscription(db, userId)
  await db.update(schema.calendarSubscriptions).set(settings).where(eq(schema.calendarSubscriptions.userId, userId))
  return openCalendarSubscription(db, userId)
}

/** Neuer Link, der alte ist sofort ungültig. Die Einstellungen bleiben. */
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
      blocksTime: calendarSubscriptions.blocksTime,
      membershipStatus: users.membershipStatus,
    })
    .from(calendarSubscriptions)
    .innerJoin(users, eq(users.id, calendarSubscriptions.userId))
    .where(eq(calendarSubscriptions.token, token))
  if (!owner) return null
  const { userId, membershipStatus, ...settings } = owner
  return { userId, settings: settings satisfies CalendarSettings, isActive: isSessionUserAllowed(membershipStatus) }
}
