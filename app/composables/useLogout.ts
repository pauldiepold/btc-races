import { clearDrafts } from '~~/shared/utils/form-draft'
import { runLogout } from '~~/shared/utils/logout'

/** Nur über die Rückfrage `LogoutConfirm` aufrufen. Wirft, wenn man noch eingeloggt ist. */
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

  return () => runLogout({
    endPush: push.unsubscribe,
    endSession: () => $fetch('/api/auth/logout', { method: 'POST', timeout: 10_000 }),
    clearDrafts: () => clearDrafts(localStorage),
    reload,
  })
}
