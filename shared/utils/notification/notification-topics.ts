import type {
  NotificationChannel,
  NotificationChannelStates,
  NotificationPreferenceChannelState,
  NotificationPreferenceEntry,
  NotificationPreferencesResponse,
  NotificationType,
} from '~~/shared/types/notifications'
import { deliveringChannels } from './notification-channels'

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
        description: 'Wichtiges vom Vorstand. Per E-Mail gehen Ankündigungen immer an alle Mitglieder.',
        types: ['thread_announcement'],
      },
      {
        title: 'Neue Wettkämpfe',
        description: 'Wenn jemand einen Wettkampf anlegt.',
        types: ['new_competition'],
      },
      {
        title: 'Neue Trainings',
        description: 'Wenn jemand ein Training anlegt.',
        types: ['new_training'],
      },
      {
        title: 'Neue Socials',
        description: 'Wenn jemand ein Social-Event anlegt.',
        types: ['new_social'],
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
        title: 'Absagen und Terminänderungen',
        description: 'Wenn ein Event, für das du angemeldet bist, abgesagt wird, doch stattfindet oder sich Datum, Uhrzeit oder Ort ändern.',
        types: ['event_canceled', 'event_uncanceled', 'event_changed'],
      },
      {
        title: 'Meldeschluss',
        description: '7 Tage vor Meldeschluss eines LADV-Wettkampfs, für den du angemeldet bist.',
        types: ['reminder_deadline_athlete'],
      },
      {
        title: 'Start-Erinnerung',
        description: '2 Tage vor einem Wettkampf, für den du angemeldet bist.',
        types: ['reminder_event'],
      },
      {
        title: 'Anmeldung und LADV-Meldung',
        description: 'Wenn ein Coach dich für einen Wettkampf anmeldet, deine Anmeldung ändert oder dich in LADV meldet oder abmeldet.',
        types: ['admin_registered_member', 'admin_changed_member_registration', 'ladv_registered', 'ladv_canceled'],
      },
    ],
  },
  {
    title: 'Für Coaches',
    topics: [
      {
        title: 'Tägliche LADV-Todos',
        description: 'Jeden Morgen alle LADV-Todos, deren Meldeschluss höchstens 5 Tage entfernt ist. Ist nichts offen, kommt nichts.',
        types: ['daily_ladv_todos'],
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
export interface NotificationTopicState extends NotificationTopic, NotificationChannelStates {}

export interface NotificationTopicGroupState {
  title: string
  topics: NotificationTopicState[]
}

/**
 * Stand eines Kanals für alle Arten eines Themas. Die Arten können sich unterscheiden, wenn jemand
 * sie einzeln eingestellt hat, bevor sie ein Thema wurden. An heißt dann: Mindestens eine kommt.
 * Hat keine der Arten den Kanal, hat ihn auch das Thema nicht.
 */
function sharedChannelState(entries: readonly NotificationPreferenceEntry[], channel: NotificationChannel): NotificationPreferenceChannelState | undefined {
  const states = entries.flatMap(entry => entry[channel] ?? [])
  if (!states.length) return undefined
  const enabled = states.filter(state => state.enabled)
  return {
    enabled: enabled.length > 0,
    mandatory: states.some(state => state.mandatory),
    replacesPush: enabled.length > 0 && enabled.every(state => state.replacesPush),
    ...(states.some(state => state.weekly) && { weekly: true }),
  }
}

/** Themen mit ihren Einstellungen. Was der Server nicht liefert (Arten für Coaches bei allen anderen), fehlt samt leerer Gruppe. */
export function notificationTopicStates(preferences: readonly NotificationPreferenceEntry[]): NotificationTopicGroupState[] {
  return NOTIFICATION_TOPIC_GROUPS
    .map(({ title, topics }) => ({
      title,
      topics: topics.flatMap((topic) => {
        const entries = preferences.filter(({ type }) => topic.types.includes(type))
        if (!entries.length) return []
        return [{
          ...topic,
          push: sharedChannelState(entries, 'push'),
          email: sharedChannelState(entries, 'email'),
        }]
      }),
    }))
    .filter(({ topics }) => topics.length)
}

/** Einstellungen, in denen ein Kanal der genannten Arten aus `source` stammt. Alles andere bleibt. */
export function withTopicChannel(
  preferences: readonly NotificationPreferenceEntry[],
  types: readonly NotificationType[],
  channel: NotificationChannel,
  source: readonly NotificationPreferenceEntry[],
): NotificationPreferenceEntry[] {
  return preferences.map((entry) => {
    const state = types.includes(entry.type) && source.find(({ type }) => type === entry.type)?.[channel]
    return state ? { ...entry, [channel]: state } : entry
  })
}

/** Themen, wie sie zu zeigen sind: Der Wert eines noch nicht gespeicherten Schalters gilt vor dem gespeicherten. */
export function withUnsavedSwitches(
  groups: readonly NotificationTopicGroupState[],
  unsaved: (topic: NotificationTopic, channel: NotificationChannel) => boolean | undefined,
): NotificationTopicGroupState[] {
  function shown(topic: NotificationTopicState, channel: NotificationChannel): NotificationPreferenceChannelState | undefined {
    const state = topic[channel]
    const enabled = unsaved(topic, channel)
    // Umgelegt heißt selbst gewählt, also kein Ersatz mehr.
    return !state || enabled === undefined ? state : { ...state, enabled, replacesPush: false }
  }
  return groups.map(group => ({
    ...group,
    topics: group.topics.map(topic => ({ ...topic, push: shown(topic, 'push'), email: shown(topic, 'email') })),
  }))
}

/** Worüber tatsächlich etwas ankommt, etwa „Push, E-Mail“ oder „Aus“. */
export function activeChannelsLabel(states: NotificationChannelStates, hasPushDevice: boolean): string {
  return deliveringChannels(states, hasPushDevice)
    .map(channel => channel === 'push' ? 'Push' : 'E-Mail')
    .join(', ') || 'Aus'
}

/** Was unter den Schaltern eines Themas steht, wenn ihr Stand allein nicht reicht. */
export function channelDescriptions({ email }: NotificationChannelStates, { hasPushDevice, thisDevice }: {
  hasPushDevice: boolean
  /** Push ist auf diesem Gerät an. `undefined`, solange der Browser nicht geantwortet hat. */
  thisDevice: boolean | undefined
}): Partial<Record<NotificationChannel, string>> {
  return {
    push: !hasPushDevice
      ? 'Du hast noch kein Gerät mit Push verbunden'
      : thisDevice === false ? 'Auf diesem Gerät ist Push aus' : undefined,
    email: email?.weekly
      ? `Als Wochenübersicht am Sonntag${email.replacesPush ? ', solange du kein Gerät mit Push verbunden hast' : ''}`
      : email?.replacesPush ? 'An, solange du kein Gerät mit Push verbunden hast' : undefined,
  }
}

/**
 * Seit dem ersten verbundenen Gerät kommt etwas als Push, das vorher nur mangels Gerät per E-Mail kam.
 * Die Wochenübersicht zählt nicht: Der Hinweis dazu spricht von persönlichen Nachrichten.
 */
export function emailsMovedToPush(before: NotificationPreferencesResponse, after: NotificationPreferencesResponse): boolean {
  return !before.hasPushDevice && after.hasPushDevice && after.preferences.some(({ type, push, email }) =>
    push?.enabled && !email?.enabled && before.preferences.some(entry => entry.type === type && entry.email?.replacesPush && !entry.email.weekly))
}
