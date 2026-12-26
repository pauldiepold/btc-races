import { eq, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import type { NotificationChannel, NotificationPreferencesResponse, NotificationType } from '~~/shared/types/notifications'
import { channelStates, type ChannelChoices } from '~~/shared/utils/notification/notification-channels'
import { NOTIFICATION_TYPES, getNotificationDefinition } from './registry'
import type { NotifyDb } from './service'

interface PreferencesMember {
  userId: number
  /** Mit der Rolle Coach. Arten nur für Coaches gibt es für alle anderen nicht, auch nicht für Superuser. */
  isCoach: boolean
}

/** Gespeicherte Zeilen zu einer Art als eigene Wahl je Kanal. */
export function channelChoices(rows: Iterable<{ channel: NotificationChannel, enabled: number }>): ChannelChoices {
  const choices: ChannelChoices = {}
  for (const { channel, enabled } of rows) choices[channel] = enabled === 1
  return choices
}

const isVisible = (type: NotificationType, { isCoach }: PreferencesMember) => isCoach || !getNotificationDefinition(type).meta.coachOnly

/** Stand der Kanäle je Art, nach derselben Regel wie beim Versand. */
export async function loadPreferences(db: NotifyDb, member: PreferencesMember): Promise<NotificationPreferencesResponse> {
  const [rows, devices] = await Promise.all([
    db.select()
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, member.userId)),
    db.select({ id: schema.pushSubscriptions.id })
      .from(schema.pushSubscriptions)
      .where(eq(schema.pushSubscriptions.userId, member.userId))
      .limit(1),
  ])
  const hasPushDevice = devices.length > 0

  return {
    hasPushDevice,
    preferences: NOTIFICATION_TYPES
      .filter(type => isVisible(type, member))
      .map(type => ({
        type,
        ...channelStates(
          getNotificationDefinition(type).level,
          channelChoices(rows.filter(row => row.notificationType === type)),
          hasPushDevice,
        ),
      })),
  }
}

/**
 * Speichert, was das Mitglied umgelegt hat, und nennt den neuen Stand. Nur die genannten Kanäle:
 * Stünde ein automatischer Stand mit in der Datenbank, gälte er fortan als eigene Wahl.
 * Pflicht-Kanäle und Arten, die das Mitglied nicht sieht, bleiben unbeachtet.
 */
export async function savePreferences(
  db: NotifyDb,
  member: PreferencesMember,
  changes: ReadonlyArray<{ type: NotificationType, channel: NotificationChannel, enabled: boolean }>,
): Promise<NotificationPreferencesResponse> {
  const { preferences } = await loadPreferences(db, member)
  const accepted = changes.filter(({ type, channel }) =>
    preferences.some(entry => entry.type === type && !entry[channel].mandatory))

  if (accepted.length > 0) {
    await db.insert(schema.notificationPreferences)
      .values(accepted.map(({ type, channel, enabled }) => ({
        userId: member.userId,
        notificationType: type,
        channel,
        enabled: enabled ? 1 : 0,
      })))
      .onConflictDoUpdate({
        target: [
          schema.notificationPreferences.userId,
          schema.notificationPreferences.notificationType,
          schema.notificationPreferences.channel,
        ],
        set: { enabled: sql`excluded.enabled` },
      })
  }

  return loadPreferences(db, member)
}
