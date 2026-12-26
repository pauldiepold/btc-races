import { eq } from 'drizzle-orm'
import type { User } from '#auth-utils'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { memberAccess, type AccessSource } from './roles'

type AppDb = typeof hubDb
type Member = Pick<typeof schema.users.$inferSelect, 'membershipStatus' | 'hasLadvStartpass'> & AccessSource
type SessionUser = Pick<User, 'id' | 'roles' | 'isSuperuser' | 'sections' | 'hasLadvStartpass'>

/** `undefined`: Das Mitglied gibt es nicht mehr. */
export function isSessionUserAllowed(status: Member['membershipStatus'] | undefined): boolean {
  return status === 'active'
}

/**
 * Der User der Session mit aktuellen Rollen, aktuellen Bereichen und aktuellem LADV-Startpass, `null` ohne Zugang.
 * Hat sich nichts geändert, ist es dasselbe Objekt: Dann muss die Session nicht neu geschrieben werden.
 */
export function currentSessionUser<T extends SessionUser>(sessionUser: T, member: Member | undefined): T | null {
  if (!member || !isSessionUserAllowed(member.membershipStatus)) return null

  const { roles, isSuperuser } = memberAccess(member)
  const sections = member.sections ?? []
  const hasLadvStartpass = member.hasLadvStartpass === 1
  const isUnchanged = sessionUser.isSuperuser === isSuperuser
    && JSON.stringify(sessionUser.roles) === JSON.stringify(roles)
    && sessionUser.hasLadvStartpass === hasLadvStartpass
    && JSON.stringify(sessionUser.sections) === JSON.stringify(sections)
  return isUnchanged ? sessionUser : { ...sessionUser, roles, isSuperuser, sections, hasLadvStartpass }
}

/** Eine Session überlebt Austritt und Rollenwechsel, daher zählt der aktuelle Stand in der DB. */
export async function loadSessionUser<T extends SessionUser>(db: AppDb, sessionUser: T): Promise<T | null> {
  const member = await db.query.users.findFirst({
    where: eq(schema.users.id, sessionUser.id),
    columns: { membershipStatus: true, email: true, sections: true, rolesOverride: true, hasLadvStartpass: true },
  })
  return currentSessionUser(sessionUser, member)
}
