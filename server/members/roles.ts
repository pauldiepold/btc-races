import { eq } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { CLUB_ROLES, type Access, type ClubRole } from '~~/shared/utils/member/permissions'

type AppDb = typeof hubDb

const SUPERUSER_EMAILS = ['paul@diepold.de']

/** Sektion in Campai → Rolle. Die Sektion des Vorstands wechselt mit jeder Amtszeit. */
const SECTION_ROLES: Record<string, ClubRole> = {
  'Coaches': 'coach',
  'Vorstand 26/27': 'board',
}

/** Alles, woraus sich Rollen und Rechte eines Mitglieds ergeben. */
export type AccessSource = Pick<typeof schema.users.$inferSelect, 'email' | 'sections' | 'rolesOverride'>

/** Für Abfragen, deren Ergebnis an `memberAccess` geht. */
export const accessColumns = {
  email: schema.users.email,
  sections: schema.users.sections,
  rolesOverride: schema.users.rolesOverride,
}

export function campaiRoles(sections: string[] | null): ClubRole[] {
  return CLUB_ROLES.filter(role => sections?.some(section => SECTION_ROLES[section] === role))
}

/** Von Hand festgelegte Rollen gelten statt der aus Campai. Superuser wird man nur über die E-Mail. */
export function memberAccess({ email, sections, rolesOverride }: AccessSource): Access {
  return {
    roles: rolesOverride ?? campaiRoles(sections),
    isSuperuser: SUPERUSER_EMAILS.includes(email),
  }
}

/**
 * Legt die Rollen von Hand fest, leer heißt „nur Mitglied“. Mit `null` gelten wieder die aus Campai.
 * `false`: Das Mitglied gibt es nicht.
 */
export async function setMemberRoles(db: AppDb, userId: number, roles: ClubRole[] | null): Promise<boolean> {
  const updated = await db
    .update(schema.users)
    .set({ rolesOverride: roles && CLUB_ROLES.filter(role => roles.includes(role)) })
    .where(eq(schema.users.id, userId))
    .returning({ id: schema.users.id })
  return updated.length > 0
}
