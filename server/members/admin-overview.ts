import type { db as hubDb } from 'hub:db'
import { asc, count, desc, eq, inArray } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { campaiRoles, memberAccess } from '~~/server/members/roles'
import { encodeEventId } from '~~/server/utils/sqids'
import type { MemberAdminOverviewItem, MemberRegistrationItem } from '~~/shared/types/members'
import { memberSyncState } from '~~/shared/utils/member/member-sync-state'
import { VALID_REGISTRATION_STATUSES } from '~~/shared/utils/registration/registration'

type AppDb = typeof hubDb

export async function getMemberAdminOverview(
  db: AppDb,
  now: Date,
): Promise<MemberAdminOverviewItem[]> {
  const users = await db
    .select()
    .from(schema.users)
    .orderBy(asc(schema.users.lastName), asc(schema.users.firstName))

  const pushRows = await db
    .select({ userId: schema.pushSubscriptions.userId, n: count() })
    .from(schema.pushSubscriptions)
    .groupBy(schema.pushSubscriptions.userId)
  const pushByUser = new Map(pushRows.map(r => [r.userId, r.n]))

  const regRows = await db
    .select({ userId: schema.registrations.userId, n: count() })
    .from(schema.registrations)
    .where(inArray(schema.registrations.status, [...VALID_REGISTRATION_STATUSES]))
    .groupBy(schema.registrations.userId)
  const regByUser = new Map(regRows.map(r => [r.userId, r.n]))

  return users.map(u => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    avatarUrl: u.avatarSmall ? `/api/avatar/${u.id}` : null,
    ...memberAccess(u),
    campaiRoles: campaiRoles(u.sections),
    rolesOverride: u.rolesOverride,
    membershipStatus: u.membershipStatus,
    membershipNumber: u.membershipNumber,
    sections: u.sections,
    hasLadvStartpass: u.hasLadvStartpass === 1,
    syncState: memberSyncState({ campaiId: u.campaiId, lastSyncedAt: u.lastSyncedAt }, now),
    lastSyncedAt: u.lastSyncedAt ? u.lastSyncedAt.toISOString() : null,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    pushDeviceCount: pushByUser.get(u.id) ?? 0,
    registrationCount: regByUser.get(u.id) ?? 0,
  }))
}

/** Alle Anmeldungen mit Status, auch abgemeldete: neuestes Event zuerst, ohne Datum zuletzt. */
export async function getMemberRegistrations(
  db: AppDb,
  userId: number,
): Promise<MemberRegistrationItem[]> {
  const rows = await db
    .select({
      eventId: schema.events.id,
      eventName: schema.events.name,
      eventDate: schema.events.date,
      status: schema.registrations.status,
    })
    .from(schema.registrations)
    .innerJoin(schema.events, eq(schema.registrations.eventId, schema.events.id))
    .where(eq(schema.registrations.userId, userId))
    .orderBy(desc(schema.events.date), desc(schema.events.id))

  return rows.map(r => ({ ...r, eventSlug: encodeEventId(r.eventId) }))
}
