import type { NotificationChannel, NotificationType } from '~~/shared/types/notifications'
import type { ChannelRules } from '~~/shared/utils/notification/notification-channels'
import type { AnyNotificationDefinition } from './_define'

import { adminChangedMemberRegistration } from './admin-changed-member-registration'
import { adminLateRegistration } from './admin-late-registration'
import { adminRegisteredMember } from './admin-registered-member'
import { athleteCanceledAfterLadv } from './athlete-canceled-after-ladv'
import { athleteChangedAfterLadv } from './athlete-changed-after-ladv'
import { dailyLadvTodos } from './daily-ladv-todos'
import { eventCanceled } from './event-canceled'
import { eventUncanceled } from './event-uncanceled'
import { eventChanged } from './event-changed'
import { ladvCanceled } from './ladv-canceled'
import { ladvRegistered } from './ladv-registered'
import { newCompetition, newSocial, newTraining } from './new-event'
import { reminderDeadlineAthlete } from './reminder-deadline-athlete'
import { reminderEvent } from './reminder-event'
import { threadAnnouncement } from './thread-announcement'
import { threadNewComment } from './thread-new-comment'
import { weeklyOverview } from './weekly-overview'

export type { ActorNames, ActorRequirement, AnyNotificationDefinition, NotificationActor, NotificationContext, NotificationDefinition, NotificationMeta } from './_define'
export { actorNames, defineNotificationType } from './_define'

/**
 * Per-Typ-Registry. Jeder Eintrag enthält alle Informationen, um eine Notification dieses Typs
 * zu validieren, zu rendern und zuzustellen.
 */
export const notificationRegistry = {
  admin_registered_member: adminRegisteredMember,
  admin_changed_member_registration: adminChangedMemberRegistration,
  ladv_registered: ladvRegistered,
  ladv_canceled: ladvCanceled,
  athlete_changed_after_ladv: athleteChangedAfterLadv,
  athlete_canceled_after_ladv: athleteCanceledAfterLadv,
  event_canceled: eventCanceled,
  event_uncanceled: eventUncanceled,
  event_changed: eventChanged,
  new_competition: newCompetition,
  new_training: newTraining,
  new_social: newSocial,
  weekly_overview: weeklyOverview,
  reminder_deadline_athlete: reminderDeadlineAthlete,
  reminder_event: reminderEvent,
  daily_ladv_todos: dailyLadvTodos,
  admin_late_registration: adminLateRegistration,
  thread_announcement: threadAnnouncement,
  thread_new_comment: threadNewComment,
} as const satisfies Record<NotificationType, AnyNotificationDefinition>

export type NotificationRegistry = typeof notificationRegistry
export type NotificationDefinitionFor<T extends NotificationType> = NotificationRegistry[T]

/**
 * Alle Notification-Types. Reihenfolge und Texte der Einstellungen stehen in `notification-topics.ts`.
 */
export const NOTIFICATION_TYPES = Object.keys(notificationRegistry) as [NotificationType, ...NotificationType[]]

export function getNotificationDefinition<T extends NotificationType>(type: T): NotificationDefinitionFor<T> {
  return notificationRegistry[type]
}

const CHANNELS: readonly NotificationChannel[] = ['push', 'email']

/** Vorgaben der Art für `channelStates`. Einen Kanal gibt es, wenn die Art beschreibt, was darüber kommt. */
export function channelRules(type: NotificationType): ChannelRules {
  const definition: AnyNotificationDefinition = getNotificationDefinition(type)
  return {
    level: definition.level,
    channels: CHANNELS.filter(channel => definition[channel]),
    defaultChannel: definition.defaultChannel,
  }
}
