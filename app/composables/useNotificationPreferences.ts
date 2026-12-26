import type { AsyncData } from '#app'
import type { FetchError } from 'ofetch'
import type { NotificationChannel, NotificationPreferencesResponse } from '~~/shared/types/notifications'
import { createAnswerSaver } from '~~/shared/utils/registration/answer-saver'
import { emailsMovedToPush, notificationTopicStates, withTopicChannel, withUnsavedSwitches, type NotificationTopic } from '~~/shared/utils/notification/notification-topics'

const PREFERENCES_URL = '/api/user/notification-preferences'

/**
 * Themen der Benachrichtigungen mit ihren Schaltern. Eine Änderung ist sofort zu sehen und wird
 * je Schalter für sich gespeichert. Scheitert das, springt nur er zurück, und `onError` erfährt
 * das Thema. Wird ein Gerät verbunden oder getrennt, lädt der Stand neu, denn davon hängt ab,
 * worüber etwas kommt. Vor dem Rendern auf `loaded` warten.
 */
export function useNotificationPreferences({ onError }: { onError: (topic: NotificationTopic) => void }) {
  const loaded = useFetch(PREFERENCES_URL, { lazy: true }) as AsyncData<NotificationPreferencesResponse | undefined, FetchError | undefined>
  const { data, status, refresh } = loaded
  const { lastServerChange } = usePushNotifications()

  const hasPushDevice = computed(() => data.value?.hasPushDevice ?? false)
  /** Seit diesem Besuch kommen Nachrichten als Push, die vorher mangels Gerät per E-Mail kamen. */
  const movedToPush = ref(false)
  /** Zählt, was aus einer Antwort zu einem einzelnen Schalter übernommen wurde. */
  let switchUpdates = 0

  /** Noch nicht bestätigte Schalter: Ihr Wert gilt vor den geladenen Daten. */
  const pending = reactive(new Map<string, boolean>())
  const switchKey = (topic: NotificationTopic, channel: NotificationChannel) => `${topic.title}:${channel}`

  const storedGroups = computed(() => data.value ? notificationTopicStates(data.value.preferences) : null)

  const groups = computed(() => storedGroups.value
    && withUnsavedSwitches(storedGroups.value, (topic, channel) => pending.get(switchKey(topic, channel))))

  function createSwitchSaver(topic: NotificationTopic, channel: NotificationChannel) {
    const key = switchKey(topic, channel)
    let saved = false

    /** Übernimmt allein diesen Schalter, die anderen speichern vielleicht gerade selbst. */
    function store({ preferences }: NotificationPreferencesResponse) {
      switchUpdates++
      if (data.value) data.value = { ...data.value, preferences: withTopicChannel(data.value.preferences, topic.types, channel, preferences) }
    }

    return createAnswerSaver<boolean>({
      stored: () => storedGroups.value?.flatMap(group => group.topics).find(({ title }) => title === topic.title)?.[channel]?.enabled ?? null,
      save: async (enabled) => {
        saved = false
        // Nur der umgelegte Kanal: Sonst würde der automatische Stand des anderen zur eigenen Wahl.
        const response = await $fetch<NotificationPreferencesResponse>(PREFERENCES_URL, {
          method: 'PUT',
          body: { preferences: topic.types.map(type => ({ type, channel, enabled })) },
        })
        saved = true
        store(response)
      },
      // Nur nach einem Fehler nötig.
      reload: async () => {
        if (saved) return true
        try {
          store(await $fetch<NotificationPreferencesResponse>(PREFERENCES_URL))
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

  let reloads = 0
  async function reloadForDevices() {
    reloads++
    const before = data.value
    let updates: number
    // Wurde währenddessen ein Schalter gespeichert, kennt die Antwort ihn vielleicht noch nicht.
    do {
      updates = switchUpdates
      await refresh()
    } while (updates !== switchUpdates)
    movedToPush.value = !!before && !!data.value && emailsMovedToPush(before, data.value)
    reloads--
  }

  watch(lastServerChange, (change) => {
    // Ein weiteres Gerät ändert nichts, es zählt nur, ob es eines gibt. Lädt der Stand gerade
    // noch vom Trennen davor neu, ist das aber nicht bekannt.
    if (change?.connected && hasPushDevice.value && !reloads) return
    void reloadForDevices()
  })

  return { loaded, groups, hasPushDevice, movedToPush: readonly(movedToPush), status, refresh, setChannel }
}
