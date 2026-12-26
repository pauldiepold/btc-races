import { loginPath } from '~~/shared/utils/auth/login-redirect'
import { GUEST_VIEW_HEADER, hintsAtLostSession } from '~~/shared/utils/auth/lost-session'

const NOTICE_ID = 'lost-session'

/**
 * Die Session endet, während die App offen ist (abgelaufen oder Mitgliedschaft beendet): zum
 * Login, und von dort zurück auf die Seite. Mit Neuladen, damit nichts aus dem Speicher stehen
 * bleibt. Entwürfe bleiben auf dem Gerät. Ein ungesendeter Kommentar liegt nur im Speicher, dann
 * bleibt die Seite stehen und eine Meldung führt zum Login.
 */
export default defineNuxtPlugin(() => {
  const { loggedIn } = useUserSession()
  const router = useRouter()
  const toast = useToast()
  const originalFetch = window.fetch.bind(window)
  let running: Promise<boolean> | null = null

  // Die Seite, zu der es gerade geht: Ihre Daten laden, bevor sie die aktuelle ist.
  let page = router.currentRoute.value
  router.beforeEach((to) => {
    page = to
  })
  router.afterEach(() => {
    page = router.currentRoute.value
  })

  /** `true`, wenn es zum Login geht. */
  async function leaveIfSessionLost(): Promise<boolean> {
    const path = loginPath(page)
    // Nachfragen, bevor es zum Login geht: Hält der Server die Session für gültig, leitete er von dort zurück.
    // Ohne Netz versucht es die nächste abgelehnte Anfrage wieder.
    const response = await originalFetch('/api/_auth/session', { headers: { accept: 'application/json' } }).catch(() => null)
    if (response?.status !== 401 || isLoggingOut()) return false

    if (hasUnsentText()) {
      if (!toast.toasts.value.some(({ id }) => id === NOTICE_ID)) {
        toast.add({
          id: NOTICE_ID,
          title: 'Du bist nicht mehr eingeloggt',
          description: 'Dein Kommentar ist nicht gesendet. Kopiere ihn, bevor du dich einloggst.',
          color: 'warning',
          duration: 0,
          actions: [{ label: 'Zum Login', onClick: () => reloadNuxtApp({ path, force: true }) }],
        })
      }
      return false
    }

    reloadNuxtApp({ path, force: true })
    return true
  }

  // An `window.fetch`, weil `$fetch` und `useFetch` sich nach dem Start nicht mehr austauschen lassen.
  window.fetch = async (...args) => {
    const response = await originalFetch(...args)
    const { status, url, headers } = response
    const isHint = hintsAtLostSession({ status, url, guestView: headers.has(GUEST_VIEW_HEADER) }, window.location.origin)
    if (!isHint || !loggedIn.value || isLoggingOut()) return response

    running ??= leaveIfSessionLost().finally(() => {
      running = null
    })
    // Ein fehlendes Event führt mit einer Meldung zur Liste. Fehlt nur die Session, darf das nicht dazwischenkommen.
    if (status === 404 && await running) return new Promise<Response>(() => {})
    return response
  }
})
