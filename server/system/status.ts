import type { db as hubDb } from 'hub:db'
import { and, asc, count, countDistinct, isNotNull, max, ne, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { findEventIdsWithoutThread } from '~~/server/threads'
import type { SystemStatus } from '~~/shared/types/system'

type AppDb = typeof hubDb

/** Stand von Syncs und Profilbildern. Die Zahlen unter `superuser` bekommen nur Superuser. */
export async function getSystemStatus(db: AppDb, { isSuperuser }: { isSuperuser: boolean }): Promise<SystemStatus> {
  return {
    ...await getMemberSync(db),
    lastLadvSync: await getLastLadvSync(db),
    avatars: await getAvatars(db),
    superuser: isSuperuser
      ? { eventsWithoutThread: (await findEventIdsWithoutThread(db)).length, push: await getPushReach(db) }
      : null,
  }
}

async function getMemberSync(db: AppDb): Promise<Pick<SystemStatus, 'lastMemberSync' | 'missingMembers'>> {
  const { campaiId, membershipStatus, lastSyncedAt } = schema.users
  const members = await db.select({ membershipStatus, lastSyncedAt }).from(schema.users).where(isNotNull(campaiId))

  const last = Math.max(0, ...members.map(member => member.lastSyncedAt?.getTime() ?? 0))
  if (!last) return { lastMemberSync: null, missingMembers: 0 }

  // Der Sync gibt allen denselben Zeitpunkt, zuletzt den Inaktiven. Nur nach der Notbremse behalten
  // fehlende Aktive ihren alten. Haben auch Inaktive noch einen alten, läuft er noch oder brach ab:
  // Dann ist nicht bekannt, wer fehlt.
  const notReached = members.filter(member => member.lastSyncedAt?.getTime() !== last)
  const isFinished = notReached.every(member => member.membershipStatus === 'active')
  return {
    lastMemberSync: new Date(last).toISOString(),
    missingMembers: isFinished ? notReached.length : 0,
  }
}

async function getLastLadvSync(db: AppDb): Promise<string | null> {
  const [row] = await db.select({ last: max(schema.events.ladvLastSync) }).from(schema.events)
  return row?.last?.toISOString() ?? null
}

async function getAvatars(db: AppDb): Promise<SystemStatus['avatars']> {
  const { id, firstName, lastName, avatarUrl, avatarSmall, avatarNeedsResync } = schema.users
  const rows = await db
    .select({
      id,
      firstName,
      lastName,
      // Nicht das Bild selbst: Es liegt als Base64 in der Spalte.
      hasAvatar: sql<boolean>`${avatarSmall} is not null`.mapWith(Boolean),
      needsResync: avatarNeedsResync,
    })
    .from(schema.users)
    .where(and(isNotNull(avatarUrl), ne(avatarUrl, '')))
    .orderBy(asc(lastName), asc(firstName))

  const isLoaded = (row: typeof rows[number]) => row.hasAvatar && row.needsResync !== 1
  return {
    loaded: rows.filter(isLoaded).length,
    pending: rows
      .filter(row => !isLoaded(row))
      .map(row => ({ id: row.id, firstName: row.firstName, lastName: row.lastName, outdated: row.hasAvatar })),
  }
}

/** Wie `sendPushToAll` alle verbundenen Geräte, ohne Blick auf die Einstellungen. */
async function getPushReach(db: AppDb): Promise<{ members: number, devices: number }> {
  const [row] = await db
    .select({ members: countDistinct(schema.pushSubscriptions.userId), devices: count() })
    .from(schema.pushSubscriptions)
  return row!
}
