import type {
  NotificationChannel,
  NotificationPreferenceChannelState,
  NotificationPreferenceEntry,
  NotificationType,
} from '~~/shared/types/notifications'

export interface NotificationTopic {
  title: string
  description: string
  types: readonly NotificationType[]
}

export interface NotificationTopicGroup {
  title: string
  topics: readonly NotificationTopic[]
}

/**
 * Die Themen in der Reihenfolge der Seite „Benachrichtigungen“, einzige Stelle für ihre Texte.
 * Jede Art gehört zu genau einem Thema, Arten für Coaches stehen nur in „Für Coaches“.
 */
export const NOTIFICATION_TOPIC_GROUPS: readonly NotificationTopicGroup[] = [
  {
    title: 'Aus dem Verein',
    topics: [
      {
        title: 'Ankündigungen',
        description: 'Wichtiges vom Vorstand. Ankündigungen gehen immer an alle Mitglieder.',
        types: ['thread_announcement'],
      },
      {
        title: 'Neue Events',
        description: 'Wenn jemand ein Training, einen Wettkampf oder ein Social-Event anlegt.',
        types: ['new_event'],
      },
      {
        title: 'Kommentare',
        description: 'Neue Kommentare in Beiträgen und Events, an denen du beteiligt bist. Für einzelne stellst du das dort über die Glocke ein.',
        types: ['thread_new_comment'],
      },
    ],
  },
  {
    title: 'Zu deinen Anmeldungen',
    topics: [
      {
        title: 'Terminänderungen',
        description: 'Wenn sich Datum, Uhrzeit oder Ort eines Events ändern, für das du angemeldet bist.',
        types: ['event_changed'],
      },
      {
        title: 'Absagen',
        description: 'Wenn ein Event abgesagt wird, für das du angemeldet bist, oder doch stattfindet.',
        types: ['event_canceled', 'event_uncanceled'],
      },
      {
        title: 'Erinnerungen',
        description: '5 Tage vor Meldeschluss und 2 Tage vor dem Start, bei LADV-Wettkämpfen, für die du angemeldet bist.',
        types: ['reminder_deadline_athlete', 'reminder_event'],
      },
      {
        title: 'Anmeldebestätigung',
        description: 'Wenn du dich für einen LADV-Wettkampf angemeldet hast.',
        types: ['registration_confirmation'],
      },
      {
        title: 'Anmeldung durch Coaches',
        description: 'Wenn ein Coach dich für einen Wettkampf anmeldet oder deine Anmeldung ändert.',
        types: ['admin_registered_member', 'admin_changed_member_registration'],
      },
      {
        title: 'LADV-Meldung',
        description: 'Wenn der Coach dich in LADV gemeldet oder wieder abgemeldet hat.',
        types: ['ladv_registered', 'ladv_canceled'],
      },
    ],
  },
  {
    title: 'Für Coaches',
    topics: [
      {
        title: 'Ablaufende Meldefristen',
        description: '3 Tage vor Meldeschluss eines LADV-Wettkampfs.',
        types: ['reminder_deadline_admin'],
      },
      {
        title: 'Späte Anmeldungen',
        description: 'Wenn sich jemand kurz vor Meldeschluss für einen LADV-Wettkampf anmeldet.',
        types: ['admin_late_registration'],
      },
      {
        title: 'Änderungen nach LADV-Meldung',
        description: 'Wenn ein Mitglied seine Disziplinen ändert oder sich abmeldet, nachdem der Coach in LADV gemeldet hat.',
        types: ['athlete_changed_after_ladv', 'athlete_canceled_after_ladv'],
      },
    ],
  },
]

/** Ein Thema mit dem Stand seiner Kanäle. */
export interface NotificationTopicState extends NotificationTopic, Record<NotificationChannel, NotificationPreferenceChannelState> {}

export interface NotificationTopicGroupState {
  title: string
  topics: NotificationTopicState[]
}

/** Themen mit ihren Einstellungen. Was der Server nicht liefert (Arten für Coaches bei allen anderen), fehlt samt leerer Gruppe. */
export function notificationTopicStates(preferences: readonly NotificationPreferenceEntry[]): NotificationTopicGroupState[] {
  return NOTIFICATION_TOPIC_GROUPS
    .map(({ title, topics }) => ({
      title,
      topics: topics.flatMap((topic) => {
        const entries = preferences.filter(({ type }) => topic.types.includes(type))
        if (!entries.length) return []
        const channelState = (channel: NotificationChannel) => ({
          enabled: entries.every(entry => entry[channel].enabled),
          mandatory: entries.some(entry => entry[channel].mandatory),
        })
        return [{ ...topic, push: channelState('push'), email: channelState('email') }]
      }),
    }))
    .filter(({ topics }) => topics.length)
}

/** Einstellungen mit neuem Wert für einen Kanal der genannten Arten, alles andere bleibt. */
export function withTopicChannel(
  preferences: readonly NotificationPreferenceEntry[],
  types: readonly NotificationType[],
  channel: NotificationChannel,
  enabled: (type: NotificationType) => boolean,
): NotificationPreferenceEntry[] {
  return preferences.map(entry => types.includes(entry.type)
    ? { ...entry, [channel]: { ...entry[channel], enabled: enabled(entry.type) } }
    : entry)
}

/** Themen, wie sie zu zeigen sind: Der Wert eines noch nicht gespeicherten Schalters gilt vor dem gespeicherten. */
export function withUnsavedSwitches(
  groups: readonly NotificationTopicGroupState[],
  unsaved: (topic: NotificationTopic, channel: NotificationChannel) => boolean | undefined,
): NotificationTopicGroupState[] {
  return groups.map(group => ({
    ...group,
    topics: group.topics.map(topic => ({
      ...topic,
      push: { ...topic.push, enabled: unsaved(topic, 'push') ?? topic.push.enabled },
      email: { ...topic.email, enabled: unsaved(topic, 'email') ?? topic.email.enabled },
    })),
  }))
}

/** Aktive Kanäle als Text, etwa „Push, E-Mail“ oder „Aus“. */
export function activeChannelsLabel({ push, email }: Record<NotificationChannel, NotificationPreferenceChannelState>): string {
  return [push.enabled && 'Push', email.enabled && 'E-Mail'].filter(Boolean).join(', ') || 'Aus'
}
