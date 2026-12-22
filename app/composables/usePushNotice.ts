import { needsPushNotice, reservesPushNotice } from '~~/shared/utils/push-notice'

/**
 * Hinweis auf Push als Zeile einer Liste: `true`, solange sie zu zeigen ist. Ob es die
 * Zeile gibt, steht mit dem Aufruf fest (`reservesPushNotice`).
 */
export function usePushNotice() {
  const { loggedIn } = useUserSession()
  const push = usePushNotifications()
  const nuxtApp = useNuxtApp()
  const shownBefore = useState('push-notice-shown', () => false)

  const needed = computed(() => needsPushNotice({
    loggedIn: loggedIn.value,
    supported: push.isSupported.value,
    subscribed: push.isSubscribed.value,
    dismissed: push.bannerDismissed.value,
  }))

  // Beim Hydrieren kennt der Server den Browser nicht, die erste Antwort kommt später.
  const reserved = import.meta.client && !nuxtApp.isHydrating && reservesPushNotice({
    known: push.isStateKnown.value,
    needed: needed.value,
    returning: !!window.history.state?.forward,
    shownBefore: shownBefore.value,
  })
  if (import.meta.client) shownBefore.value = reserved

  // Fragt den Browser, damit die Antwort beim nächsten Besuch da ist.
  onMounted(() => push.init())

  return computed(() => reserved && needed.value)
}
