import type { AsyncData } from '#app'
import type { FetchError } from 'ofetch'
import type { CalendarSubscription } from '~~/shared/types/calendar'
import { createAnswerSaver } from '~~/shared/utils/answer-saver'
import { calendarLink } from '~~/shared/utils/calendar-link'
import type { CalendarLevel, CalendarSelection } from '~~/shared/utils/calendar-selection'
import { linkOrigin } from '~~/shared/utils/link-origin'
import type { EventCategory } from '~~/shared/utils/registration'

const SUBSCRIPTION_URL = '/api/user/calendar-subscription'

/**
 * Kalender-Abo des Mitglieds: Link und Auswahl. Eine Änderung der Auswahl ist sofort zu sehen und wird
 * je Event-Art für sich gespeichert. Scheitert das, springt nur sie zurück, und `onError` wird gerufen.
 * Vor dem Rendern auf `loaded` warten.
 */
export function useCalendarSubscription({ onError }: { onError: () => void }) {
  const loaded = useFetch(SUBSCRIPTION_URL, { lazy: true }) as AsyncData<CalendarSubscription | undefined, FetchError | undefined>
  const { data, status, refresh } = loaded

  // Erst hier zusammengesetzt: Bei Anfragen vom Server an sich selbst fehlt dem Endpunkt der Host der Preview.
  const origin = linkOrigin(useRequestURL(), useRuntimeConfig().public)
  const link = computed(() => data.value && calendarLink(origin, data.value.token))

  /** Noch nicht bestätigte Auswahl: Sie gilt vor den geladenen Daten. */
  const pending = reactive(new Map<EventCategory, CalendarLevel>())
  const selection = computed<CalendarSelection | undefined>(() => data.value && { ...data.value.selection, ...Object.fromEntries(pending) })

  function createLevelSaver(category: EventCategory) {
    let saved = false

    function store(level: CalendarLevel) {
      if (data.value) data.value = { ...data.value, selection: { ...data.value.selection, [category]: level } }
    }

    return createAnswerSaver<CalendarLevel>({
      stored: () => data.value?.selection[category] ?? null,
      save: async (level) => {
        saved = false
        await $fetch(SUBSCRIPTION_URL, { method: 'PUT', body: { [category]: level } })
        saved = true
        store(level)
      },
      // Nur nach einem Fehler nötig. Übernommen wird allein diese Event-Art, die anderen speichern vielleicht gerade selbst.
      reload: async () => {
        if (saved) return true
        try {
          store((await $fetch<CalendarSubscription>(SUBSCRIPTION_URL)).selection[category])
          return true
        }
        catch {
          return false
        }
      },
      show: level => level === null ? pending.delete(category) : pending.set(category, level),
      onError,
    })
  }

  const savers: Record<EventCategory, ReturnType<typeof createLevelSaver>> = {
    competition: createLevelSaver('competition'),
    training: createLevelSaver('training'),
    social: createLevelSaver('social'),
  }
  const setLevel = (category: EventCategory, level: CalendarLevel) => savers[category].choose(level)

  /** Neuer Link, der alte ist sofort ungültig. Wirft, wenn es nicht geklappt hat. */
  async function resetLink() {
    const { token } = await $fetch<CalendarSubscription>(`${SUBSCRIPTION_URL}/reset`, { method: 'POST' })
    if (data.value) data.value = { ...data.value, token }
  }

  return { loaded, link, selection, status, refresh, setLevel, resetLink }
}
