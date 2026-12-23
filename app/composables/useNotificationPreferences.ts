import type { AsyncData } from '#app'
import type { FetchError } from 'ofetch'
import type { NotificationChannel, NotificationPreferencesResponse } from '~~/shared/types/notifications'
import { createAnswerSaver } from '~~/shared/utils/answer-saver'
import { notificationTopicStates, withTopicChannel, type NotificationTopic } from '~~/shared/utils/notification-topics'

const PREFERENCES_URL = '/api/user/notification-preferences'

/**
 * Themen der Benachrichtigungen mit ihren Schaltern. Eine Änderung ist sofort zu sehen und wird
 * je Schalter für sich gespeichert. Scheitert das, springt nur er zurück, und `onError` erfährt
 * das Thema. Vor dem Rendern auf `loaded` warten.
 */
export function useNotificationPreferences({ onError }: { onError: (topic: NotificationTopic) => void }) {
  const loaded = useFetch(PREFERENCES_URL, { lazy: true }) as AsyncData<NotificationPreferencesResponse | undefined, FetchError | undefined>
  const { data, status, refresh } = loaded

  /** Noch nicht bestätigte Schalter: Ihr Wert gilt vor den geladenen Daten. */
  const pending = reactive(new Map<string, boolean>())
  const switchKey = (topic: NotificationTopic, channel: NotificationChannel) => `${topic.title}:${channel}`

  const storedGroups = computed(() => data.value ? notificationTopicStates(data.value.preferences) : null)

  const groups = computed(() => storedGroups.value?.map(group => ({
    ...group,
    topics: group.topics.map(topic => ({
      ...topic,
      push: { ...topic.push, enabled: pending.get(switchKey(topic, 'push')) ?? topic.push.enabled },
      email: { ...topic.email, enabled: pending.get(switchKey(topic, 'email')) ?? topic.email.enabled },
    })),
  })) ?? null)

  function createSwitchSaver(topic: NotificationTopic, channel: NotificationChannel) {
    const key = switchKey(topic, channel)
    let saved = false

    function store(enabled: Parameters<typeof withTopicChannel>[3]) {
      if (data.value) data.value = { preferences: withTopicChannel(data.value.preferences, topic.types, channel, enabled) }
    }

    return createAnswerSaver<boolean>({
      stored: () => storedGroups.value?.flatMap(group => group.topics).find(({ title }) => title === topic.title)?.[channel].enabled ?? null,
      save: async (enabled) => {
        saved = false
        await $fetch(PREFERENCES_URL, {
          method: 'PUT',
          body: { preferences: topic.types.map(type => ({ type, channel, enabled })) },
        })
        saved = true
        store(() => enabled)
      },
      // Nur nach einem Fehler nötig. Übernommen wird allein dieser Schalter, die anderen
      // speichern vielleicht gerade selbst.
      reload: async () => {
        if (saved) return true
        try {
          const { preferences } = await $fetch<NotificationPreferencesResponse>(PREFERENCES_URL)
          store(type => preferences.find(entry => entry.type === type)?.[channel].enabled ?? false)
          return true
        }
        catch {
          return false
        }
      },
      show: enabled => enabled === null ? pending.delete(key) : pending.set(key, enabled),
      onError: () => onError(topic),
    })
  }

  const savers = new Map<string, ReturnType<typeof createSwitchSaver>>()

  function setChannel(topic: NotificationTopic, channel: NotificationChannel, enabled: boolean) {
    const key = switchKey(topic, channel)
    if (!savers.has(key)) savers.set(key, createSwitchSaver(topic, channel))
    return savers.get(key)!.choose(enabled)
  }

  return { loaded, groups, status, refresh, setChannel }
}
