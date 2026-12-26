import { eq } from 'drizzle-orm'
import type {
  NotificationChannel,
  NotificationChannelDefaults,
  NotificationPreferenceChannelState,
  NotificationPreferenceEntry,
  NotificationPreferencesResponse,
  NotificationType,
} from '~~/shared/types/notifications'
import { NOTIFICATION_TYPES, getNotificationDefinition } from './registry'

/**
 * Lädt die User-Overrides und merged sie mit den Defaults zu einer fertigen API-Response.
 * Typen nur für Coaches entfallen für alle anderen, auch für Superuser.
 */
export async function buildPreferencesResponse(
  userId: number,
  isCoach: boolean,
): Promise<NotificationPreferencesResponse> {
  const { db, schema } = await import('hub:db')

  const rows = await db.select({
    notificationType: schema.notificationPreferences.notificationType,
    channel: schema.notificationPreferences.channel,
    enabled: schema.notificationPreferences.enabled,
  })
    .from(schema.notificationPreferences)
    .where(eq(schema.notificationPreferences.userId, userId))

  const overrideMap = new Map<string, boolean>()
  for (const row of rows) {
    overrideMap.set(`${row.notificationType}:${row.channel}`, row.enabled === 1)
  }

  const preferences: NotificationPreferenceEntry[] = NOTIFICATION_TYPES
    .filter((type) => {
      const def = getNotificationDefinition(type)
      return isCoach || !def.meta.coachOnly
    })
    .map((type) => {
      const def = getNotificationDefinition(type)
      return {
        type,
        email: resolveChannelState(type, 'email', def.defaults.email, overrideMap),
        push: resolveChannelState(type, 'push', def.defaults.push, overrideMap),
      }
    })

  return { preferences }
}

function resolveChannelState(
  type: NotificationType,
  channel: NotificationChannel,
  defaults: NotificationChannelDefaults,
  overrideMap: Map<string, boolean>,
): NotificationPreferenceChannelState {
  if (defaults.mandatory) {
    return { enabled: true, mandatory: true }
  }
  const override = overrideMap.get(`${type}:${channel}`)
  return {
    enabled: override ?? defaults.default,
    mandatory: false,
  }
}
