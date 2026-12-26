import { clearDrafts } from '~~/shared/utils/form-draft'
import { clearRecentEmojis } from '~~/shared/utils/threads/recent-emojis'
import { runLogout } from '~~/shared/utils/auth/logout'

/**
 * Nur über die Rückfrage `LogoutConfirm` aufrufen. Abbrechen geht, bis `onEndSession` kommt.
 * Ergebnis wie bei `runLogout`.
 */
export function useLogout() {
  const push = usePushNotifications()

  function reload() {
    // Der Browser kann diese Seite für „Zurück“ einfrieren, samt allem, was die alte Session
    // zeigte. Kommt sie wieder, lädt sie neu und bleibt bis dahin verborgen.
    window.addEventListener('pagehide', () => {
      document.body.style.visibility = 'hidden'
    })
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) window.location.reload()
    })
    // `force`: Sonst unterbleibt das Neuladen, wenn das letzte keine zehn Sekunden her ist.
    reloadNuxtApp({ path: '/', force: true })
  }

  return async ({ isCancelled, onEndSession }: { isCancelled: () => boolean, onEndSession: () => void }) => {
    setLoggingOut(true)
    let done = false
    try {
      done = await runLogout({
        endPush: () => push.unsubscribe(),
        isCancelled,
        endSession: () => {
          onEndSession()
          return $fetch('/api/auth/logout', { method: 'POST', timeout: 10_000 })
        },
        clearMemberData: () => {
          clearDrafts(localStorage)
          clearRecentEmojis(localStorage)
        },
        reload,
      })
      return done
    }
    finally {
      // Nach dem Ausloggen lädt die App neu, bis dahin bleibt es dabei.
      if (!done) setLoggingOut(false)
    }
  }
}
