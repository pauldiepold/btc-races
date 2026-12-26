import { eq, sql } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import type { NotificationChannel, NotificationPreferencesResponse, NotificationType, StoredNotificationType } from '~~/shared/types/notifications'
import { channelStates, type ChannelChoices } from '~~/shared/utils/notification/notification-channels'
import { channelRules, NOTIFICATION_TYPES, getNotificationDefinition } from './registry'
import type { NotifyDb } from './service'

interface PreferencesMember {
  userId: number
  /** Mit der Rolle Coach. Arten nur für Coaches gibt es für alle anderen nicht, auch nicht für Superuser. */
  isCoach: boolean
}

/** Eine Zeile aus `notificationPreferences`. */
export interface StoredChoice {
  notificationType: StoredNotificationType
  channel: NotificationChannel
  enabled: number
}

/** Unter welchen Arten die Einstellungen zu `type` stehen können: beim Vorgänger und bei ihr selbst, in dieser Reihenfolge. */
export function choiceTypes(type: NotificationType): StoredNotificationType[] {
  const { previousType } = getNotificationDefinition(type)
  return previousType ? [previousType, type] : [type]
}

/**
 * Eigene Wahl eines Mitglieds je Kanal, aus seinen gespeicherten Zeilen. Zeilen zu anderen Arten
 * dürfen dabei sein. Was es an der Art selbst gewählt hat, geht dem Vorgänger je Kanal vor.
 */
export function channelChoices(type: NotificationType, rows: readonly StoredChoice[]): ChannelChoices {
  const choices: ChannelChoices = {}
  for (const source of choiceTypes(type)) {
    for (const { notificationType, channel, enabled } of rows) {
      if (notificationType === source) choices[channel] = enabled === 1
    }
  }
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
        ...channelStates(channelRules(type), channelChoices(type, rows), hasPushDevice),
      })),
  }
}

/**
 * Speichert, was das Mitglied umgelegt hat, und nennt den neuen Stand. Nur die genannten Kanäle:
 * Stünde ein automatischer Stand mit in der Datenbank, gälte er fortan als eigene Wahl.
 * Unbeachtet bleiben Pflicht-Kanäle, Kanäle, die es für die Art nicht gibt, und Arten, die das
 * Mitglied nicht sieht.
 */
export async function savePreferences(
  db: NotifyDb,
  member: PreferencesMember,
  changes: ReadonlyArray<{ type: NotificationType, channel: NotificationChannel, enabled: boolean }>,
): Promise<NotificationPreferencesResponse> {
  const { preferences } = await loadPreferences(db, member)
  const accepted = changes.filter(({ type, channel }) =>
    preferences.some(entry => entry.type === type && entry[channel]?.mandatory === false))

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
