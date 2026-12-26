import type { AsyncData } from '#app'
import type { FetchError } from 'ofetch'
import type { CalendarSubscription } from '~~/shared/types/calendar'
import { createAnswerSaver } from '~~/shared/utils/registration/answer-saver'
import { calendarLink } from '~~/shared/utils/calendar/calendar-link'
import type { CalendarSettings } from '~~/shared/utils/calendar/calendar-settings'
import { linkOrigin } from '~~/shared/utils/auth/link-origin'

const SUBSCRIPTION_URL = '/api/user/calendar-subscription'

type Key = keyof CalendarSettings

/**
 * Kalender-Abo des Mitglieds: Link und Einstellungen. Eine Änderung ist sofort zu sehen und wird je
 * Einstellung für sich gespeichert. Scheitert das, springt nur sie zurück, und `onError` wird gerufen.
 * Vor dem Rendern auf `loaded` warten.
 */
export function useCalendarSubscription({ onError }: { onError: () => void }) {
  const loaded = useFetch(SUBSCRIPTION_URL, { lazy: true }) as AsyncData<CalendarSubscription | undefined, FetchError | undefined>
  const { data, status, refresh } = loaded

  // Erst hier zusammengesetzt: Bei Anfragen vom Server an sich selbst fehlt dem Endpunkt der Host der Preview.
  const origin = linkOrigin(useRequestURL(), useRuntimeConfig().public)
  const link = computed(() => data.value && calendarLink(origin, data.value.token))

  /** Noch nicht bestätigte Einstellungen: Sie gelten vor den geladenen Daten. */
  const pending = reactive(new Map<Key, CalendarSettings[Key]>())
  const settings = computed<CalendarSettings | undefined>(() => data.value && { ...data.value.settings, ...Object.fromEntries(pending) })

  function createSettingSaver(key: Key) {
    let saved = false

    function store(value: CalendarSettings[Key]) {
      if (data.value) data.value = { ...data.value, settings: { ...data.value.settings, [key]: value } }
    }

    return createAnswerSaver<CalendarSettings[Key]>({
      stored: () => data.value?.settings[key] ?? null,
      save: async (value) => {
        saved = false
        await $fetch(SUBSCRIPTION_URL, { method: 'PUT', body: { [key]: value } })
        saved = true
        store(value)
      },
      // Nur nach einem Fehler nötig. Übernommen wird allein diese Einstellung, die anderen speichern vielleicht gerade selbst.
      reload: async () => {
        if (saved) return true
        try {
          store((await $fetch<CalendarSubscription>(SUBSCRIPTION_URL)).settings[key])
          return true
        }
        catch {
          return false
        }
      },
      show: value => value === null ? pending.delete(key) : pending.set(key, value),
      onError,
    })
  }

  const savers = new Map<Key, ReturnType<typeof createSettingSaver>>()

  function setSetting<K extends Key>(key: K, value: CalendarSettings[K]) {
    if (!savers.has(key)) savers.set(key, createSettingSaver(key))
    return savers.get(key)!.choose(value)
  }

  /** Neuer Link, der alte ist sofort ungültig. Wirft, wenn es nicht geklappt hat. */
  async function resetLink() {
    const { token } = await $fetch<CalendarSubscription>(`${SUBSCRIPTION_URL}/reset`, { method: 'POST' })
    if (data.value) data.value = { ...data.value, token }
  }

  return { loaded, link, settings, status, refresh, setSetting, resetLink }
}
