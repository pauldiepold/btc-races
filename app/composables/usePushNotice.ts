import { reservesPushNotice } from '~~/shared/utils/notification/push-notice'

/**
 * Hinweis auf Push als Zeile einer Liste: `true`, solange sie zu zeigen ist. Ob es die
 * Zeile gibt, steht mit dem Aufruf fest (`reservesPushNotice`).
 */
export function usePushNotice() {
  const { needsNotice, isStateKnown, init } = usePushNotifications()
  const nuxtApp = useNuxtApp()
  const shownBefore = useState('push-notice-shown', () => false)

  // Beim Hydrieren kennt der Server den Browser nicht, die erste Antwort kommt später.
  const reserved = import.meta.client && !nuxtApp.isHydrating && reservesPushNotice({
    known: isStateKnown.value,
    needed: needsNotice.value,
    returning: !!window.history.state?.forward,
    shownBefore: shownBefore.value,
  })
  if (import.meta.client) shownBefore.value = reserved

  // Fragt den Browser, damit die Antwort beim nächsten Besuch da ist.
  onMounted(() => init())

  return computed(() => reserved && needsNotice.value)
}
