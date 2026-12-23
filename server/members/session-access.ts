import { eq } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'

type AppDb = typeof hubDb
type MembershipStatus = typeof schema.users.$inferSelect['membershipStatus']

/** `undefined`: Das Mitglied gibt es nicht mehr. */
export function isSessionUserAllowed(status: MembershipStatus | undefined): boolean {
  return status === 'active'
}

/** Eine Session bleibt nach dem Austritt gültig, daher zählt der aktuelle Stand in der DB. */
export async function hasAppAccess(db: AppDb, userId: number): Promise<boolean> {
  const user = await db.query.users.findFirst({
    where: eq(schema.users.id, userId),
    columns: { membershipStatus: true },
  })
  return isSessionUserAllowed(user?.membershipStatus)
}
