import { loginPath } from '~~/shared/utils/login-redirect'
import { hintsAtLostSession } from '~~/shared/utils/lost-session'

/**
 * Die Session endet, während die App offen ist (abgelaufen oder Mitgliedschaft beendet): zum
 * Login, und von dort zurück auf die Seite. Mit Neuladen, damit nichts aus dem Speicher stehen
 * bleibt. Entwürfe bleiben auf dem Gerät.
 */
export default defineNuxtPlugin(() => {
  const { loggedIn } = useUserSession()
  const router = useRouter()
  const originalFetch = window.fetch.bind(window)
  let checking = false

  async function leaveIfSessionLost() {
    if (checking || !loggedIn.value) return
    checking = true
    try {
      // Nachfragen, bevor es zum Login geht: Hält der Server die Session für gültig, leitete er von dort zurück.
      const { status } = await originalFetch('/api/_auth/session', { headers: { accept: 'application/json' } })
      if (status === 401) reloadNuxtApp({ path: loginPath(router.currentRoute.value) })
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
    if (hintsAtLostSession(response, window.location.origin)) leaveIfSessionLost()
    return response
  }
})
