import { loginPath } from '~~/shared/utils/login-redirect'
import { GUEST_VIEW_HEADER, hintsAtLostSession } from '~~/shared/utils/lost-session'

/**
 * Die Session endet, während die App offen ist (abgelaufen oder Mitgliedschaft beendet): zum
 * Login, und von dort zurück auf die Seite. Mit Neuladen, damit nichts aus dem Speicher stehen
 * bleibt. Entwürfe bleiben auf dem Gerät; ein ungesendeter Kommentar läge nur im Speicher, dann
 * geht es erst mit der nächsten Anfrage danach zum Login.
 */
export default defineNuxtPlugin(() => {
  const { loggedIn } = useUserSession()
  const router = useRouter()
  const originalFetch = window.fetch.bind(window)
  let checking = false

  async function leaveIfSessionLost() {
    if (checking || !loggedIn.value || !canLeaveForLogin()) return
    checking = true
    try {
      // Nachfragen, bevor es zum Login geht: Hält der Server die Session für gültig, leitete er von dort zurück.
      const { status } = await originalFetch('/api/_auth/session', { headers: { accept: 'application/json' } })
      // Während der Rückfrage kann Text oder das Ausloggen dazugekommen sein.
      if (status === 401 && canLeaveForLogin()) reloadNuxtApp({ path: loginPath(router.currentRoute.value) })
    }
    catch {
      // Kein Netz: Die nächste abgelehnte Anfrage versucht es wieder.
    }
    finally {
      checking = false
    }
  }

  // An `window.fetch`, weil `$fetch` und `useFetch` sich nach dem Start nicht mehr austauschen lassen.
  window.fetch = async (...args) => {
    const response = await originalFetch(...args)
    const { status, url, headers } = response
    if (hintsAtLostSession({ status, url, guestView: headers.has(GUEST_VIEW_HEADER) }, window.location.origin)) {
      leaveIfSessionLost()
    }
    return response
  }
})
